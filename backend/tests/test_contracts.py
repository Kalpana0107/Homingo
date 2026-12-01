"""Contract tests for frozen Pydantic v2 schemas and API example fixtures."""

from __future__ import annotations

from pathlib import Path

import pytest
from pydantic import ValidationError

from backend.gstfirm.contracts import (
    AuditorOutput,
    CAReviewRequest,
    CloseCreateRequest,
    CloseDetailResponse,
    DiagnoserOutput,
    EvalReport,
    GSTR3BSummary,
    PolicyConfig,
    PurchaseInvoiceInput,
    UsageMetrics,
)
from backend.gstfirm.pipeline import run_monthly_close

EXAMPLES_DIR = Path(__file__).resolve().parents[2] / "contracts" / "api-examples"


@pytest.mark.parametrize(
    ("filename", "model_cls"),
    [
        ("close_create.json", CloseCreateRequest),
        ("close_detail.json", CloseDetailResponse),
        ("ca_review.json", CAReviewRequest),
        ("eval_report.json", EvalReport),
    ],
)
def test_api_examples_parse_cleanly(filename: str, model_cls: type) -> None:
    payload = (EXAMPLES_DIR / filename).read_text(encoding="utf-8")
    parsed = model_cls.model_validate_json(payload)
    assert isinstance(parsed, model_cls)


def test_close_detail_fixture_is_internally_consistent() -> None:
    detail = CloseDetailResponse.model_validate_json(
        (EXAMPLES_DIR / "close_detail.json").read_text(encoding="utf-8")
    )
    assert detail.summary.total_invoices == len(detail.invoices)
    assert detail.summary.auto_approved_count == sum(
        1 for inv in detail.invoices if inv.final_status == "AUTO_APPROVED"
    )
    assert detail.summary.pending_ca_review_count == sum(
        1 for inv in detail.invoices if inv.needs_ca_review
    )
    assert detail.summary.supplier_exposure_groups[0].at_risk_itc_paise == (
        detail.summary.at_risk_unmatched_itc_paise
    )


def test_diagnoser_output_rejects_unknown_keys() -> None:
    with pytest.raises(ValidationError):
        DiagnoserOutput(
            invoice_id="INV-01",
            expense_category="Raw Materials",
            suggested_bucket="EXACT_MATCH",
            matched_gstr2b_entry_id="G2B-01",
            blocked_itc_sec_17_5=False,
            root_cause_group="CLEAN",
            suggested_ims_action="ACCEPT",
            evidence_quote="Cold rolled steel sheets",
            reasoning="Matches GSTR-2B cleanly.",
            unexpected_extra_field="forbidden",  # type: ignore[call-arg]
        )


def test_auditor_output_rejects_unknown_keys() -> None:
    with pytest.raises(ValidationError):
        AuditorOutput(
            invoice_id="INV-01",
            verdict="AGREE",
            verified_ims_action="ACCEPT",
            quote_verified=True,
            auditor_reason="Quote verified against input.",
            unexpected_extra_field=123,  # type: ignore[call-arg]
        )


def test_paise_fields_reject_floats() -> None:
    with pytest.raises(ValidationError):
        PurchaseInvoiceInput(
            invoice_id="INV-01",
            invoice_number="RM/2026/101",
            invoice_date="2026-11-05",
            supplier_name="Kalyani Precision Metals Pvt Ltd",
            supplier_gstin="27AAACK4321M1Z8",
            hsn_sac_code="7208",
            line_description="Cold rolled steel sheets",
            taxable_paise=1000000.5,  # type: ignore[arg-type]
            cgst_paise=90000,
            sgst_paise=90000,
            igst_paise=0,
            total_paise=1180000,
        )

    with pytest.raises(ValidationError):
        PolicyConfig(single_invoice_cap_paise=5000000.25)  # type: ignore[arg-type]

    with pytest.raises(ValidationError):
        UsageMetrics(
            llm_tokens_used=100,
            llm_cost_paise=12.5,  # type: ignore[arg-type]
            processing_time_ms=50,
            mock_llm=True,
        )

    with pytest.raises(ValidationError):
        GSTR3BSummary(
            total_invoices=1,
            auto_approved_count=1,
            pending_ca_review_count=0,
            ca_resolved_count=0,
            eligible_itc_paise=180000.75,  # type: ignore[arg-type]
            ineligible_blocked_itc_paise=0,
            at_risk_unmatched_itc_paise=0,
            llm_tokens_used=100,
            llm_cost_paise=1,
            processing_time_ms=50,
            mock_llm=True,
        )


def test_stub_run_monthly_close_returns_valid_response() -> None:
    req = CloseCreateRequest.model_validate_json(
        (EXAMPLES_DIR / "close_create.json").read_text(encoding="utf-8")
    )
    resp = run_monthly_close(req.policy, req.purchase_register, req.gstr2b)
    assert isinstance(resp, CloseDetailResponse)
    assert resp.close_id == "cls_202611_a1b2c3"

