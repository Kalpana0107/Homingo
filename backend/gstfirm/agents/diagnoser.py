"""Agent 1 (Diagnoser): fuzzy GSTR-2B matching, Sec 17(5) blocked-ITC detection, and root-cause grouping."""
from __future__ import annotations

import re
from datetime import datetime
from typing import Any

from backend.gstfirm.agents.llm_client import CallMeta, call_structured
from backend.gstfirm.agents.olostep_grounding import ground_section_17_5_citation
from backend.gstfirm.contracts import (
    DeterministicRuleResult,
    DiagnoserOutput,
    GSTR2BEntryInput,
    PolicyConfig,
    PurchaseInvoiceInput,
)

SEC_17_5_KEYWORDS = (
    "diwali",
    "dinner",
    "lunch",
    "catering",
    "food",
    "restaurant",
    "banquet",
    "personal car",
    "car repair",
    "club membership",
    "gym",
    "personal travel",
)

DIAGNOSER_SYSTEM_PROMPT = (
    "You are Agent 1 (Exception Diagnoser) in an Indian GST Accounting Firm. "
    "Analyze the raw PurchaseInvoiceInput, DeterministicRuleResult, and unmatched GSTR-2B entries "
    "for the same supplier. "
    "Rules:\n"
    "1. Check line_description for Section 17(5) blocked ITC (food/catering/dinner/snacks/tea, personal car/SUV/vehicle repair, "
    "club/gym membership, personal travel) EVEN IF deterministic_bucket == 'EXACT_MATCH'. "
    "CRITICAL GSTN IMS RULE: If deterministic_bucket == 'EXACT_MATCH' and a valid vendor bill is blocked under Sec 17(5), "
    "set suggested_ims_action='ACCEPT' (so there is no false supplier mismatch on IMS) and explain in reasoning to reverse ITC in Table 4(B)(1).\n"
    "2. If deterministic_bucket == 'MISSING_IN_2B' and an unmatched 2B entry has matching total_paise and "
    "similar invoice digits/OCR-similar characters (O/0, I/1) or date within 3 days, set suggested_bucket='PROBABLE_FUZZY_MATCH', "
    "matched_gstr2b_entry_id=<entry_id>, root_cause_group='INVOICE_TYPO_FORMAT', suggested_ims_action='ESCALATE_TO_CA'.\n"
    "3. Respect statutory flags in rule_result (POS_TAX_SPLIT_ERROR, RULE_37_180D_REVERSAL, RCM_SEC_9_3) and firm policy cap flags.\n"
    "4. Copy evidence_quote verbatim from line_description or discrepancy figures.\n"
    "5. Output strictly valid DiagnoserOutput JSON."
)


def _digits_only(value: str) -> str:
    return re.sub(r"\D", "", value or "")


def _alnum_upper(value: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", (value or "").upper())


def _date_diff_days(d1: str, d2: str) -> int | None:
    try:
        dt1 = datetime.strptime(d1, "%Y-%m-%d")
        dt2 = datetime.strptime(d2, "%Y-%m-%d")
        return abs((dt1 - dt2).days)
    except ValueError:
        return None


def _is_sec_17_5(description: str) -> bool:
    lowered = (description or "").lower()
    return any(kw in lowered for kw in SEC_17_5_KEYWORDS)


def _find_fuzzy_2b_match(
    invoice: PurchaseInvoiceInput,
    unmatched_entries: list[GSTR2BEntryInput],
    tolerance_paise: int,
) -> GSTR2BEntryInput | None:
    inv_alnum = _alnum_upper(invoice.invoice_number)
    inv_digits = _digits_only(invoice.invoice_number)

    for entry in unmatched_entries:
        if entry.supplier_gstin != invoice.supplier_gstin:
            continue
        if abs(entry.total_paise - invoice.total_paise) > tolerance_paise:
            continue
        ent_alnum = _alnum_upper(entry.invoice_number)
        ent_digits = _digits_only(entry.invoice_number)
        day_diff = _date_diff_days(invoice.invoice_date, entry.invoice_date)

        same_alnum = inv_alnum == ent_alnum and inv_alnum != ""
        digits_overlap = bool(inv_digits and ent_digits and (inv_digits.endswith(ent_digits) or ent_digits.endswith(inv_digits)))
        close_date = day_diff is not None and day_diff <= 3

        if same_alnum or digits_overlap or close_date:
            return entry
    return None


def mock_diagnoser(user_payload: dict[str, Any]) -> DiagnoserOutput:
    invoice = PurchaseInvoiceInput.model_validate(user_payload["invoice"])
    rule_result = DeterministicRuleResult.model_validate(user_payload["rule_result"])
    unmatched = [GSTR2BEntryInput.model_validate(e) for e in user_payload.get("unmatched_vendor_2b_entries", [])]
    tolerance = int(user_payload.get("rounding_tolerance_paise", 100))

    blocked = _is_sec_17_5(invoice.line_description)
    bucket = rule_result.deterministic_bucket
    matched_id = rule_result.matched_gstr2b_entry_id

    if blocked:
        citation = ground_section_17_5_citation(invoice.hsn_sac_code, invoice.line_description)
        ims_action = "ACCEPT" if bucket == "EXACT_MATCH" and not rule_result.hard_escalation_required else "ESCALATE_TO_CA"
        return DiagnoserOutput(
            invoice_id=invoice.invoice_id,
            expense_category="Staff Welfare / Blocked Sec 17(5)",
            suggested_bucket=bucket,
            matched_gstr2b_entry_id=matched_id,
            blocked_itc_sec_17_5=True,
            root_cause_group="BLOCKED_ITC_GREY_AREA",
            suggested_ims_action=ims_action,
            evidence_quote=invoice.line_description,
            reasoning=(
                f"Blocked ITC indicator detected under Section 17(5); IMS: {ims_action} -> "
                f"Reverse in Table 4(B)(1). {citation}"
            ),
            supplier_chase_email=None,
        )

    if rule_result.hard_escalation_required:
        root_group = "WRONG_GSTIN_OR_TAX_TYPE" if bucket == "INVALID_RECORD" else "OVER_POLICY_CAP"
        return DiagnoserOutput(
            invoice_id=invoice.invoice_id,
            expense_category="B2B Operations",
            suggested_bucket=bucket,
            matched_gstr2b_entry_id=matched_id,
            blocked_itc_sec_17_5=False,
            root_cause_group=root_group,
            suggested_ims_action="ESCALATE_TO_CA",
            evidence_quote=invoice.line_description,
            reasoning="Deterministic hard escalation triggered; requires CA Partner review.",
            supplier_chase_email=None,
        )

    if bucket == "MISSING_IN_2B":
        fuzzy_match = _find_fuzzy_2b_match(invoice, unmatched, tolerance)
        if fuzzy_match is not None:
            return DiagnoserOutput(
                invoice_id=invoice.invoice_id,
                expense_category="B2B Operations",
                suggested_bucket="PROBABLE_FUZZY_MATCH",
                matched_gstr2b_entry_id=fuzzy_match.entry_id,
                blocked_itc_sec_17_5=False,
                root_cause_group="INVOICE_TYPO_FORMAT",
                suggested_ims_action="ESCALATE_TO_CA",
                evidence_quote=f"Books {invoice.invoice_number} vs 2B {fuzzy_match.invoice_number}",
                reasoning="Probable fuzzy match found in GSTR-2B; pausing for CA confirmation.",
                supplier_chase_email=None,
            )
        return DiagnoserOutput(
            invoice_id=invoice.invoice_id,
            expense_category="B2B Operations",
            suggested_bucket="MISSING_IN_2B",
            matched_gstr2b_entry_id=None,
            blocked_itc_sec_17_5=False,
            root_cause_group="SUPPLIER_LATE_FILING",
            suggested_ims_action="KEEP_PENDING",
            evidence_quote=f"Invoice {invoice.invoice_number} not found in GSTR-2B",
            reasoning="Invoice missing in GSTR-2B; supplier follow-up required.",
            supplier_chase_email=None,
        )

    if bucket == "AMOUNT_MISMATCH":
        return DiagnoserOutput(
            invoice_id=invoice.invoice_id,
            expense_category="B2B Operations",
            suggested_bucket="AMOUNT_MISMATCH",
            matched_gstr2b_entry_id=matched_id,
            blocked_itc_sec_17_5=False,
            root_cause_group="VALUE_OR_TAX_DISCREPANCY",
            suggested_ims_action="KEEP_PENDING",
            evidence_quote=f"Tax variance {rule_result.tax_variance_paise} paise",
            reasoning="Tax amount differs from GSTR-2B beyond rounding tolerance.",
            supplier_chase_email=None,
        )

    return DiagnoserOutput(
        invoice_id=invoice.invoice_id,
        expense_category="B2B Operations",
        suggested_bucket="EXACT_MATCH",
        matched_gstr2b_entry_id=matched_id,
        blocked_itc_sec_17_5=False,
        root_cause_group="CLEAN",
        suggested_ims_action="ACCEPT",
        evidence_quote=invoice.line_description,
        reasoning="Clean exact GSTR-2B match with no Sec 17(5) or policy flags.",
        supplier_chase_email=None,
    )


def diagnose_invoice(
    policy: PolicyConfig,
    invoice: PurchaseInvoiceInput,
    rule_result: DeterministicRuleResult,
    unmatched_vendor_2b_entries: list[GSTR2BEntryInput],
    model_name: str | None = None,
    force_mock: bool | None = None,
) -> tuple[DiagnoserOutput, CallMeta, bool]:
    """Run Agent 1 (Diagnoser) with safe ESCALATE_TO_CA fallback on schema/network failure."""
    payload = {
        "policy": policy.model_dump(),
        "invoice": invoice.model_dump(),
        "rule_result": rule_result.model_dump(),
        "unmatched_vendor_2b_entries": [e.model_dump() for e in unmatched_vendor_2b_entries],
        "rounding_tolerance_paise": policy.rounding_tolerance_paise,
    }

    output, meta = call_structured(
        schema_cls=DiagnoserOutput,
        system_prompt=DIAGNOSER_SYSTEM_PROMPT,
        user_payload=payload,
        mock_handler=mock_diagnoser,
        model_name=model_name,
        force_mock=force_mock,
    )
    if output is not None:
        return output, meta, False

    fallback = DiagnoserOutput(
        invoice_id=invoice.invoice_id,
        expense_category="Unresolved",
        suggested_bucket=rule_result.deterministic_bucket,
        matched_gstr2b_entry_id=rule_result.matched_gstr2b_entry_id,
        blocked_itc_sec_17_5=False,
        root_cause_group="UNRESOLVED",
        suggested_ims_action="ESCALATE_TO_CA",
        evidence_quote=invoice.line_description,
        reasoning=f"Agent 1 fallback triggered: {meta.error or 'schema validation failed'}",
        supplier_chase_email=None,
    )
    return fallback, meta, True

