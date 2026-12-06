"""Tests for integer-paise GSTR-3B tax risk simulation and audit log persistence."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.gstfirm.api.main import app
from backend.gstfirm.contracts import CloseDetailResponse, RiskSimulation, RiskSimulationRequest
from backend.gstfirm.rules.risk_simulator import CA_DISCLAIMER, simulate_tax_risk


@pytest.fixture()
def api_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "test_risk_sim.db"
    monkeypatch.setenv("DB_PATH", str(db_file))
    monkeypatch.setenv("MOCK_LLM", "true")
    with TestClient(app) as client:
        yield client


def test_simulate_safe_only_is_safe(api_client: TestClient) -> None:
    detail = CloseDetailResponse.model_validate(api_client.post("/api/closes/sample").json())
    sim = simulate_tax_risk(detail, RiskSimulationRequest(claim_mode="safe_only"))

    assert sim.claim_mode == "safe_only"
    assert sim.itc_risky_paise == 0
    assert sim.est_interest_paise == 0
    assert sim.legal_risk_paise == 0
    assert sim.notice_trigger is False
    assert sim.verdict == "SAFE"
    assert sim.net_benefit_paise == sim.itc_safe_paise
    assert sim.disclaimer == CA_DISCLAIMER


def test_simulate_all_triggers_danger_and_integer_paise_math(api_client: TestClient) -> None:
    detail = CloseDetailResponse.model_validate(api_client.post("/api/closes/sample").json())
    req = RiskSimulationRequest(claim_mode="all", interest_rate_pct=18, days_assumed=30)
    sim = simulate_tax_risk(detail, req)

    assert sim.itc_risky_paise > 0
    assert sim.notice_trigger is True
    assert sim.verdict == "DANGER"
    expected_interest = (sim.itc_risky_paise * 18 * 30) // (100 * 365)
    assert sim.est_interest_paise == expected_interest
    assert sim.legal_risk_paise == sim.itc_risky_paise + expected_interest + sim.itc_risky_paise
    assert sim.net_benefit_paise == sim.tax_saved_now_paise - sim.legal_risk_paise
    assert isinstance(sim.itc_total_paise, int)
    assert isinstance(sim.legal_risk_paise, int)
    assert isinstance(sim.net_benefit_paise, int)


def test_simulate_custom_small_risky_returns_caution(api_client: TestClient) -> None:
    detail = CloseDetailResponse.model_validate(api_client.post("/api/closes/sample").json())
    safe_ids = [
        rec.input.invoice_id
        for rec in detail.invoices
        if rec.final_bucket == "EXACT_MATCH"
        and not any(
            f in {"BLOCKED_ITC_SEC_17_5", "RULE_37_180D_REVERSAL", "RCM_SEC_9_3"}
            for f in rec.rule_result.rule_flags
        )
        and not rec.diagnoser.blocked_itc_sec_17_5
    ]
    # Include INV-16 (60_000 paise Sec 17(5) tax) alongside all safe invoices (~5.2M paise)
    req = RiskSimulationRequest(
        claim_mode="custom",
        invoice_ids=[*safe_ids, "INV-16"],
        notice_threshold_pct=10,
        notice_threshold_paise=2_500_000,
    )
    sim = simulate_tax_risk(detail, req)

    assert sim.itc_risky_paise == 60_000
    assert sim.notice_trigger is False
    assert sim.verdict == "CAUTION"
    assert sim.legal_risk_paise == sim.itc_risky_paise + sim.est_interest_paise


def test_risk_simulation_endpoint_logs_audit_and_supports_revert(
    api_client: TestClient,
) -> None:
    created = api_client.post("/api/closes/sample").json()
    close_id = created["close_id"]
    initial_logs = len(created["audit_logs"])

    resp = api_client.post(
        f"/api/closes/{close_id}/risk-simulation",
        json={"claim_mode": "all"},
    )
    assert resp.status_code == 200
    sim = RiskSimulation.model_validate(resp.json())
    assert sim.verdict == "DANGER"

    detail = api_client.get(f"/api/closes/{close_id}").json()
    assert len(detail["audit_logs"]) == initial_logs + 1
    sim_log = detail["audit_logs"][-1]
    assert sim_log["action"] == "RISK_SIMULATED"

    revert_resp = api_client.post(f"/api/closes/{close_id}/revert/{sim_log['log_id']}")
    assert revert_resp.status_code == 200
    reverted = revert_resp.json()
    assert len(reverted["audit_logs"]) == initial_logs + 2
    assert reverted["audit_logs"][-1]["action"] == "REVERTED"
