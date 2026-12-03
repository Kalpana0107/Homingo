"""Deterministic 6-month supplier filing risk scorer (pure Python, zero LLM)."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from backend.gstfirm.contracts import (
    CloseDetailResponse,
    InvoiceCloseRecord,
    RiskBand,
    SupplierRisk,
)

VENDOR_RISK_WEIGHTS: dict[str, float | int] = {
    "late_filing_per_month": 8,
    "late_filing_max": 40,
    "mismatch_rate_multiplier": 0.3,
    "mismatch_rate_max": 30,
    "missing_bill_per_item": 5,
    "missing_bill_max": 20,
    "gstin_issue_penalty": 10,
    "low_max": 30,
    "medium_max": 60,
}


def compute_vendor_risk_score(
    late_filing_months: int,
    mismatch_rate_pct: float,
    missing_bills: int,
    gstin_issue: bool,
) -> tuple[int, RiskBand]:
    """Compute bounded 0..100 risk score and band from 6-month supplier metrics."""
    late_pts = min(
        max(0, int(late_filing_months)) * int(VENDOR_RISK_WEIGHTS["late_filing_per_month"]),
        int(VENDOR_RISK_WEIGHTS["late_filing_max"]),
    )
    mismatch_pts = min(
        round(max(0.0, float(mismatch_rate_pct)) * float(VENDOR_RISK_WEIGHTS["mismatch_rate_multiplier"])),
        int(VENDOR_RISK_WEIGHTS["mismatch_rate_max"]),
    )
    missing_pts = min(
        max(0, int(missing_bills)) * int(VENDOR_RISK_WEIGHTS["missing_bill_per_item"]),
        int(VENDOR_RISK_WEIGHTS["missing_bill_max"]),
    )
    gstin_pts = int(VENDOR_RISK_WEIGHTS["gstin_issue_penalty"]) if gstin_issue else 0

    score = max(0, min(100, late_pts + mismatch_pts + missing_pts + gstin_pts))
    if score <= int(VENDOR_RISK_WEIGHTS["low_max"]):
        band: RiskBand = "LOW"
    elif score <= int(VENDOR_RISK_WEIGHTS["medium_max"]):
        band = "MEDIUM"
    else:
        band = "HIGH"
    return score, band


def _build_factors(
    late_filing_months: int,
    mismatch_rate_pct: float,
    missing_bills: int,
    gstin_issue: bool,
    missing_bill_count: int,
) -> list[str]:
    factors: list[str] = []
    if late_filing_months > 0:
        factors.append(f"{late_filing_months} late GSTR-1 filing month(s) in last 6 months")
    if mismatch_rate_pct > 0:
        factors.append(f"{mismatch_rate_pct:.1f}% historical GSTR-2B mismatch rate")
    if missing_bills > 0:
        factors.append(f"{missing_bills} historical missing bill(s) over 6 months")
    if gstin_issue:
        factors.append("GSTIN checksum/format or tax-split compliance issue")
    if missing_bill_count > 0:
        factors.append(f"{missing_bill_count} missing GSTR-2B bill(s) in current close")
    if not factors:
        factors.append("Consistent on-time GSTR-1 filing over last 6 months")
    return factors


def score_suppliers(
    close_detail: CloseDetailResponse,
    history_rows: list[dict[str, Any]],
) -> list[SupplierRisk]:
    """Score every supplier present in the close using 6-month filing history."""
    by_gstin: dict[str, dict[str, Any]] = {}
    by_name: dict[str, dict[str, Any]] = {}
    for row in history_rows:
        g = str(row.get("gstin", "")).strip().upper()
        n = str(row.get("name", "")).strip().lower()
        if g:
            by_gstin[g] = row
        if n:
            by_name[n] = row

    grouped: dict[str, list[InvoiceCloseRecord]] = defaultdict(list)
    for rec in close_detail.invoices:
        grouped[rec.input.supplier_gstin.strip().upper()].append(rec)

    results: list[SupplierRisk] = []
    for gstin_key, recs in grouped.items():
        first = recs[0].input
        hist = by_gstin.get(gstin_key) or by_name.get(first.supplier_name.strip().lower())

        missing_recs = [r for r in recs if r.final_bucket == "MISSING_IN_2B"]
        missing_bill_count = len(missing_recs)
        missing_bill_value_paise = sum(r.input.total_paise for r in missing_recs)

        if hist is not None:
            late_filing_months = int(hist.get("late_filing_months", 0))
            mismatch_rate_pct = float(hist.get("mismatch_rate_pct", 0.0))
            missing_bills = int(hist.get("missing_bills", 0))
            gstin_issue = bool(hist.get("gstin_issue", False))
            phone = str(hist.get("phone", "+919000000099"))
            name = str(hist.get("name") or first.supplier_name)
        else:
            has_gstin_flag = any(
                flag in {"INVALID_GSTIN_FORMAT", "INVALID_GSTIN_CHECKSUM"}
                for r in recs
                for flag in r.rule_result.rule_flags
            )
            late_filing_months = 0
            mismatch_rate_pct = 0.0
            missing_bills = missing_bill_count
            gstin_issue = has_gstin_flag
            phone = "+919000000099"
            name = first.supplier_name

        score, band = compute_vendor_risk_score(
            late_filing_months=late_filing_months,
            mismatch_rate_pct=mismatch_rate_pct,
            missing_bills=missing_bills,
            gstin_issue=gstin_issue,
        )
        factors = _build_factors(
            late_filing_months=late_filing_months,
            mismatch_rate_pct=mismatch_rate_pct,
            missing_bills=missing_bills,
            gstin_issue=gstin_issue,
            missing_bill_count=missing_bill_count,
        )

        results.append(
            SupplierRisk(
                gstin=first.supplier_gstin,
                name=name,
                phone=phone,
                risk_score=score,
                band=band,
                factors=factors,
                missing_bill_count=missing_bill_count,
                missing_bill_value_paise=missing_bill_value_paise,
            )
        )

    results.sort(key=lambda item: (item.risk_score, item.missing_bill_value_paise), reverse=True)
    return results
