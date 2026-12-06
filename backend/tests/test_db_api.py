"""Unit and integration tests for SQLite WAL persistence, append-only rollback, and FastAPI routes."""

from __future__ import annotations

import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.gstfirm.api.main import app
from backend.gstfirm.contracts import CloseDetailResponse


@pytest.fixture()
def api_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> tuple[TestClient, Path]:
    db_file = tmp_path / "test_gst_firm.db"
    monkeypatch.setenv("DB_PATH", str(db_file))
    monkeypatch.setenv("MOCK_LLM", "true")
    with TestClient(app) as client:
        yield client, db_file


def test_health_endpoint(api_client: tuple[TestClient, Path]) -> None:
    client, _ = api_client
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["version"] == "0.1.0"
    assert isinstance(body["mock_llm"], bool)


def test_sample_close_persists_and_matches_get_detail(
    api_client: tuple[TestClient, Path],
) -> None:
    client, _ = api_client
    post_resp = client.post("/api/closes/sample")
    assert post_resp.status_code == 200
    created = CloseDetailResponse.model_validate(post_resp.json())

    get_resp = client.get(f"/api/closes/{created.close_id}")
    assert get_resp.status_code == 200
    fetched = CloseDetailResponse.model_validate(get_resp.json())
    assert fetched == created

    list_resp = client.get("/api/closes")
    assert list_resp.status_code == 200
    listed = list_resp.json()
    assert len(listed) == 1
    assert listed[0]["close_id"] == "cls_202611_demo"

    # Running sample close again is idempotent (does not duplicate Close History)
    post_resp2 = client.post("/api/closes/sample")
    assert post_resp2.status_code == 200
    assert len(client.get("/api/closes").json()) == 1

    # Demo summary matches canonical counts
    summary_resp = client.get("/api/demo-summary")
    assert summary_resp.status_code == 200
    summary_body = summary_resp.json()
    assert summary_body["total_bills"] == 20
    assert summary_body["auto_approved"] == 6
    assert summary_body["paused_for_ca"] == 14

    # Demo reset clears demo close cleanly
    reset_resp = client.post("/api/demo/reset")
    assert reset_resp.status_code == 200
    assert len(client.get("/api/closes").json()) == 0


def test_ca_review_validation_and_human_ca_audit_log(
    api_client: tuple[TestClient, Path],
) -> None:
    client, _ = api_client
    created = client.post("/api/closes/sample").json()
    close_id = created["close_id"]
    pending_invoice = next(
        inv for inv in created["invoices"] if inv["final_status"] == "PENDING_CA_REVIEW"
    )
    invoice_id = pending_invoice["input"]["invoice_id"]

    # Reject short ca_note (< 3 chars)
    bad_resp = client.post(
        f"/api/closes/{close_id}/review/{invoice_id}",
        json={
            "decision": "CA_APPROVED",
            "override_ims_action": None,
            "ca_note": "ok",
        },
    )
    assert bad_resp.status_code == 422

    # Valid CA review updates status, summary, and appends HUMAN_CA log with previous_snapshot_json
    initial_log_count = len(created["audit_logs"])
    review_resp = client.post(
        f"/api/closes/{close_id}/review/{invoice_id}",
        json={
            "decision": "CA_OVERRIDDEN",
            "override_ims_action": "KEEP_PENDING",
            "ca_note": "Confirmed catering is blocked under Sec 17(5); marking ineligible.",
        },
    )
    assert review_resp.status_code == 200
    updated = review_resp.json()

    updated_inv = next(
        inv for inv in updated["invoices"] if inv["input"]["invoice_id"] == invoice_id
    )
    assert updated_inv["final_status"] == "CA_OVERRIDDEN"
    assert updated_inv["final_ims_action"] == "KEEP_PENDING"
    assert updated_inv["needs_ca_review"] is False
    assert updated["summary"]["ca_resolved_count"] == created["summary"]["ca_resolved_count"] + 1
    assert (
        updated["summary"]["pending_ca_review_count"]
        == created["summary"]["pending_ca_review_count"] - 1
    )

    assert len(updated["audit_logs"]) == initial_log_count + 1
    new_log = updated["audit_logs"][-1]
    assert new_log["actor"] == "HUMAN_CA"
    assert new_log["action"] == "CA_OVERRIDDEN"
    assert new_log["previous_snapshot_json"] is not None


def test_hg3_append_only_rollback_and_initial_null_rejection(
    api_client: tuple[TestClient, Path],
) -> None:
    client, db_file = api_client
    created = client.post("/api/closes/sample").json()
    close_id = created["close_id"]
    pending_invoice = next(
        inv for inv in created["invoices"] if inv["final_status"] == "PENDING_CA_REVIEW"
    )
    invoice_id = pending_invoice["input"]["invoice_id"]

    # Reverting an initial log with previous_snapshot_json = null returns 400
    initial_null_log = next(
        log for log in created["audit_logs"] if log["previous_snapshot_json"] is None
    )
    null_revert_resp = client.post(
        f"/api/closes/{close_id}/revert/{initial_null_log['log_id']}"
    )
    assert null_revert_resp.status_code == 400

    # Apply a CA review, then revert it
    reviewed = client.post(
        f"/api/closes/{close_id}/review/{invoice_id}",
        json={
            "decision": "CA_APPROVED",
            "override_ims_action": None,
            "ca_note": "Approved after verifying supporting documentation.",
        },
    ).json()
    ca_log = reviewed["audit_logs"][-1]
    logs_before_revert = len(reviewed["audit_logs"])

    revert_resp = client.post(f"/api/closes/{close_id}/revert/{ca_log['log_id']}")
    assert revert_resp.status_code == 200
    reverted = revert_resp.json()

    reverted_inv = next(
        inv for inv in reverted["invoices"] if inv["input"]["invoice_id"] == invoice_id
    )
    assert reverted_inv["final_status"] == "PENDING_CA_REVIEW"
    assert reverted_inv["needs_ca_review"] is True
    assert len(reverted["audit_logs"]) == logs_before_revert + 1
    assert reverted["audit_logs"][-1]["action"] == "REVERTED"
    assert reverted["audit_logs"][-1]["actor"] == "HUMAN_CA"

    # Confirm zero rows were deleted in SQLite audit_logs
    with sqlite3.connect(db_file) as conn:
        row_count = conn.execute(
            "SELECT COUNT(*) FROM audit_logs WHERE close_id = ?",
            (close_id,),
        ).fetchone()[0]
    assert row_count == logs_before_revert + 1


def test_cors_preflight_from_localhost_5173(
    api_client: tuple[TestClient, Path],
) -> None:
    client, _ = api_client
    resp = client.options(
        "/api/closes/sample",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_evals_latest_returns_404_when_missing(
    api_client: tuple[TestClient, Path],
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, _ = api_client
    import backend.gstfirm.api.main as api_main

    monkeypatch.setattr(api_main, "DATA_DIR", tmp_path)
    resp = client.get("/api/evals/latest")
    assert resp.status_code == 404
    assert resp.json() == {"detail": "No eval report found yet"}
