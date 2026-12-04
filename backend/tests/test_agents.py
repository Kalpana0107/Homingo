"""Offline unit tests for TEAM-2 agents (U4 + U5) with MOCK_LLM=true."""
from __future__ import annotations

import pytest

from backend.gstfirm.agents.auditor import audit_invoice
from backend.gstfirm.agents.bill_reader import read_and_audit_bill
from backend.gstfirm.agents.diagnoser import diagnose_invoice
from backend.gstfirm.agents.llm_client import CallMeta, _gemini_safe_schema, call_structured_with_image
from backend.gstfirm.agents.pipeline import run_agent_pipeline
from backend.gstfirm.agents.whatsapp_drafter import draft_whatsapp
from backend.gstfirm.contracts import (
    AuditorOutput,
    BillReadRawOutput,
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
    for cls in (DiagnoserOutput, AuditorOutput, BillReadRawOutput):
        safe = _gemini_safe_schema(cls)
        assert "additionalProperties" not in safe
        assert "properties" in safe


def test_call_structured_with_image_mock_mode() -> None:
    def _mock(meta: dict) -> BillReadRawOutput:
        return BillReadRawOutput(
            invoice_number="PH/01",
            supplier_gstin="27AAACK4321M1ZJ",
            supplier_name="Kalyani Precision Metals Pvt Ltd",
            invoice_date="2026-11-24",
            taxable_paise=100_000,
            cgst_paise=9_000,
            sgst_paise=9_000,
            igst_paise=0,
            total_paise=118_000,
            confidence=0.6 if meta["is_blurry"] else 0.95,
            notes="Test bill",
        )

    out, meta = call_structured_with_image(
        schema_cls=BillReadRawOutput,
        system_prompt="Extract",
        text_prompt="Read",
        image_bytes=b"blurry-sample",
        mime_type="image/jpeg",
        mock_handler=_mock,
    )
    assert out is not None
    assert out.confidence == 0.6
    assert meta.cost_paise == 0


def test_read_and_audit_bill_clean_and_blurry() -> None:
    clean_raw, clean_agreed, _ = read_and_audit_bill(b"clean-jpeg-bytes", "image/jpeg")
    assert clean_raw.confidence >= 0.8
    assert clean_agreed is True
    assert isinstance(clean_raw.total_paise, int)

    blurry_raw, blurry_agreed, reason = read_and_audit_bill(b"blurry-png-bytes", "image/png")
    assert blurry_raw.confidence < 0.8
    assert blurry_agreed is False
    assert "Low" in reason or "blurry" in reason.lower()


def test_draft_whatsapp_formats_rupees_and_high_risk_urgency() -> None:
    bills = [
        {"invoice_number": "AF/2026/088", "total_paise": 2_950_000},
        {"invoice_number": "AF/2026/094", "total_paise": 1_770_000},
    ]
    high_msg = draft_whatsapp("Apex Fasteners Pvt Ltd", bills, "HIGH")
    low_msg = draft_whatsapp("Kalyani Precision Metals Pvt Ltd", bills, "LOW")

    assert "AF/2026/088" in high_msg
    assert "AF/2026/094" in high_msg
    assert "₹47,200.00" in high_msg
    assert "URGENT" in high_msg
    assert "URGENT" not in low_msg



def test_olostep_grounding_offline_deterministic() -> None:
    from backend.gstfirm.agents.olostep_grounding import ground_section_17_5_citation

    citation = ground_section_17_5_citation("996331", "Diwali team dinner catering")
    assert "Sec 17(5)" in citation
    assert "food and beverages" in citation.lower()


def test_olostep_grounding_live_and_not_found_fallback(monkeypatch: pytest.MonkeyPatch) -> None:
    import io
    import json
    from backend.gstfirm.agents.olostep_grounding import ground_section_17_5_citation

    monkeypatch.setenv("MOCK_LLM", "false")
    monkeypatch.setenv("OLOSTEP_API_KEY", "olostep_test_key")

    class _FakeResponse:
        def __init__(self, payload: dict) -> None:
            self._buf = io.BytesIO(json.dumps(payload).encode("utf-8"))

        def read(self) -> bytes:
            return self._buf.read()

        def __enter__(self):
            return self

        def __exit__(self, *args) -> None:
            return None

    monkeypatch.setattr(
        "urllib.request.urlopen",
        lambda req, timeout=8: _FakeResponse({"result": {"answer": "Section 17(5)(b)(i) blocks catering ITC."}}),
    )
    live_citation = ground_section_17_5_citation("996331", "Diwali team dinner")
    assert live_citation.startswith("Olostep CBIC Grounding:")
    assert "Section 17(5)(b)(i)" in live_citation

    monkeypatch.setattr(
        "urllib.request.urlopen",
        lambda req, timeout=8: _FakeResponse({"result": {"answer": "NOT_FOUND"}}),
    )
    fallback_citation = ground_section_17_5_citation("996331", "Diwali team dinner")
    assert "CGST Act Sec 17(5)" in fallback_citation
