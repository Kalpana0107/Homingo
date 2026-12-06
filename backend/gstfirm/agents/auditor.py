"""Agent 2 (Independent Auditor): anti-drift raw-data verification and disagreement flagging."""
from __future__ import annotations

from typing import Any

from backend.gstfirm.agents.diagnoser import _is_sec_17_5
from backend.gstfirm.agents.llm_client import CallMeta, call_structured, call_structured_with_image
from backend.gstfirm.contracts import (
    AuditorOutput,
    BillReadRawOutput,
    DeterministicRuleResult,
    DiagnoserOutput,
    GSTR2BEntryInput,
    PolicyConfig,
    PurchaseInvoiceInput,
)

AUDITOR_SYSTEM_PROMPT = (
    "You are Agent 2 (Independent Auditor) in an Indian GST Accounting Firm. "
    "You receive the raw PurchaseInvoiceInput JSON, DeterministicRuleResult JSON, and DiagnoserOutput JSON. "
    "Verify independently:\n"
    "1. evidence_quote is grounded in the raw invoice or discrepancy data.\n"
    "2. No Section 17(5) blocked-ITC trap (food/dinner/catering, personal car repair, club/travel) was missed.\n"
    "3. MIXED-SUPPLY CHECK: If line_description mixes eligible business/safety/industrial gear (e.g. safety helmets HSN 6506, "
    "goods transport vehicles, statutory Factories Act canteen) with blocked breakroom snacks/tea/refreshments and Diagnoser "
    "blanket-blocked the whole bill, set verdict='DISAGREE' and verified_ims_action='ESCALATE_TO_CA' explaining that eligible "
    "industrial items must be separated by line item.\n"
    "4. Check statutory flags: POS_TAX_SPLIT_ERROR, RULE_37_180D_REVERSAL (Table 4(B)(2)), RCM_SEC_9_3 (Table 3.1(d) & 4(A)(3)), "
    "and note that valid GSTR-2B exact-match Sec 17(5) bills MUST use IMS action ACCEPT + Table 4(B)(1) reversal (not REJECT).\n"
    "If anything is inconsistent, blanket-blocked on a mixed supply, or ungrounded, set verdict='DISAGREE' or 'ESCALATE_TO_CA'."
)


_MIXED_ELIGIBLE_CUES = (
    "safety helmet",
    "helmets",
    "safety gear",
    "ppe",
    "hsn 6506",
    "factories act",
)


def _is_mixed_supply_overblock(invoice: PurchaseInvoiceInput, diagnoser: DiagnoserOutput) -> bool:
    if not diagnoser.blocked_itc_sec_17_5:
        return False
    lowered = f"{invoice.line_description} {invoice.hsn_sac_code}".lower()
    return any(cue in lowered for cue in _MIXED_ELIGIBLE_CUES)


def _quote_is_grounded(quote: str, invoice: PurchaseInvoiceInput, rule_result: DeterministicRuleResult) -> bool:
    q = (quote or "").strip().lower()
    if not q:
        return False
    raw_blob = " ".join(
        [
            invoice.line_description,
            invoice.invoice_number,
            invoice.supplier_name,
            str(rule_result.tax_variance_paise),
        ]
    ).lower()
    return q in raw_blob or any(word in raw_blob for word in q.split() if len(word) >= 4)


def mock_auditor(user_payload: dict[str, Any]) -> AuditorOutput:
    invoice = PurchaseInvoiceInput.model_validate(user_payload["invoice"])
    rule_result = DeterministicRuleResult.model_validate(user_payload["rule_result"])
    diagnoser = DiagnoserOutput.model_validate(user_payload["diagnoser"])

    quote_ok = _quote_is_grounded(diagnoser.evidence_quote, invoice, rule_result)
    missed_sec_17_5 = _is_sec_17_5(invoice.line_description) and not diagnoser.blocked_itc_sec_17_5

    if missed_sec_17_5:
        return AuditorOutput(
            invoice_id=invoice.invoice_id,
            verdict="DISAGREE",
            verified_ims_action="ESCALATE_TO_CA",
            quote_verified=quote_ok,
            auditor_reason="Missed Section 17(5) blocked-ITC indicator in raw line_description.",
        )

    if _is_mixed_supply_overblock(invoice, diagnoser):
        return AuditorOutput(
            invoice_id=invoice.invoice_id,
            verdict="DISAGREE",
            verified_ims_action="ESCALATE_TO_CA",
            quote_verified=quote_ok,
            auditor_reason=(
                "DISAGREE / OVERRULE: Blanket Sec 17(5) block rejects eligible business/safety items "
                "(e.g. safety helmets HSN 6506). Line-item bifurcation required by CA Partner."
            ),
        )

    if rule_result.hard_escalation_required and diagnoser.suggested_ims_action == "ACCEPT":
        return AuditorOutput(
            invoice_id=invoice.invoice_id,
            verdict="DISAGREE",
            verified_ims_action="ESCALATE_TO_CA",
            quote_verified=quote_ok,
            auditor_reason="Cannot ACCEPT an invoice with hard_escalation_required=True.",
        )

    if not quote_ok:
        return AuditorOutput(
            invoice_id=invoice.invoice_id,
            verdict="ESCALATE_TO_CA",
            verified_ims_action="ESCALATE_TO_CA",
            quote_verified=False,
            auditor_reason="Diagnoser evidence_quote could not be verified against raw invoice data.",
        )

    return AuditorOutput(
        invoice_id=invoice.invoice_id,
        verdict="AGREE",
        verified_ims_action=diagnoser.suggested_ims_action,
        quote_verified=True,
        auditor_reason="Verified citation against raw invoice and deterministic rule result.",
    )


def audit_invoice(
    policy: PolicyConfig,
    invoice: PurchaseInvoiceInput,
    matched_or_candidate_2b: GSTR2BEntryInput | None,
    rule_result: DeterministicRuleResult,
    diagnoser_output: DiagnoserOutput,
    model_name: str | None = None,
    force_mock: bool | None = None,
) -> tuple[AuditorOutput, CallMeta, bool]:
    """Run Agent 2 (Auditor) with anti-drift raw JSON handoff and safe fallback."""
    payload = {
        "policy": policy.model_dump(),
        "invoice": invoice.model_dump(),
        "matched_or_candidate_2b": matched_or_candidate_2b.model_dump() if matched_or_candidate_2b else None,
        "rule_result": rule_result.model_dump(),
        "diagnoser": diagnoser_output.model_dump(),
    }

    output, meta = call_structured(
        schema_cls=AuditorOutput,
        system_prompt=AUDITOR_SYSTEM_PROMPT,
        user_payload=payload,
        mock_handler=mock_auditor,
        model_name=model_name,
        force_mock=force_mock,
    )
    if output is not None:
        return output, meta, False

    fallback = AuditorOutput(
        invoice_id=invoice.invoice_id,
        verdict="ESCALATE_TO_CA",
        verified_ims_action="ESCALATE_TO_CA",
        quote_verified=False,
        auditor_reason=f"Agent 2 fallback triggered: {meta.error or 'schema validation failed'}",
    )
    return fallback, meta, True


BILL_PHOTO_AUDITOR_SYSTEM_PROMPT = (
    "You are Agent 2 (Independent Auditor) verifying a single GST supplier bill image "
    "against the extracted BillReadRawOutput JSON. "
    "Verify that invoice_number, supplier_gstin, supplier_name, invoice_date, and "
    "printed paise figures match the image, and check if image blur or ambiguity warrants "
    "human CA review. Set verdict='AGREE' and quote_verified=true only when clearly legible "
    "and faithfully extracted; otherwise set verdict='ESCALATE_TO_CA' or 'DISAGREE' and quote_verified=false."
)


def audit_bill_photo(
    image_bytes: bytes,
    mime_type: str,
    extracted: BillReadRawOutput,
) -> tuple[AuditorOutput, CallMeta, bool]:
    """Run independent Agent 2 vision verification against extracted BillReadRawOutput."""
    text_prompt = (
        "Verify the extracted BillReadRawOutput JSON against the attached supplier bill image:\n"
        f"{extracted.model_dump_json()}"
    )

    def _mock_photo_auditor(meta_payload: dict[str, Any]) -> AuditorOutput:
        is_blurry = bool(meta_payload.get("is_blurry"))
        if is_blurry or extracted.confidence < 0.8 or len(extracted.low_confidence_fields) > 0:
            return AuditorOutput(
                invoice_id=extracted.invoice_number or "BILL_PHOTO",
                verdict="ESCALATE_TO_CA",
                verified_ims_action="ESCALATE_TO_CA",
                quote_verified=False,
                auditor_reason="Low extraction confidence (<0.80) or blurry bill photo; escalating to CA.",
            )
        return AuditorOutput(
            invoice_id=extracted.invoice_number or "BILL_PHOTO",
            verdict="AGREE",
            verified_ims_action="KEEP_PENDING",
            quote_verified=True,
            auditor_reason="Verified printed invoice number, GSTIN, and amounts against bill photo.",
        )

    output, meta = call_structured_with_image(
        schema_cls=AuditorOutput,
        system_prompt=BILL_PHOTO_AUDITOR_SYSTEM_PROMPT,
        text_prompt=text_prompt,
        image_bytes=image_bytes,
        mime_type=mime_type,
        mock_handler=_mock_photo_auditor,
    )
    if output is not None:
        return output, meta, False

    fallback = AuditorOutput(
        invoice_id=extracted.invoice_number or "BILL_PHOTO",
        verdict="ESCALATE_TO_CA",
        verified_ims_action="ESCALATE_TO_CA",
        quote_verified=False,
        auditor_reason=f"Agent 2 bill-photo fallback triggered: {meta.error or 'verification failed'}",
    )
    return fallback, meta, True

