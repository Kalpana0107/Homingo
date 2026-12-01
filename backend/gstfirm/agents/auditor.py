"""Agent 2 (Independent Auditor): anti-drift raw-data verification and disagreement flagging."""
from __future__ import annotations

from typing import Any

from backend.gstfirm.agents.diagnoser import _is_sec_17_5
from backend.gstfirm.agents.llm_client import CallMeta, call_structured
from backend.gstfirm.contracts import (
    AuditorOutput,
    DeterministicRuleResult,
    DiagnoserOutput,
    GSTR2BEntryInput,
    PolicyConfig,
    PurchaseInvoiceInput,
)

AUDITOR_SYSTEM_PROMPT = (
    "You are Agent 2 (Independent Auditor) in an Indian GST Accounting Firm. "
    "You receive the raw PurchaseInvoiceInput JSON, DeterministicRuleResult JSON, and DiagnoserOutput JSON. "
    "Verify:\n"
    "1. evidence_quote is grounded in the raw invoice or discrepancy data.\n"
    "2. No Section 17(5) blocked-ITC trap (food/dinner/catering, personal car repair, club/travel) was missed.\n"
    "3. suggested_ims_action obeys deterministic_bucket and hard_escalation_required.\n"
    "If anything is inconsistent or ungrounded, set verdict='DISAGREE' or 'ESCALATE_TO_CA' and quote_verified=false."
)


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

