"""Deterministic integer-paise GSTR-3B tax risk simulator (pure Python, zero LLM)."""

from __future__ import annotations

from backend.gstfirm.contracts import (
    CloseDetailResponse,
    InvoiceCloseRecord,
    RiskSimulation,
    RiskSimulationRequest,
    SimVerdict,
)

CA_DISCLAIMER = (
    "Estimate only — Chartered Accountant verification required before GSTR-3B filing."
)


def _invoice_tax_paise(record: InvoiceCloseRecord) -> int:
    inp = record.input
    return inp.cgst_paise + inp.sgst_paise + inp.igst_paise


def _is_safe_invoice(record: InvoiceCloseRecord) -> bool:
    unsafe_flags = {
        "BLOCKED_ITC_SEC_17_5",
        "RULE_37_180D_REVERSAL",
        "RCM_SEC_9_3",
        "POS_TAX_SPLIT_ERROR",
    }
    return (
        record.final_bucket == "EXACT_MATCH"
        and not any(f in unsafe_flags for f in record.rule_result.rule_flags)
        and not record.diagnoser.blocked_itc_sec_17_5
    )


def simulate_tax_risk(
    close_detail: CloseDetailResponse,
    req: RiskSimulationRequest,
) -> RiskSimulation:
    """Simulate ITC cash-flow benefit vs interest and DRC-01C/ASMT-10 notice risk."""
    if req.claim_mode == "all":
        selected = list(close_detail.invoices)
    elif req.claim_mode == "safe_only":
        selected = [rec for rec in close_detail.invoices if _is_safe_invoice(rec)]
    else:
        wanted = set(req.invoice_ids or [])
        selected = [
            rec for rec in close_detail.invoices if rec.input.invoice_id in wanted
        ]

    itc_safe_paise = sum(
        _invoice_tax_paise(rec) for rec in selected if _is_safe_invoice(rec)
    )
    itc_risky_paise = sum(
        _invoice_tax_paise(rec) for rec in selected if not _is_safe_invoice(rec)
    )
    itc_total_paise = itc_safe_paise + itc_risky_paise
    tax_saved_now_paise = itc_total_paise

    est_interest_paise = (
        itc_risky_paise * req.interest_rate_pct * req.days_assumed
    ) // (100 * 365)

    abs_exceeded = itc_risky_paise > req.notice_threshold_paise
    pct_exceeded = (
        itc_safe_paise > 0
        and itc_risky_paise * 100 > itc_safe_paise * req.notice_threshold_pct
    )
    notice_trigger = abs_exceeded or pct_exceeded

    if abs_exceeded and pct_exceeded:
        trigger_reason = (
            f"Risky ITC ({itc_risky_paise} paise) exceeds both absolute notice threshold "
            f"({req.notice_threshold_paise} paise) and {req.notice_threshold_pct}% of safe ITC."
        )
    elif abs_exceeded:
        trigger_reason = (
            f"Risky ITC ({itc_risky_paise} paise) exceeds absolute notice threshold "
            f"({req.notice_threshold_paise} paise)."
        )
    elif pct_exceeded:
        trigger_reason = (
            f"Risky ITC exceeds {req.notice_threshold_pct}% of safe ITC "
            f"({itc_safe_paise} paise)."
        )
    elif itc_risky_paise > 0:
        trigger_reason = (
            "Risky ITC is within notice thresholds, though interest exposure applies."
        )
    else:
        trigger_reason = "Zero risky or blocked ITC claimed; no notice trigger."

    legal_risk_paise = (
        itc_risky_paise
        + est_interest_paise
        + (itc_risky_paise if notice_trigger else 0)
    )
    net_benefit_paise = tax_saved_now_paise - legal_risk_paise

    if itc_risky_paise == 0:
        verdict: SimVerdict = "SAFE"
    elif not notice_trigger:
        verdict = "CAUTION"
    else:
        verdict = "DANGER"

    return RiskSimulation(
        claim_mode=req.claim_mode,
        itc_total_paise=itc_total_paise,
        itc_safe_paise=itc_safe_paise,
        itc_risky_paise=itc_risky_paise,
        est_interest_paise=est_interest_paise,
        tax_saved_now_paise=tax_saved_now_paise,
        legal_risk_paise=legal_risk_paise,
        net_benefit_paise=net_benefit_paise,
        notice_trigger=notice_trigger,
        trigger_reason=trigger_reason,
        verdict=verdict,
        disclaimer=CA_DISCLAIMER,
        per_invoice_ids=[rec.input.invoice_id for rec in selected],
    )
