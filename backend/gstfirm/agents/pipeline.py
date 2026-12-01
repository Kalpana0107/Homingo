"""2-Agent linear pipeline (Diagnoser -> Auditor -> Deterministic Tie-Breaker)."""
from __future__ import annotations

import os
import time
from collections import defaultdict

from backend.gstfirm.agents.auditor import audit_invoice
from backend.gstfirm.agents.diagnoser import diagnose_invoice
from backend.gstfirm.contracts import (
    DeterministicRuleResult,
    GSTR2BEntryInput,
    InvoiceCloseRecord,
    PolicyConfig,
    PurchaseInvoiceInput,
    RuleFlagCode,
    UsageMetrics,
)


def _format_inr_from_paise(paise: int) -> str:
    rupees = paise // 100
    rem = paise % 100
    return f"Rs {rupees:,}.{rem:02d}"


def _append_flag(flags: list[RuleFlagCode], flag: RuleFlagCode) -> list[RuleFlagCode]:
    if flag not in flags:
        return [*flags, flag]
    return flags


def run_agent_pipeline(
    policy: PolicyConfig,
    invoices: list[PurchaseInvoiceInput],
    gstr2b_entries: list[GSTR2BEntryInput],
    rule_results: dict[str, DeterministicRuleResult],
) -> tuple[list[InvoiceCloseRecord], UsageMetrics]:
    """Run Diagnoser -> Auditor -> Deterministic Tie-Breaker sequentially for all invoices."""
    start = time.perf_counter()
    total_tokens = 0
    total_cost_paise = 0
    mock_llm = os.getenv("MOCK_LLM", "true").strip().lower() == "true"

    matched_2b_ids = {
        rr.matched_gstr2b_entry_id
        for rr in rule_results.values()
        if rr.matched_gstr2b_entry_id is not None
    }
    entry_by_id = {e.entry_id: e for e in gstr2b_entries}
    unmatched_by_gstin: dict[str, list[GSTR2BEntryInput]] = defaultdict(list)
    for entry in gstr2b_entries:
        if entry.entry_id not in matched_2b_ids:
            unmatched_by_gstin[entry.supplier_gstin].append(entry)

    records: list[InvoiceCloseRecord] = []

    for invoice in invoices:
        rule_result = rule_results[invoice.invoice_id]
        vendor_unmatched = unmatched_by_gstin.get(invoice.supplier_gstin, [])

        diagnoser_out, d_meta, d_fallback = diagnose_invoice(
            policy=policy,
            invoice=invoice,
            rule_result=rule_result,
            unmatched_vendor_2b_entries=vendor_unmatched,
        )
        total_tokens += d_meta.prompt_tokens + d_meta.completion_tokens
        total_cost_paise += d_meta.cost_paise

        candidate_2b_id = diagnoser_out.matched_gstr2b_entry_id or rule_result.matched_gstr2b_entry_id
        candidate_2b = entry_by_id.get(candidate_2b_id) if candidate_2b_id else None

        auditor_out, a_meta, a_fallback = audit_invoice(
            policy=policy,
            invoice=invoice,
            matched_or_candidate_2b=candidate_2b,
            rule_result=rule_result,
            diagnoser_output=diagnoser_out,
        )
        total_tokens += a_meta.prompt_tokens + a_meta.completion_tokens
        total_cost_paise += a_meta.cost_paise

        used_fallback = d_fallback or a_fallback
        updated_flags = list(rule_result.rule_flags)
        if diagnoser_out.blocked_itc_sec_17_5:
            updated_flags = _append_flag(updated_flags, "BLOCKED_ITC_SEC_17_5")
        if auditor_out.verdict == "DISAGREE":
            updated_flags = _append_flag(updated_flags, "AGENT_AUDITOR_DISAGREEMENT")
        if used_fallback:
            updated_flags = _append_flag(updated_flags, "AGENT_SCHEMA_FALLBACK")

        updated_rule_result = rule_result.model_copy(update={"rule_flags": updated_flags})
        final_bucket = (
            diagnoser_out.suggested_bucket
            if rule_result.deterministic_bucket == "MISSING_IN_2B"
            and diagnoser_out.suggested_bucket == "PROBABLE_FUZZY_MATCH"
            else rule_result.deterministic_bucket
        )

        # Deterministic Python Tie-Breaker (HG2): cannot be overridden by LLM
        reasons: list[str] = []
        if updated_rule_result.hard_escalation_required:
            reasons.append("Deterministic hard escalation / policy cap triggered")
        if final_bucket != "EXACT_MATCH":
            reasons.append(f"Non-exact bucket: {final_bucket}")
        if diagnoser_out.blocked_itc_sec_17_5:
            reasons.append("Section 17(5) blocked ITC detected")
        if diagnoser_out.suggested_ims_action == "ESCALATE_TO_CA":
            reasons.append("Diagnoser requested CA escalation")
        if auditor_out.verdict != "AGREE":
            reasons.append(f"Auditor verdict: {auditor_out.verdict}")
        if not auditor_out.quote_verified:
            reasons.append("Auditor could not verify evidence quote")
        if used_fallback:
            reasons.append("Agent schema fallback triggered")

        if reasons:
            needs_ca_review = True
            final_status = "PENDING_CA_REVIEW"
            final_ims_action = (
                "KEEP_PENDING"
                if final_bucket in {"MISSING_IN_2B", "AMOUNT_MISMATCH"}
                and not updated_rule_result.hard_escalation_required
                and auditor_out.verdict == "AGREE"
                else "ESCALATE_TO_CA"
            )
            ca_review_reason = "; ".join(reasons)
        else:
            needs_ca_review = False
            final_status = "AUTO_APPROVED"
            final_ims_action = "ACCEPT"
            ca_review_reason = None

        records.append(
            InvoiceCloseRecord(
                input=invoice,
                rule_result=updated_rule_result,
                diagnoser=diagnoser_out,
                auditor=auditor_out,
                final_bucket=final_bucket,
                final_ims_action=final_ims_action,
                needs_ca_review=needs_ca_review,
                ca_review_reason=ca_review_reason,
                final_status=final_status,
                ca_note=None,
            )
        )

    # Consolidated per-supplier chase emails for MISSING_IN_2B & AMOUNT_MISMATCH
    by_supplier: dict[str, list[InvoiceCloseRecord]] = defaultdict(list)
    for rec in records:
        if rec.final_bucket in {"MISSING_IN_2B", "AMOUNT_MISMATCH"}:
            by_supplier[rec.input.supplier_gstin].append(rec)

    for gstin, group in by_supplier.items():
        supplier_name = group[0].input.supplier_name
        inv_nums = [r.input.invoice_number for r in group]
        at_risk_paise = sum(r.input.cgst_paise + r.input.sgst_paise + r.input.igst_paise for r in group)
        email_body = (
            f"Subject: Urgent GSTR-1 Filing Follow-Up ({len(group)} Invoices - {_format_inr_from_paise(at_risk_paise)} ITC at Risk)\n\n"
            f"Dear {supplier_name} ({gstin}) Team,\n\n"
            f"During our {policy.filing_period} GSTR-2B reconciliation for {policy.client_name}, "
            f"the following invoice(s) are missing or mismatched in GSTR-2B: {', '.join(inv_nums)}.\n"
            f"Total ITC at risk: {_format_inr_from_paise(at_risk_paise)}.\n"
            f"Please file/amend your GSTR-1 at the earliest.\n\n"
            f"Regards,\nAccounts & GST Compliance Team"
        )
        for rec in group:
            rec.diagnoser = rec.diagnoser.model_copy(update={"supplier_chase_email": email_body})

    elapsed_ms = int((time.perf_counter() - start) * 1000)
    usage = UsageMetrics(
        llm_tokens_used=total_tokens,
        llm_cost_paise=total_cost_paise,
        processing_time_ms=elapsed_ms,
        mock_llm=mock_llm,
    )
    return records, usage

