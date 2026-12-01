"""Deterministic GSTIN validation, Mod-36 checksum, state tax split, and arithmetic checks."""

from __future__ import annotations

import re

from backend.gstfirm.contracts import PurchaseInvoiceInput, RuleFlagCode

GSTIN_CHARSET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
GSTIN_REGEX = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")
MIN_STATE_CODE = 1
MAX_STATE_CODE = 38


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
    """Verify intra-state CGST==SGST & IGST==0 vs inter-state CGST==SGST==0."""
    cleaned_gstin = invoice.supplier_gstin.strip().upper()
    if len(cleaned_gstin) < 2 or not cleaned_gstin[:2].isdigit():
        return []

    supplier_state = cleaned_gstin[:2]
    if supplier_state == client_state_code:
        if invoice.igst_paise != 0 or invoice.cgst_paise != invoice.sgst_paise:
            return ["TAX_SPLIT_STATE_MISMATCH"]
    else:
        if invoice.cgst_paise != 0 or invoice.sgst_paise != 0:
            return ["TAX_SPLIT_STATE_MISMATCH"]

    return []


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

