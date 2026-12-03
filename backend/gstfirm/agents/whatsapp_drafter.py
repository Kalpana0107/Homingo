"""Supplier WhatsApp reminder drafter (text-only; never sends externally)."""
from __future__ import annotations

from typing import Any


def _format_inr_paise(paise: int) -> str:
    sign = "-" if paise < 0 else ""
    abs_p = abs(int(paise))
    rupees = abs_p // 100
    rem = abs_p % 100
    return f"{sign}₹{rupees:,}.{rem:02d}"


def draft_whatsapp(
    supplier_name: str,
    missing_bills: list[dict[str, Any]],
    risk_band: str,
) -> str:
    """Draft a polite, concise WhatsApp reminder listing missing invoices and ₹ totals."""
    total_paise = sum(int(b.get("total_paise", 0)) for b in missing_bills)
    if missing_bills:
        bill_parts = [
            f"{b.get('invoice_number', 'N/A')} ({_format_inr_paise(int(b.get('total_paise', 0)))})"
            for b in missing_bills
        ]
        bills_text = ", ".join(bill_parts)
    else:
        bills_text = "pending GSTR-1 invoice(s)"

    band_upper = (risk_band or "LOW").strip().upper()
    if band_upper == "HIGH":
        closing = (
            "URGENT: Given pending GSTR-2B gaps, please file your GSTR-1 by tomorrow 5:00 PM IST "
            "and share the ARN confirmation to avoid ITC holdback."
        )
    elif band_upper == "MEDIUM":
        closing = (
            "Please upload and file these invoices in GSTR-1 within 48 hours so we can close our "
            "monthly ITC reconciliation."
        )
    else:
        closing = (
            "Kindly confirm your GSTR-1 filing status at your earliest convenience so we can "
            "complete this month's close."
        )

    return (
        f"Hello {supplier_name} Accounts Team,\n"
        f"During BharatCraft Components Pvt Ltd's GSTR-2B reconciliation, the following invoice(s) "
        f"are missing in GSTR-2B: {bills_text} "
        f"(Total value: {_format_inr_paise(total_paise)}).\n"
        f"{closing}"
    )
