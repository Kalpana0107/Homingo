"""Deterministic GSTR-2B matching and hard financial cap evaluation engine."""

from __future__ import annotations

from collections import Counter, defaultdict

from backend.gstfirm.contracts import (
    DeterministicRuleResult,
    GSTR2BEntryInput,
    MatchBucket,
    PolicyConfig,
    PurchaseInvoiceInput,
    RuleFlagCode,
)
from backend.gstfirm.rules.gstin import (
    is_rcm_applicable,
    validate_gstin,
    validate_invoice_arithmetic,
    validate_rule_37_180d,
    validate_state_tax_split,
)

_INVALIDITY_FLAGS: set[RuleFlagCode] = {
    "INVALID_GSTIN_FORMAT",
    "INVALID_GSTIN_CHECKSUM",
    "TAX_SPLIT_STATE_MISMATCH",
    "POS_TAX_SPLIT_ERROR",
    "ARITHMETIC_MISMATCH",
    "DUPLICATE_INVOICE_ID",
}

_POLICY_FLAGS: set[RuleFlagCode] = {
    "OVER_SINGLE_INVOICE_CAP",
    "OVER_CLOSE_UNMATCHED_ITC_CAP",
}

_STATUTORY_FLAGS: set[RuleFlagCode] = {
    "INVALID_GSTIN_FORMAT",
    "INVALID_GSTIN_CHECKSUM",
    "TAX_SPLIT_STATE_MISMATCH",
    "POS_TAX_SPLIT_ERROR",
    "ARITHMETIC_MISMATCH",
    "DUPLICATE_INVOICE_ID",
    "BLOCKED_ITC_SEC_17_5",
    "RULE_37_180D_REVERSAL",
    "RCM_SEC_9_3",
}


def _invoice_tax_paise(cgst: int, sgst: int, igst: int) -> int:
    return cgst + sgst + igst


def _norm_key(gstin: str, invoice_number: str) -> tuple[str, str]:
    return (gstin.strip().upper(), invoice_number.strip().upper())


def _compute_table_route(bucket: MatchBucket, flags: list[RuleFlagCode]) -> str:
    if bucket == "INVALID_RECORD":
        return "Hold / Excluded - Invalid Invoice or PoS Tax Split"
    if "RCM_SEC_9_3" in flags:
        return "Table 3.1(d) (Liability) & Table 4(A)(3) (RCM ITC)"
    if "RULE_37_180D_REVERSAL" in flags:
        return "Table 4(B)(2) - Temporary Reversal (Rule 37)"
    if bucket == "EXACT_MATCH":
        return "Table 4(A)(5) - All Other ITC"
    return "Hold / Excluded - GSTR-2B Reconciliation"


def evaluate_deterministic_rules(
    policy: PolicyConfig,
    invoices: list[PurchaseInvoiceInput],
    gstr2b_entries: list[GSTR2BEntryInput],
) -> dict[str, DeterministicRuleResult]:
    """Run all deterministic GST validations, exact 2B matching, statutory checks, and firm policy caps."""
    key_counts = Counter(_norm_key(inv.supplier_gstin, inv.invoice_number) for inv in invoices)

    gstr2b_index: dict[tuple[str, str], list[GSTR2BEntryInput]] = defaultdict(list)
    for entry in gstr2b_entries:
        gstr2b_index[_norm_key(entry.supplier_gstin, entry.invoice_number)].append(entry)

    results: dict[str, DeterministicRuleResult] = {}
    invoice_tax_by_id: dict[str, int] = {}

    for inv in invoices:
        flags: list[RuleFlagCode] = []
        notes: list[str] = []
        hard_escalation = False
        inv_tax = _invoice_tax_paise(inv.cgst_paise, inv.sgst_paise, inv.igst_paise)
        invoice_tax_by_id[inv.invoice_id] = inv_tax

        key = _norm_key(inv.supplier_gstin, inv.invoice_number)
        if key_counts[key] > 1:
            flags.append("DUPLICATE_INVOICE_ID")
            notes.append(f"Duplicate (supplier_gstin, invoice_number) detected: {key}.")

        gstin_flags = validate_gstin(inv.supplier_gstin)
        for flag in gstin_flags:
            flags.append(flag)
            notes.append(f"GSTIN validation failed ({flag}) for '{inv.supplier_gstin}'.")

        split_flags = validate_state_tax_split(inv, policy.client_state_code)
        for flag in split_flags:
            if flag not in flags:
                flags.append(flag)
        if split_flags:
            pos_code = (inv.place_of_supply or policy.client_state_code)[:2]
            notes.append(
                f"Place-of-Supply tax-split mismatch: supplier state {inv.supplier_gstin[:2]} vs PoS state {pos_code}."
            )

        arith_flags = validate_invoice_arithmetic(inv, policy.rounding_tolerance_paise)
        for flag in arith_flags:
            flags.append(flag)
            notes.append("Invoice taxable + tax components do not sum to total within rounding tolerance.")

        matched_entry_id: str | None = None
        tax_variance = 0
        bucket: MatchBucket

        if any(f in _INVALIDITY_FLAGS for f in flags):
            bucket = "INVALID_RECORD"
            hard_escalation = True
            tax_variance = inv_tax
        else:
            candidates = gstr2b_index.get(key, [])
            date_matched = [
                c for c in candidates if c.invoice_date.strip() == inv.invoice_date.strip()
            ]
            if date_matched:
                entry = date_matched[0]
                matched_entry_id = entry.entry_id
                entry_tax = _invoice_tax_paise(
                    entry.cgst_paise, entry.sgst_paise, entry.igst_paise
                )
                tax_variance = inv_tax - entry_tax
                total_diff = abs(inv.total_paise - entry.total_paise)
                if (
                    abs(tax_variance) <= policy.rounding_tolerance_paise
                    and total_diff <= policy.rounding_tolerance_paise
                ):
                    bucket = "EXACT_MATCH"
                    notes.append(
                        f"Exact GSTR-2B match against {entry.entry_id} (tax variance {tax_variance} paise)."
                    )
                else:
                    bucket = "AMOUNT_MISMATCH"
                    notes.append(
                        f"Amount mismatch against {entry.entry_id}: tax variance {tax_variance} paise."
                    )
            else:
                bucket = "MISSING_IN_2B"
                tax_variance = inv_tax
                notes.append("No exact GSTR-2B match found for supplier GSTIN, invoice number, and date.")

        rule37_triggered, age_days = validate_rule_37_180d(inv, policy.filing_period)
        if rule37_triggered:
            flags.append("RULE_37_180D_REVERSAL")
            hard_escalation = True
            notes.append(
                f"CGST Rule 37: UNPAID invoice is {age_days} days old (>180 days from {inv.invoice_date}); route to Table 4(B)(2) temporary reversal."
            )

        if is_rcm_applicable(inv):
            flags.append("RCM_SEC_9_3")
            hard_escalation = True
            notes.append(
                f"Reverse Charge Sec 9(3) applicable (SAC {inv.hsn_sac_code}): route to Table 3.1(d) liability & Table 4(A)(3) RCM ITC."
            )

        if inv.total_paise > policy.single_invoice_cap_paise:
            flags.append("OVER_SINGLE_INVOICE_CAP")
            hard_escalation = True
            notes.append(
                f"Firm Policy (non-statutory): Invoice total {inv.total_paise} paise exceeds single-invoice review cap {policy.single_invoice_cap_paise} paise."
            )

        statutory_flags = [f for f in flags if f in _STATUTORY_FLAGS]
        policy_flags = [f for f in flags if f in _POLICY_FLAGS]
        non_statutory_policy = len(policy_flags) > 0
        table_route = _compute_table_route(bucket, flags)

        results[inv.invoice_id] = DeterministicRuleResult(
            invoice_id=inv.invoice_id,
            deterministic_bucket=bucket,
            matched_gstr2b_entry_id=matched_entry_id,
            rule_flags=flags,
            tax_variance_paise=tax_variance,
            hard_escalation_required=hard_escalation,
            rule_notes=notes,
            gstr3b_table_route=table_route,
            non_statutory_firm_policy=non_statutory_policy,
            policy_flags=policy_flags,
            statutory_flags=statutory_flags,
        )

    unmatched_ids = [
        inv_id
        for inv_id, res in results.items()
        if res.deterministic_bucket != "EXACT_MATCH"
    ]
    total_unmatched_itc = sum(invoice_tax_by_id[inv_id] for inv_id in unmatched_ids)

    if total_unmatched_itc > policy.unmatched_itc_cap_paise:
        cap_note = (
            f"Firm Policy (non-statutory): Close-wide unmatched ITC {total_unmatched_itc} paise exceeds cap "
            f"{policy.unmatched_itc_cap_paise} paise."
        )
        for inv_id in unmatched_ids:
            res = results[inv_id]
            updated_flags = list(res.rule_flags)
            if "OVER_CLOSE_UNMATCHED_ITC_CAP" not in updated_flags:
                updated_flags.append("OVER_CLOSE_UNMATCHED_ITC_CAP")
            updated_policy_flags = list(res.policy_flags)
            if "OVER_CLOSE_UNMATCHED_ITC_CAP" not in updated_policy_flags:
                updated_policy_flags.append("OVER_CLOSE_UNMATCHED_ITC_CAP")
            updated_notes = [*res.rule_notes, cap_note]
            results[inv_id] = res.model_copy(
                update={
                    "rule_flags": updated_flags,
                    "hard_escalation_required": True,
                    "rule_notes": updated_notes,
                    "non_statutory_firm_policy": True,
                    "policy_flags": updated_policy_flags,
                }
            )

    return results

