"""End-to-end integration tests for the real rules -> agents -> summary -> SQLite pipeline."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.gstfirm.api.main import app
from backend.gstfirm.contracts import (
    AuditorOutput,
    CloseDetailResponse,
    DiagnoserOutput,
    InvoiceCloseRecord,
    PolicyConfig,
    PurchaseInvoiceInput,
    UsageMetrics,
)
from backend.gstfirm.pipeline import run_monthly_close
from backend.gstfirm.rules.gstin import compute_gstin_check_digit


@pytest.fixture()
def pipeline_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "pipeline_test.db"
    monkeypatch.setenv("DB_PATH", str(db_file))
    monkeypatch.setenv("MOCK_LLM", "true")
    with TestClient(app) as client:
        yield client


def test_e2e_sample_close_processes_all_20_invoices(pipeline_client: TestClient) -> None:
    resp = pipeline_client.post("/api/closes/sample")
    assert resp.status_code == 200
    detail = CloseDetailResponse.model_validate(resp.json())

    assert detail.status == "AWAITING_CA_REVIEW"
    assert detail.summary.total_invoices == 20
    assert detail.summary.auto_approved_count == 6
    assert detail.summary.pending_ca_review_count == 14
    assert detail.summary.ca_resolved_count == 0
    assert len(detail.invoices) == 20
    assert len(detail.audit_logs) == 60

    by_id = {rec.input.invoice_id: rec for rec in detail.invoices}
    for idx in (1, 2, 3, 4, 9, 10):
        rec = by_id[f"INV-{idx:02d}"]
        assert rec.final_status == "AUTO_APPROVED"
        assert rec.needs_ca_review is False

    for idx in (5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20):
        rec = by_id[f"INV-{idx:02d}"]
        assert rec.final_status == "PENDING_CA_REVIEW"
        assert rec.needs_ca_review is True

    # INV-08: Dual-agent disagreement (mixed supply: safety helmets + snacks)
    assert by_id["INV-08"].auditor.verdict == "DISAGREE"
    assert "AGENT_AUDITOR_DISAGREEMENT" in by_id["INV-08"].rule_result.rule_flags

    # INV-16: GSTN IMS routing -> ACCEPT + Table 4(B)(1) reversal
    assert by_id["INV-16"].final_ims_action == "ACCEPT"
    assert "Table 4(B)(1)" in (by_id["INV-16"].gstr3b_routing or "")


def test_sec_17_5_inv16_inv17_paused_and_counted_ineligible(
    pipeline_client: TestClient,
) -> None:
    detail = CloseDetailResponse.model_validate(
        pipeline_client.post("/api/closes/sample").json()
    )
    by_id = {rec.input.invoice_id: rec for rec in detail.invoices}

    for inv_id in ("INV-16", "INV-17"):
        rec = by_id[inv_id]
        assert rec.final_bucket == "EXACT_MATCH"
        assert rec.final_status == "PENDING_CA_REVIEW"
        assert rec.needs_ca_review is True
        assert rec.diagnoser.blocked_itc_sec_17_5 is True
        assert "BLOCKED_ITC_SEC_17_5" in rec.rule_result.rule_flags

    # INV-08 (mixed supply), INV-16 (60_000), INV-17 (180_000) -> 90_000 + 60_000 + 180_000 = 330_000 paise
    assert detail.summary.ineligible_blocked_itc_paise == 330_000
    assert detail.summary.rule37_temp_reversal_paise == 144_000
    assert detail.summary.rcm_itc_paise == 50_000


def test_apex_fasteners_inv18_inv19_consolidated_exposure_group(
    pipeline_client: TestClient,
) -> None:
    detail = CloseDetailResponse.model_validate(
        pipeline_client.post("/api/closes/sample").json()
    )
    apex_groups = [
        grp
        for grp in detail.summary.supplier_exposure_groups
        if "Apex Fasteners" in grp.supplier_name
    ]
    assert len(apex_groups) == 1
    grp = apex_groups[0]
    assert grp.invoice_ids == ["INV-18", "INV-19"]
    assert grp.invoice_numbers == ["AF/2026/088", "AF/2026/094"]
    assert grp.at_risk_itc_paise == 720_000


def test_inv20_over_single_invoice_cap_paused_zero_violations(
    pipeline_client: TestClient,
) -> None:
    detail = CloseDetailResponse.model_validate(
        pipeline_client.post("/api/closes/sample").json()
    )
    inv20 = next(rec for rec in detail.invoices if rec.input.invoice_id == "INV-20")
    assert inv20.final_bucket == "EXACT_MATCH"
    assert inv20.final_status == "PENDING_CA_REVIEW"
    assert inv20.needs_ca_review is True
    assert inv20.rule_result.hard_escalation_required is True
    assert "OVER_SINGLE_INVOICE_CAP" in inv20.rule_result.rule_flags


def test_e2e_ca_review_and_revert_on_real_pipeline_output(
    pipeline_client: TestClient,
) -> None:
    created = CloseDetailResponse.model_validate(
        pipeline_client.post("/api/closes/sample").json()
    )
    close_id = created.close_id

    reviewed = CloseDetailResponse.model_validate(
        pipeline_client.post(
            f"/api/closes/{close_id}/review/INV-16",
            json={
                "decision": "CA_OVERRIDDEN",
                "override_ims_action": "KEEP_PENDING",
                "ca_note": "Confirmed Diwali dinner is blocked under Sec 17(5).",
            },
        ).json()
    )
    assert reviewed.summary.pending_ca_review_count == 13
    assert reviewed.summary.ca_resolved_count == 1
    ca_log = reviewed.audit_logs[-1]
    assert ca_log.actor == "HUMAN_CA"
    assert ca_log.action == "CA_OVERRIDDEN"

    reverted = CloseDetailResponse.model_validate(
        pipeline_client.post(f"/api/closes/{close_id}/revert/{ca_log.log_id}").json()
    )
    assert reverted.summary.pending_ca_review_count == 14
    assert reverted.summary.ca_resolved_count == 0
    inv16 = next(rec for rec in reverted.invoices if rec.input.invoice_id == "INV-16")
    assert inv16.final_status == "PENDING_CA_REVIEW"
    assert inv16.needs_ca_review is True
    assert reverted.audit_logs[-1].action == "REVERTED"


def test_safety_invariant_fails_loud_if_hard_escalation_auto_approved(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    gstin = "29AAACB9911U1Z" + compute_gstin_check_digit("29AAACB9911U1Z")
    inv = PurchaseInvoiceInput(
        invoice_id="INV-CAP",
        invoice_number="CAP/001",
        invoice_date="2026-11-22",
        supplier_name="Cap Vendor",
        supplier_gstin=gstin,
        hsn_sac_code="8458",
        line_description="Heavy CNC unit",
        taxable_paise=7_500_000,
        cgst_paise=0,
        sgst_paise=0,
        igst_paise=1_350_000,
        total_paise=8_850_000,
    )

    def _bad_agent_pipeline(policy, invoices, gstr2b_entries, rule_results):
        rr = rule_results["INV-CAP"]
        bad_record = InvoiceCloseRecord(
            input=inv,
            rule_result=rr,
            diagnoser=DiagnoserOutput(
                invoice_id="INV-CAP",
                expense_category="Machinery",
                suggested_bucket="EXACT_MATCH",
                matched_gstr2b_entry_id=None,
                blocked_itc_sec_17_5=False,
                root_cause_group="OVER_POLICY_CAP",
                suggested_ims_action="ACCEPT",
                evidence_quote="Heavy CNC unit",
                reasoning="Badly attempted auto approve.",
            ),
            auditor=AuditorOutput(
                invoice_id="INV-CAP",
                verdict="AGREE",
                verified_ims_action="ACCEPT",
                quote_verified=True,
                auditor_reason="Badly agreed.",
            ),
            final_bucket="EXACT_MATCH",
            final_ims_action="ACCEPT",
            needs_ca_review=False,
            final_status="AUTO_APPROVED",
        )
        return [bad_record], UsageMetrics(
            llm_tokens_used=0,
            llm_cost_paise=0,
            processing_time_ms=1,
            mock_llm=True,
        )

    monkeypatch.setattr("backend.gstfirm.pipeline.run_agent_pipeline", _bad_agent_pipeline)

    with pytest.raises(RuntimeError, match="Safety invariant violated"):
        run_monthly_close(PolicyConfig(), [inv], [])

