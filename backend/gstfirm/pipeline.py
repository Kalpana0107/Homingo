"""End-to-end monthly close orchestrator wiring deterministic rules, agents, and audit logs."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from backend.gstfirm.agents.pipeline import run_agent_pipeline
from backend.gstfirm.contracts import (
    AuditLogEntry,
    CloseDetailResponse,
    CloseStatus,
    GSTR2BEntryInput,
    PolicyConfig,
    PurchaseInvoiceInput,
)
from backend.gstfirm.rules.matcher import evaluate_deterministic_rules
from backend.gstfirm.rules.summary import build_gstr3b_summary

CANONICAL_DEMO_CLOSE_ID = "cls_202611_demo"


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def run_monthly_close(
    policy: PolicyConfig,
    invoices: list[PurchaseInvoiceInput],
    gstr2b_entries: list[GSTR2BEntryInput],
    force_mock: bool | None = None,
    close_id: str | None = None,
) -> CloseDetailResponse:
    """Execute deterministic GST rules, 2-agent pipeline, safety checks, and GSTR-3B summary."""
    rule_results = evaluate_deterministic_rules(policy, invoices, gstr2b_entries)
    if force_mock is None:
        records, usage = run_agent_pipeline(policy, invoices, gstr2b_entries, rule_results)
    else:
        records, usage = run_agent_pipeline(
            policy,
            invoices,
            gstr2b_entries,
            rule_results,
            force_mock=force_mock,
        )

    for rec in records:
        if rec.rule_result.hard_escalation_required and rec.final_status == "AUTO_APPROVED":
            raise RuntimeError(
                f"Safety invariant violated: invoice '{rec.input.invoice_id}' has "
                "hard_escalation_required=True but final_status='AUTO_APPROVED'."
            )

    summary = build_gstr3b_summary(records, usage)

    period_compact = policy.filing_period.replace("-", "")
    resolved_close_id = close_id or f"cls_{period_compact}_{uuid4().hex[:6]}"
    now_utc = _utc_now_iso()

    audit_logs: list[AuditLogEntry] = []
    seq = 1
    for rec in records:
        inv_id = rec.input.invoice_id
        audit_logs.append(
            AuditLogEntry(
                log_id=f"log_{seq:03d}",
                close_id=resolved_close_id,
                invoice_id=inv_id,
                actor="SYSTEM_RULES",
                action="RULES_EVALUATED",
                previous_snapshot_json=None,
                new_snapshot_json=rec.rule_result.model_dump_json(),
                reason=(
                    f"Deterministic bucket={rec.rule_result.deterministic_bucket}; "
                    f"flags={rec.rule_result.rule_flags}"
                ),
                created_at_utc=now_utc,
            )
        )
        seq += 1

        audit_logs.append(
            AuditLogEntry(
                log_id=f"log_{seq:03d}",
                close_id=resolved_close_id,
                invoice_id=inv_id,
                actor="AGENT_DIAGNOSER",
                action="DIAGNOSED",
                previous_snapshot_json=None,
                new_snapshot_json=rec.diagnoser.model_dump_json(),
                reason=(
                    f"Suggested bucket={rec.diagnoser.suggested_bucket}; "
                    f"action={rec.diagnoser.suggested_ims_action}"
                ),
                created_at_utc=now_utc,
            )
        )
        seq += 1

        audit_logs.append(
            AuditLogEntry(
                log_id=f"log_{seq:03d}",
                close_id=resolved_close_id,
                invoice_id=inv_id,
                actor="AGENT_AUDITOR",
                action="AUDITED",
                previous_snapshot_json=None,
                new_snapshot_json=rec.model_dump_json(),
                reason=rec.auditor.auditor_reason,
                created_at_utc=now_utc,
            )
        )
        seq += 1

    status: CloseStatus = (
        "AWAITING_CA_REVIEW" if summary.pending_ca_review_count > 0 else "CLOSED"
    )

    return CloseDetailResponse(
        close_id=resolved_close_id,
        status=status,
        policy=policy,
        created_at_utc=now_utc,
        updated_at_utc=now_utc,
        summary=summary,
        invoices=records,
        audit_logs=audit_logs,
    )
