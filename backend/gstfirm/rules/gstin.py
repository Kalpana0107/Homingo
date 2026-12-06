"""Deterministic GSTIN validation, Mod-36 checksum, PoS tax split, Rule 37, RCM, and arithmetic checks."""

from __future__ import annotations

import calendar
import re
from datetime import date, datetime

from backend.gstfirm.contracts import PurchaseInvoiceInput, RuleFlagCode

GSTIN_CHARSET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
GSTIN_REGEX = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")
MIN_STATE_CODE = 1
MAX_STATE_CODE = 38
RCM_SAC_CODES = frozenset({"996511", "996512", "998211"})


def compute_gstin_check_digit(first14: str) -> str:
    """Compute the 15th Mod-36 weighted check character for a 14-character GSTIN prefix."""
    prefix = first14.strip().upper()
    if len(prefix) != 14:
        raise ValueError(f"Expected 14-character GSTIN prefix, got length {len(prefix)}.")

    total = 0
    for idx, ch in enumerate(prefix):
        val = GSTIN_CHARSET.find(ch)
        if val < 0:
            raise ValueError(f"Invalid GSTIN character '{ch}' at position {idx}.")
        factor = 1 if idx % 2 == 0 else 2
        prod = val * factor
        total += (prod // 36) + (prod % 36)

    check_code = (36 - (total % 36)) % 36
    return GSTIN_CHARSET[check_code]


def validate_gstin(gstin: str) -> list[RuleFlagCode]:
    """Validate 15-character GSTIN format, state code (01-38), and Mod-36 check digit."""
    cleaned = gstin.strip().upper()
    if not GSTIN_REGEX.match(cleaned):
        return ["INVALID_GSTIN_FORMAT"]

    state_code = int(cleaned[:2])
    if state_code < MIN_STATE_CODE or state_code > MAX_STATE_CODE:
        return ["INVALID_GSTIN_FORMAT"]

    expected_digit = compute_gstin_check_digit(cleaned[:14])
    if cleaned[14] != expected_digit:
        return ["INVALID_GSTIN_CHECKSUM"]

    return []


def validate_state_tax_split(
    invoice: PurchaseInvoiceInput,
    client_state_code: str,
) -> list[RuleFlagCode]:
    """Verify PoS intra-state CGST==SGST & IGST==0 vs inter-state IGST & CGST==SGST==0."""
    cleaned_gstin = invoice.supplier_gstin.strip().upper()
    if len(cleaned_gstin) < 2 or not cleaned_gstin[:2].isdigit():
        return []

    supplier_state = cleaned_gstin[:2]
    raw_pos = (invoice.place_of_supply or client_state_code).strip().upper()
    pos_state = raw_pos[:2] if len(raw_pos) >= 2 and raw_pos[:2].isdigit() else client_state_code

    if supplier_state == pos_state:
        if invoice.igst_paise != 0 or invoice.cgst_paise != invoice.sgst_paise:
            return ["TAX_SPLIT_STATE_MISMATCH", "POS_TAX_SPLIT_ERROR"]
    else:
        if invoice.cgst_paise != 0 or invoice.sgst_paise != 0:
            return ["TAX_SPLIT_STATE_MISMATCH", "POS_TAX_SPLIT_ERROR"]

    return []


def validate_rule_37_180d(
    invoice: PurchaseInvoiceInput,
    filing_period: str,
) -> tuple[bool, int | None]:
    """CGST Rule 37: unpaid invoices older than 180 days at filing period end require Table 4(B)(2) reversal."""
    if invoice.payment_status != "UNPAID":
        return False, None

    try:
        year_s, month_s = filing_period.strip().split("-", 1)
        year_i, month_i = int(year_s), int(month_s)
        last_day = calendar.monthrange(year_i, month_i)[1]
        period_end = date(year_i, month_i, last_day)
        inv_date = datetime.strptime(invoice.invoice_date.strip(), "%Y-%m-%d").date()
    except (ValueError, IndexError):
        return False, None

    age_days = (period_end - inv_date).days
    return age_days > 180, age_days


def is_rcm_applicable(invoice: PurchaseInvoiceInput) -> bool:
    """CGST Sec 9(3): detect GTA / Legal Services SAC codes or explicit RCM flag."""
    sac = invoice.hsn_sac_code.strip()
    return bool(invoice.is_rcm) or sac in RCM_SAC_CODES


def validate_invoice_arithmetic(
    invoice: PurchaseInvoiceInput,
    rounding_tolerance_paise: int,
) -> list[RuleFlagCode]:
    """Verify taxable + cgst + sgst + igst equals total within rounding tolerance."""
    computed_total = (
        invoice.taxable_paise
        + invoice.cgst_paise
        + invoice.sgst_paise
        + invoice.igst_paise
    )
    if abs(computed_total - invoice.total_paise) > rounding_tolerance_paise:
        return ["ARITHMETIC_MISMATCH"]
    return []

