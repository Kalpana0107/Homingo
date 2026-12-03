"""Offline unit tests for TEAM-2 agents (U4 + U5) with MOCK_LLM=true."""
from __future__ import annotations

import pytest

from backend.gstfirm.agents.auditor import audit_invoice
from backend.gstfirm.agents.diagnoser import diagnose_invoice
from backend.gstfirm.agents.llm_client import CallMeta, _gemini_safe_schema
from backend.gstfirm.agents.pipeline import run_agent_pipeline
from backend.gstfirm.contracts import (
    AuditorOutput,
    DeterministicRuleResult,
    DiagnoserOutput,
    GSTR2BEntryInput,
    PolicyConfig,
    PurchaseInvoiceInput,
)


@pytest.fixture(autouse=True)
def _force_mock_llm(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MOCK_LLM", "true")


def _policy() -> PolicyConfig:
    return PolicyConfig()


def _invoice(
    invoice_id: str = "INV-01",
    invoice_number: str = "SC/2026/001",
    invoice_date: str = "2026-11-05",
    supplier_name: str = "Shakti Components Pvt Ltd",
    supplier_gstin: str = "27AABCS1111A1Z5",
    line_description: str = "Precision steel fasteners for CNC assembly",
    taxable_paise: int = 1_000_000,
    cgst_paise: int = 90_000,
    sgst_paise: int = 90_000,
    igst_paise: int = 0,
    total_paise: int = 1_180_000,
) -> PurchaseInvoiceInput:
    return PurchaseInvoiceInput(
        invoice_id=invoice_id,
        invoice_number=invoice_number,
        invoice_date=invoice_date,
        supplier_name=supplier_name,
        supplier_gstin=supplier_gstin,
        hsn_sac_code="7318",
        line_description=line_description,
        taxable_paise=taxable_paise,
        cgst_paise=cgst_paise,
        sgst_paise=sgst_paise,
        igst_paise=igst_paise,
        total_paise=total_paise,
    )


def _rule_result(
    invoice_id: str = "INV-01",
    bucket: str = "EXACT_MATCH",
    matched_id: str | None = "2B-01",
    flags: list[str] | None = None,
    hard_escalation: bool = False,
) -> DeterministicRuleResult:
    return DeterministicRuleResult(
        invoice_id=invoice_id,
        deterministic_bucket=bucket,  # type: ignore[arg-type]
        matched_gstr2b_entry_id=matched_id,
        rule_flags=flags or [],  # type: ignore[arg-type]
        tax_variance_paise=0,
        hard_escalation_required=hard_escalation,
        rule_notes=[],
    )


def test_diagnoser_clean_invoice() -> None:
    out, _, fallback = diagnose_invoice(_policy(), _invoice(), _rule_result(), [])
    assert not fallback
    assert out.root_cause_group == "CLEAN"
    assert out.blocked_itc_sec_17_5 is False
    assert out.suggested_ims_action == "ACCEPT"


def test_diagnoser_sec_17_5_on_exact_match() -> None:
    inv = _invoice(invoice_id="INV-16", line_description="Team Diwali dinner catering")
    out, _, fallback = diagnose_invoice(_policy(), inv, _rule_result(invoice_id="INV-16"), [])
    assert not fallback
    assert out.blocked_itc_sec_17_5 is True
    assert out.root_cause_group == "BLOCKED_ITC_GREY_AREA"
    assert out.suggested_ims_action == "ESCALATE_TO_CA"


def test_diagnoser_fuzzy_match() -> None:
    inv = _invoice(invoice_id="INV-11", invoice_number="SI-2026-042")
    unmatched = [
        GSTR2BEntryInput(
            entry_id="2B-11",
            invoice_number="042",
            invoice_date="2026-11-05",
            supplier_name=inv.supplier_name,
            supplier_gstin=inv.supplier_gstin,
            taxable_paise=inv.taxable_paise,
            cgst_paise=inv.cgst_paise,
            sgst_paise=inv.sgst_paise,
            igst_paise=inv.igst_paise,
            total_paise=inv.total_paise,
        )
    ]
    rr = _rule_result(invoice_id="INV-11", bucket="MISSING_IN_2B", matched_id=None)
    out, _, fallback = diagnose_invoice(_policy(), inv, rr, unmatched)
    assert not fallback
    assert out.suggested_bucket == "PROBABLE_FUZZY_MATCH"
    assert out.matched_gstr2b_entry_id == "2B-11"
    assert out.suggested_ims_action == "ESCALATE_TO_CA"


def test_diagnoser_safe_fallback_on_failure(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "backend.gstfirm.agents.diagnoser.call_structured",
        lambda **kwargs: (None, CallMeta(retries_used=2, error="Invalid JSON")),
    )
    out, meta, fallback = diagnose_invoice(_policy(), _invoice(), _rule_result(), [])
    assert fallback is True
    assert meta.retries_used == 2
    assert out.root_cause_group == "UNRESOLVED"
    assert out.suggested_ims_action == "ESCALATE_TO_CA"


def test_pipeline_hard_cap_cannot_be_overridden_by_llm(monkeypatch: pytest.MonkeyPatch) -> None:
    inv = _invoice(invoice_id="INV-20", total_paise=8_850_000)
    rr = _rule_result(
        invoice_id="INV-20",
        bucket="EXACT_MATCH",
        flags=["OVER_SINGLE_INVOICE_CAP"],
        hard_escalation=True,
    )
    monkeypatch.setattr(
        "backend.gstfirm.agents.pipeline.diagnose_invoice",
        lambda **kwargs: (
            DiagnoserOutput(
                invoice_id="INV-20",
                expense_category="Machinery",
                suggested_bucket="EXACT_MATCH",
                matched_gstr2b_entry_id="2B-20",
                blocked_itc_sec_17_5=False,
                root_cause_group="CLEAN",
                suggested_ims_action="ACCEPT",
                evidence_quote="Precision steel fasteners",
                reasoning="Looks clean",
                supplier_chase_email=None,
            ),
            CallMeta(prompt_tokens=10, completion_tokens=10),
            False,
        ),
    )
    monkeypatch.setattr(
        "backend.gstfirm.agents.pipeline.audit_invoice",
        lambda **kwargs: (
            AuditorOutput(
                invoice_id="INV-20",
                verdict="AGREE",
                verified_ims_action="ACCEPT",
                quote_verified=True,
                auditor_reason="Agreed",
            ),
            CallMeta(prompt_tokens=10, completion_tokens=10),
            False,
        ),
    )
    records, usage = run_agent_pipeline(_policy(), [inv], [], {"INV-20": rr})
    assert records[0].needs_ca_review is True
    assert records[0].final_status == "PENDING_CA_REVIEW"
    assert usage.llm_tokens_used == 40
    assert usage.processing_time_ms >= 0


def test_pipeline_auditor_disagreement_pauses_invoice(monkeypatch: pytest.MonkeyPatch) -> None:
    inv = _invoice(invoice_id="INV-02")
    rr = _rule_result(invoice_id="INV-02")
    monkeypatch.setattr(
        "backend.gstfirm.agents.pipeline.audit_invoice",
        lambda **kwargs: (
            AuditorOutput(
                invoice_id="INV-02",
                verdict="DISAGREE",
                verified_ims_action="ESCALATE_TO_CA",
                quote_verified=False,
                auditor_reason="Quote mismatch",
            ),
            CallMeta(prompt_tokens=5, completion_tokens=5),
            False,
        ),
    )
    records, _ = run_agent_pipeline(_policy(), [inv], [], {"INV-02": rr})
    assert records[0].needs_ca_review is True
    assert "AGENT_AUDITOR_DISAGREEMENT" in records[0].rule_result.rule_flags


def test_pipeline_fuzzy_match_never_auto_approved() -> None:
    inv = _invoice(invoice_id="INV-11", invoice_number="SI-2026-042")
    entry = GSTR2BEntryInput(
        entry_id="2B-11",
        invoice_number="042",
        invoice_date="2026-11-05",
        supplier_name=inv.supplier_name,
        supplier_gstin=inv.supplier_gstin,
        taxable_paise=inv.taxable_paise,
        cgst_paise=inv.cgst_paise,
        sgst_paise=inv.sgst_paise,
        igst_paise=inv.igst_paise,
        total_paise=inv.total_paise,
    )
    rr = _rule_result(invoice_id="INV-11", bucket="MISSING_IN_2B", matched_id=None)
    records, _ = run_agent_pipeline(_policy(), [inv], [entry], {"INV-11": rr})
    assert records[0].final_bucket == "PROBABLE_FUZZY_MATCH"
    assert records[0].needs_ca_review is True
    assert records[0].final_status == "PENDING_CA_REVIEW"


def test_pipeline_supplier_chase_email_consolidation() -> None:
    inv1 = _invoice(
        invoice_id="INV-18",
        invoice_number="AF/2026/088",
        supplier_name="Apex Fasteners Pvt Ltd",
        supplier_gstin="27AADCA5555K1Z2",
    )
    inv2 = _invoice(
        invoice_id="INV-19",
        invoice_number="AF/2026/094",
        supplier_name="Apex Fasteners Pvt Ltd",
        supplier_gstin="27AADCA5555K1Z2",
    )
    rrs = {
        "INV-18": _rule_result(invoice_id="INV-18", bucket="MISSING_IN_2B", matched_id=None),
        "INV-19": _rule_result(invoice_id="INV-19", bucket="MISSING_IN_2B", matched_id=None),
    }
    records, _ = run_agent_pipeline(_policy(), [inv1, inv2], [], rrs)
    email = records[0].diagnoser.supplier_chase_email or ""
    assert "AF/2026/088" in email
    assert "AF/2026/094" in email
    assert records[1].diagnoser.supplier_chase_email == email


def test_auditor_catches_missed_sec_17_5() -> None:
    inv = _invoice(invoice_id="INV-16", line_description="Team Diwali dinner catering")
    rr = _rule_result(invoice_id="INV-16")
    diag = DiagnoserOutput(
        invoice_id="INV-16",
        expense_category="Operations",
        suggested_bucket="EXACT_MATCH",
        matched_gstr2b_entry_id="2B-16",
        blocked_itc_sec_17_5=False,
        root_cause_group="CLEAN",
        suggested_ims_action="ACCEPT",
        evidence_quote="Team Diwali dinner catering",
        reasoning="Looks clean",
        supplier_chase_email=None,
    )
    aud, _, fallback = audit_invoice(_policy(), inv, None, rr, diag)
    assert not fallback
    assert aud.verdict == "DISAGREE"
    assert aud.verified_ims_action == "ESCALATE_TO_CA"


def test_gemini_safe_schema_strips_additional_properties() -> None:
    for cls in (DiagnoserOutput, AuditorOutput):
        safe = _gemini_safe_schema(cls)
        assert "additionalProperties" not in safe
        assert "properties" in safe


