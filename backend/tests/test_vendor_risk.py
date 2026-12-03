"""Tests for 6-month supplier risk scoring, WhatsApp reminder API, and bill photo upload/revert."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.gstfirm.api.main import app
from backend.gstfirm.contracts import BillReadResult, CloseDetailResponse, SupplierRisk, WhatsAppReminder
from backend.gstfirm.rules.vendor_risk import (
    VENDOR_RISK_WEIGHTS,
    compute_vendor_risk_score,
    score_suppliers,
)

DATA_DIR = Path(__file__).resolve().parents[1] / "data"


@pytest.fixture()
def api_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> tuple[TestClient, Path]:
    db_file = tmp_path / "test_vendor_risk.db"
    monkeypatch.setenv("DB_PATH", str(db_file))
    monkeypatch.setenv("MOCK_LLM", "true")
    with TestClient(app) as client:
        yield client, db_file


def test_vendor_risk_weights_and_band_boundaries() -> None:
    assert isinstance(VENDOR_RISK_WEIGHTS, dict)

    score_low, band_low = compute_vendor_risk_score(0, 0.0, 0, False)
    assert score_low == 0
    assert band_low == "LOW"

    score_med, band_med = compute_vendor_risk_score(2, 40.0, 1, False)
    assert score_med == 33
    assert band_med == "MEDIUM"

    score_high, band_high = compute_vendor_risk_score(6, 150.0, 10, True)
    assert score_high == 100
    assert band_high == "HIGH"


def test_score_suppliers_identifies_apex_fasteners_high_risk(
    api_client: tuple[TestClient, Path],
) -> None:
    client, _ = api_client
    created = CloseDetailResponse.model_validate(client.post("/api/closes/sample").json())
    history_rows = json.loads((DATA_DIR / "supplier_history.json").read_text(encoding="utf-8"))

    scored = score_suppliers(created, history_rows)
    apex = next(s for s in scored if s.name == "Apex Fasteners Pvt Ltd")
    assert apex.gstin == "27AADCA5555K1ZG"
    assert apex.band == "HIGH"
    assert apex.risk_score >= 61
    assert apex.missing_bill_count == 2
    assert apex.missing_bill_value_paise == 4_720_000
    assert apex.phone.startswith("+9190000000")


def test_suppliers_and_whatsapp_endpoints(
    api_client: tuple[TestClient, Path],
) -> None:
    client, _ = api_client
    close_id = client.post("/api/closes/sample").json()["close_id"]

    sup_resp = client.get(f"/api/closes/{close_id}/suppliers")
    assert sup_resp.status_code == 200
    suppliers = [SupplierRisk.model_validate(item) for item in sup_resp.json()]
    assert len(suppliers) >= 15
    apex = next(s for s in suppliers if s.gstin == "27AADCA5555K1ZG")
    assert apex.band == "HIGH"

    wa_resp = client.get(f"/api/closes/{close_id}/suppliers/27AADCA5555K1ZG/whatsapp")
    assert wa_resp.status_code == 200
    reminder = WhatsAppReminder.model_validate(wa_resp.json())
    assert reminder.wa_link.startswith("https://wa.me/9190000000")
    assert "AF/2026/088" in reminder.missing_invoice_numbers
    assert "AF/2026/094" in reminder.missing_invoice_numbers
    assert reminder.missing_total_paise == 4_720_000
    assert "AF/2026/088" in reminder.message

    missing_sup = client.get(f"/api/closes/{close_id}/suppliers/27ZZZZZ0000Z1Z1/whatsapp")
    assert missing_sup.status_code == 404


def test_bill_photo_upload_and_revert(
    api_client: tuple[TestClient, Path],
) -> None:
    client, db_file = api_client
    created = client.post("/api/closes/sample").json()
    close_id = created["close_id"]
    initial_count = len(created["invoices"])

    # Clean photo upload -> AUTO_OK
    ok_resp = client.post(
        f"/api/closes/{close_id}/bills/photo",
        files={"file": ("bill_clean.jpg", b"fake-clean-jpeg-bytes", "image/jpeg")},
    )
    assert ok_resp.status_code == 200
    ok_result = BillReadResult.model_validate(ok_resp.json())
    assert ok_result.gstin_ok is True
    assert ok_result.arithmetic_ok is True
    assert ok_result.auditor_agreed is True
    assert ok_result.status == "AUTO_OK"

    after_ok = client.get(f"/api/closes/{close_id}").json()
    assert len(after_ok["invoices"]) == initial_count + 1
    photo_log = after_ok["audit_logs"][-1]
    assert photo_log["action"] == "BILL_PHOTO_ADDED"

    # Blurry photo upload -> NEEDS_CA_REVIEW
    blur_resp = client.post(
        f"/api/closes/{close_id}/bills/photo",
        files={"file": ("bill_blurry.png", b"blurry-png-bytes", "image/png")},
    )
    assert blur_resp.status_code == 200
    blur_result = BillReadResult.model_validate(blur_resp.json())
    assert blur_result.status == "NEEDS_CA_REVIEW"
    assert blur_result.confidence < 0.8

    # Revert the blurry upload and confirm clean removal + append-only REVERTED log
    after_blur = client.get(f"/api/closes/{close_id}").json()
    blur_log_id = after_blur["audit_logs"][-1]["log_id"]
    revert_resp = client.post(f"/api/closes/{close_id}/revert/{blur_log_id}")
    assert revert_resp.status_code == 200
    reverted = revert_resp.json()
    assert len(reverted["invoices"]) == initial_count + 1
    assert reverted["audit_logs"][-1]["action"] == "REVERTED"

    with sqlite3.connect(db_file) as conn:
        total_logs = conn.execute(
            "SELECT COUNT(*) FROM audit_logs WHERE close_id = ?",
            (close_id,),
        ).fetchone()[0]
    assert total_logs == len(reverted["audit_logs"])
