"""Deterministic GSTR-3B integer-paise summary and supplier exposure grouper."""

from __future__ import annotations

from collections import defaultdict

from backend.gstfirm.contracts import (
    GSTR3BSummary,
    InvoiceCloseRecord,
    SupplierExposureGroup,
    UsageMetrics,
)


def _format_paise_inr(paise: int) -> str:
    sign = "-" if paise < 0 else ""
    abs_p = abs(paise)
    rupees = abs_p // 100
    rem = abs_p % 100
    return f"{sign}Rs {rupees:,}.{rem:02d}"


def _invoice_tax_paise(record: InvoiceCloseRecord) -> int:
    inp = record.input
    return inp.cgst_paise + inp.sgst_paise + inp.igst_paise


def _is_blocked_record(record: InvoiceCloseRecord) -> bool:
    return (
        record.diagnoser.blocked_itc_sec_17_5
        or "BLOCKED_ITC_SEC_17_5" in record.rule_result.rule_flags
        or record.final_status == "CA_REJECTED"
        or record.final_ims_action == "REJECT"
    )


def _is_eligible_record(record: InvoiceCloseRecord) -> bool:
    if _is_blocked_record(record):
        return False
    if record.final_bucket != "EXACT_MATCH":
        return False
    if record.final_status == "AUTO_APPROVED" and record.final_ims_action == "ACCEPT":
        return True
    if record.final_status == "CA_APPROVED":
        return True
    if record.final_status == "CA_OVERRIDDEN" and record.final_ims_action == "ACCEPT":
        return True
    return False


def build_gstr3b_summary(
    records: list[InvoiceCloseRecord],
    usage: UsageMetrics,
) -> GSTR3BSummary:
    """Aggregate exact integer-paise GSTR-3B ITC totals and supplier exposure groups."""
    auto_approved_count = 0
    pending_ca_review_count = 0
    ca_resolved_count = 0
    eligible_itc_paise = 0
    ineligible_blocked_itc_paise = 0
    at_risk_unmatched_itc_paise = 0

    grouped_records: dict[tuple[str, str], list[InvoiceCloseRecord]] = defaultdict(list)

    for rec in records:
        if rec.final_status == "AUTO_APPROVED":
            auto_approved_count += 1
        elif rec.final_status == "PENDING_CA_REVIEW":
            pending_ca_review_count += 1
        elif rec.final_status in {"CA_APPROVED", "CA_REJECTED", "CA_OVERRIDDEN"}:
            ca_resolved_count += 1

        tax = _invoice_tax_paise(rec)
        if _is_blocked_record(rec):
            ineligible_blocked_itc_paise += tax
        elif _is_eligible_record(rec):
            eligible_itc_paise += tax
        else:
            at_risk_unmatched_itc_paise += tax
            if rec.final_bucket != "EXACT_MATCH":
                grouped_records[(rec.input.supplier_name, rec.input.supplier_gstin)].append(rec)

    exposure_groups: list[SupplierExposureGroup] = []
    for (supplier_name, supplier_gstin), grp in grouped_records.items():
        invoice_ids = [r.input.invoice_id for r in grp]
        invoice_numbers = [r.input.invoice_number for r in grp]
        at_risk_paise = sum(_invoice_tax_paise(r) for r in grp)
        root_cause = grp[0].diagnoser.root_cause_group
        bullet_lines = "\n".join(
            f"- {r.input.invoice_number} ({r.input.invoice_date}): ITC {_format_paise_inr(_invoice_tax_paise(r))}"
            for r in grp
        )
        draft_email = (
            f"Subject: Urgent GSTR-1 Reconciliation Follow-Up ({len(grp)} Invoice(s) - "
            f"{_format_paise_inr(at_risk_paise)} ITC)\n\n"
            f"Dear {supplier_name} Accounts Team,\n\n"
            f"The following invoice(s) under GSTIN {supplier_gstin} require GSTR-1/2B resolution:\n"
            f"{bullet_lines}\n\n"
            "Please share an updated filing confirmation at your earliest convenience."
        )
        exposure_groups.append(
            SupplierExposureGroup(
                supplier_name=supplier_name,
                supplier_gstin=supplier_gstin,
                invoice_ids=invoice_ids,
                invoice_numbers=invoice_numbers,
                at_risk_itc_paise=at_risk_paise,
                root_cause=root_cause,
                draft_email=draft_email,
            )
        )

    exposure_groups.sort(key=lambda g: g.at_risk_itc_paise, reverse=True)

    return GSTR3BSummary(
        total_invoices=len(records),
        auto_approved_count=auto_approved_count,
        pending_ca_review_count=pending_ca_review_count,
        ca_resolved_count=ca_resolved_count,
        eligible_itc_paise=eligible_itc_paise,
        ineligible_blocked_itc_paise=ineligible_blocked_itc_paise,
        at_risk_unmatched_itc_paise=at_risk_unmatched_itc_paise,
        llm_tokens_used=usage.llm_tokens_used,
        llm_cost_paise=usage.llm_cost_paise,
        processing_time_ms=usage.processing_time_ms,
        mock_llm=usage.mock_llm,
        supplier_exposure_groups=exposure_groups,
    )

