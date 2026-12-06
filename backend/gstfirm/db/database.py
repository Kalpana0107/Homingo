"""Thread-safe SQLite WAL persistence with append-only audit logging and 1-click rollback."""

from __future__ import annotations

import json
import os
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator
from uuid import uuid4

from backend.gstfirm.contracts import (
    AuditLogEntry,
    CAReviewRequest,
    CloseDetailResponse,
    CloseListItem,
    CloseStatus,
    GSTR3BSummary,
    IMSAction,
    InvoiceCloseRecord,
    PolicyConfig,
    RiskSimulation,
    UsageMetrics,
)
from backend.gstfirm.rules.summary import build_gstr3b_summary

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_DB_PATH = REPO_ROOT / "backend" / "data" / "gst_firm.db"
DB_LOCK = threading.Lock()


class RecordNotFoundError(Exception):
    """Raised when a requested close, invoice, or audit log does not exist."""


class InvalidOperationError(Exception):
    """Raised when a CA review or revert operation violates domain rules."""


def _get_db_path() -> Path:
    env_path = os.getenv("DB_PATH")
    path = Path(env_path) if env_path else DEFAULT_DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


@contextmanager
def _connect() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(_get_db_path(), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA busy_timeout = 5000;")
        conn.execute("PRAGMA foreign_keys = ON;")
        yield conn
    finally:
        conn.close()


def _ensure_schema(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS monthly_closes (
            close_id TEXT PRIMARY KEY,
            status TEXT NOT NULL,
            filing_period TEXT NOT NULL,
            client_name TEXT NOT NULL,
            policy_json TEXT NOT NULL,
            summary_json TEXT NOT NULL,
            created_at_utc TEXT NOT NULL,
            updated_at_utc TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS invoices (
            close_id TEXT NOT NULL,
            invoice_id TEXT NOT NULL,
            record_json TEXT NOT NULL,
            position INTEGER NOT NULL,
            PRIMARY KEY (close_id, invoice_id),
            FOREIGN KEY (close_id) REFERENCES monthly_closes(close_id)
        );

        CREATE TABLE IF NOT EXISTS audit_logs (
            seq INTEGER PRIMARY KEY AUTOINCREMENT,
            log_id TEXT NOT NULL,
            close_id TEXT NOT NULL,
            invoice_id TEXT NOT NULL,
            actor TEXT NOT NULL,
            action TEXT NOT NULL,
            previous_snapshot_json TEXT,
            new_snapshot_json TEXT NOT NULL,
            reason TEXT NOT NULL,
            created_at_utc TEXT NOT NULL,
            UNIQUE (close_id, log_id),
            FOREIGN KEY (close_id) REFERENCES monthly_closes(close_id)
        );
        """
    )


def init_db() -> None:
    """Initialize SQLite tables and WAL pragmas."""
    with DB_LOCK:
        with _connect() as conn:
            _ensure_schema(conn)
            conn.commit()


def _next_log_id(conn: sqlite3.Connection, close_id: str) -> str:
    row = conn.execute(
        "SELECT COUNT(*) AS cnt FROM audit_logs WHERE close_id = ?",
        (close_id,),
    ).fetchone()
    idx = int(row["cnt"]) + 1 if row else 1
    candidate = f"log_{idx:03d}"
    while conn.execute(
        "SELECT 1 FROM audit_logs WHERE close_id = ? AND log_id = ?",
        (close_id, candidate),
    ).fetchone():
        idx += 1
        candidate = f"log_{idx:03d}"
    return candidate


def _load_close_detail_in_conn(
    conn: sqlite3.Connection,
    close_id: str,
) -> CloseDetailResponse | None:
    close_row = conn.execute(
        "SELECT * FROM monthly_closes WHERE close_id = ?",
        (close_id,),
    ).fetchone()
    if close_row is None:
        return None

    inv_rows = conn.execute(
        "SELECT record_json FROM invoices WHERE close_id = ? ORDER BY position ASC",
        (close_id,),
    ).fetchall()
    log_rows = conn.execute(
        """
        SELECT log_id, close_id, invoice_id, actor, action,
               previous_snapshot_json, new_snapshot_json, reason, created_at_utc
        FROM audit_logs
        WHERE close_id = ?
        ORDER BY seq ASC
        """,
        (close_id,),
    ).fetchall()

    return CloseDetailResponse(
        close_id=close_row["close_id"],
        status=close_row["status"],
        policy=PolicyConfig.model_validate_json(close_row["policy_json"]),
        created_at_utc=close_row["created_at_utc"],
        updated_at_utc=close_row["updated_at_utc"],
        summary=GSTR3BSummary.model_validate_json(close_row["summary_json"]),
        invoices=[InvoiceCloseRecord.model_validate_json(r["record_json"]) for r in inv_rows],
        audit_logs=[
            AuditLogEntry(
                log_id=r["log_id"],
                close_id=r["close_id"],
                invoice_id=r["invoice_id"],
                actor=r["actor"],
                action=r["action"],
                previous_snapshot_json=r["previous_snapshot_json"],
                new_snapshot_json=r["new_snapshot_json"],
                reason=r["reason"],
                created_at_utc=r["created_at_utc"],
            )
            for r in log_rows
        ],
    )


def _recompute_summary_and_status(
    existing_summary: GSTR3BSummary,
    records: list[InvoiceCloseRecord],
) -> tuple[GSTR3BSummary, CloseStatus]:
    usage = UsageMetrics(
        llm_tokens_used=existing_summary.llm_tokens_used,
        llm_cost_paise=existing_summary.llm_cost_paise,
        processing_time_ms=existing_summary.processing_time_ms,
        mock_llm=existing_summary.mock_llm,
        execution_mode=existing_summary.execution_mode,
        agent1_model=existing_summary.agent1_model,
        agent2_model=existing_summary.agent2_model,
        llm_calls_count=existing_summary.llm_calls_count,
        input_tokens=existing_summary.input_tokens,
        output_tokens=existing_summary.output_tokens,
        estimated_cost_inr=existing_summary.estimated_cost_inr,
        latency_ms=existing_summary.latency_ms or existing_summary.processing_time_ms,
    )
    updated_summary = build_gstr3b_summary(records, usage)
    new_status: CloseStatus = (
        "CLOSED" if updated_summary.pending_ca_review_count == 0 else "AWAITING_CA_REVIEW"
    )
    return updated_summary, new_status


def _delete_close_in_conn(conn: sqlite3.Connection, close_id: str) -> int:
    conn.execute("DELETE FROM audit_logs WHERE close_id = ?", (close_id,))
    conn.execute("DELETE FROM invoices WHERE close_id = ?", (close_id,))
    cur = conn.execute("DELETE FROM monthly_closes WHERE close_id = ?", (close_id,))
    return int(cur.rowcount or 0)


def reset_demo_closes(
    fixed_close_id: str = "cls_202611_demo",
    delete_all_period_demos: bool = False,
) -> int:
    """Clear canonical demo close (or legacy duplicate 2026-11 sample closes) from SQLite."""
    with DB_LOCK:
        with _connect() as conn:
            _ensure_schema(conn)
            deleted = 0
            if delete_all_period_demos:
                rows = conn.execute(
                    "SELECT close_id FROM monthly_closes WHERE close_id = ? OR client_name = ?",
                    (fixed_close_id, "BharatCraft Components Pvt Ltd"),
                ).fetchall()
                for row in rows:
                    deleted += _delete_close_in_conn(conn, str(row["close_id"]))
            else:
                deleted += _delete_close_in_conn(conn, fixed_close_id)
            conn.commit()
            return deleted


def save_close(
    detail: CloseDetailResponse,
    replace_existing: bool = False,
) -> CloseDetailResponse:
    """Persist a monthly close, its invoice records, and initial audit logs (idempotent when replace_existing=True)."""
    with DB_LOCK:
        with _connect() as conn:
            _ensure_schema(conn)
            target_close_id = detail.close_id
            exists = conn.execute(
                "SELECT 1 FROM monthly_closes WHERE close_id = ?",
                (target_close_id,),
            ).fetchone()
            if exists is not None:
                if replace_existing:
                    _delete_close_in_conn(conn, target_close_id)
                else:
                    period_compact = detail.policy.filing_period.replace("-", "")
                    target_close_id = f"cls_{period_compact}_{uuid4().hex[:6]}"

            normalized = detail.model_copy(
                update={
                    "close_id": target_close_id,
                    "audit_logs": [
                        log.model_copy(update={"close_id": target_close_id})
                        for log in detail.audit_logs
                    ],
                }
            )

            conn.execute(
                """
                INSERT INTO monthly_closes (
                    close_id, status, filing_period, client_name,
                    policy_json, summary_json, created_at_utc, updated_at_utc
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    normalized.close_id,
                    normalized.status,
                    normalized.policy.filing_period,
                    normalized.policy.client_name,
                    normalized.policy.model_dump_json(),
                    normalized.summary.model_dump_json(),
                    normalized.created_at_utc,
                    normalized.updated_at_utc,
                ),
            )

            for pos, rec in enumerate(normalized.invoices):
                conn.execute(
                    """
                    INSERT INTO invoices (close_id, invoice_id, record_json, position)
                    VALUES (?, ?, ?, ?)
                    """,
                    (normalized.close_id, rec.input.invoice_id, rec.model_dump_json(), pos),
                )

            for log in normalized.audit_logs:
                conn.execute(
                    """
                    INSERT INTO audit_logs (
                        log_id, close_id, invoice_id, actor, action,
                        previous_snapshot_json, new_snapshot_json, reason, created_at_utc
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        log.log_id,
                        normalized.close_id,
                        log.invoice_id,
                        log.actor,
                        log.action,
                        log.previous_snapshot_json,
                        log.new_snapshot_json,
                        log.reason,
                        log.created_at_utc,
                    ),
                )

            conn.commit()
            stored = _load_close_detail_in_conn(conn, normalized.close_id)
            assert stored is not None
            return stored


def list_closes() -> list[CloseListItem]:
    """Return all saved monthly closes sorted newest first."""
    with _connect() as conn:
        _ensure_schema(conn)
        rows = conn.execute(
            """
            SELECT close_id, status, filing_period, client_name,
                   summary_json, created_at_utc, updated_at_utc
            FROM monthly_closes
            ORDER BY created_at_utc DESC, rowid DESC
            """
        ).fetchall()

        items: list[CloseListItem] = []
        for row in rows:
            summary = GSTR3BSummary.model_validate_json(row["summary_json"])
            items.append(
                CloseListItem(
                    close_id=row["close_id"],
                    status=row["status"],
                    filing_period=row["filing_period"],
                    client_name=row["client_name"],
                    total_invoices=summary.total_invoices,
                    pending_ca_review_count=summary.pending_ca_review_count,
                    created_at_utc=row["created_at_utc"],
                    updated_at_utc=row["updated_at_utc"],
                )
            )
        return items


def get_close_detail(close_id: str) -> CloseDetailResponse | None:
    """Return full detail for a single close, or None if not found."""
    with _connect() as conn:
        _ensure_schema(conn)
        return _load_close_detail_in_conn(conn, close_id)


def apply_ca_review(
    close_id: str,
    invoice_id: str,
    req: CAReviewRequest,
) -> CloseDetailResponse:
    """Apply a CA review decision, recompute GSTR-3B summary, and append a HUMAN_CA audit log."""
    if req.decision == "CA_OVERRIDDEN" and req.override_ims_action is None:
        raise InvalidOperationError("override_ims_action is required when decision is CA_OVERRIDDEN.")

    with DB_LOCK:
        with _connect() as conn:
            _ensure_schema(conn)
            detail = _load_close_detail_in_conn(conn, close_id)
            if detail is None:
                raise RecordNotFoundError(f"Close '{close_id}' not found.")

            target_idx: int | None = None
            for idx, rec in enumerate(detail.invoices):
                if rec.input.invoice_id == invoice_id:
                    target_idx = idx
                    break
            if target_idx is None:
                raise RecordNotFoundError(f"Invoice '{invoice_id}' not found in close '{close_id}'.")

            current_record = detail.invoices[target_idx]
            previous_snapshot_json = current_record.model_dump_json()

            if req.decision == "CA_APPROVED":
                new_ims_action: IMSAction = "ACCEPT"
            elif req.decision == "CA_REJECTED":
                new_ims_action = "REJECT"
            else:
                assert req.override_ims_action is not None
                new_ims_action = req.override_ims_action

            updated_record = current_record.model_copy(
                update={
                    "final_status": req.decision,
                    "final_ims_action": new_ims_action,
                    "needs_ca_review": False,
                    "ca_note": req.ca_note,
                }
            )
            updated_records = list(detail.invoices)
            updated_records[target_idx] = updated_record

            updated_summary, new_status = _recompute_summary_and_status(
                detail.summary, updated_records
            )
            now_utc = _utc_now_iso()
            log_id = _next_log_id(conn, close_id)

            conn.execute(
                "UPDATE invoices SET record_json = ? WHERE close_id = ? AND invoice_id = ?",
                (updated_record.model_dump_json(), close_id, invoice_id),
            )
            conn.execute(
                """
                UPDATE monthly_closes
                SET status = ?, summary_json = ?, updated_at_utc = ?
                WHERE close_id = ?
                """,
                (new_status, updated_summary.model_dump_json(), now_utc, close_id),
            )
            conn.execute(
                """
                INSERT INTO audit_logs (
                    log_id, close_id, invoice_id, actor, action,
                    previous_snapshot_json, new_snapshot_json, reason, created_at_utc
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    log_id,
                    close_id,
                    invoice_id,
                    "HUMAN_CA",
                    req.decision,
                    previous_snapshot_json,
                    updated_record.model_dump_json(),
                    req.ca_note,
                    now_utc,
                ),
            )

            conn.commit()
            updated = _load_close_detail_in_conn(conn, close_id)
            assert updated is not None
            return updated


def revert_audit_log(close_id: str, log_id: str) -> CloseDetailResponse:
    """Restore an invoice's previous snapshot and append a REVERTED audit event (append-only)."""
    with DB_LOCK:
        with _connect() as conn:
            _ensure_schema(conn)
            detail = _load_close_detail_in_conn(conn, close_id)
            if detail is None:
                raise RecordNotFoundError(f"Close '{close_id}' not found.")

            log_row = conn.execute(
                """
                SELECT invoice_id, action, previous_snapshot_json, new_snapshot_json
                FROM audit_logs
                WHERE close_id = ? AND log_id = ?
                """,
                (close_id, log_id),
            ).fetchone()
            if log_row is None:
                raise RecordNotFoundError(f"Audit log '{log_id}' not found in close '{close_id}'.")

            prev_json = log_row["previous_snapshot_json"]
            if prev_json is None:
                raise InvalidOperationError(
                    f"Cannot revert initial audit log '{log_id}' because previous_snapshot_json is null."
                )

            now_utc = _utc_now_iso()
            revert_log_id = _next_log_id(conn, close_id)
            log_action = log_row["action"]

            if log_action == "BILL_PHOTO_ADDED" or prev_json.lstrip().startswith("["):
                restored_records = [
                    InvoiceCloseRecord.model_validate(item)
                    for item in json.loads(prev_json)
                ]
                current_snapshot_json = json.dumps(
                    [rec.model_dump(mode="json") for rec in detail.invoices]
                )
                updated_summary, new_status = _recompute_summary_and_status(
                    detail.summary, restored_records
                )
                conn.execute("DELETE FROM invoices WHERE close_id = ?", (close_id,))
                for pos, rec in enumerate(restored_records):
                    conn.execute(
                        """
                        INSERT INTO invoices (close_id, invoice_id, record_json, position)
                        VALUES (?, ?, ?, ?)
                        """,
                        (close_id, rec.input.invoice_id, rec.model_dump_json(), pos),
                    )
                conn.execute(
                    """
                    UPDATE monthly_closes
                    SET status = ?, summary_json = ?, updated_at_utc = ?
                    WHERE close_id = ?
                    """,
                    (new_status, updated_summary.model_dump_json(), now_utc, close_id),
                )
                conn.execute(
                    """
                    INSERT INTO audit_logs (
                        log_id, close_id, invoice_id, actor, action,
                        previous_snapshot_json, new_snapshot_json, reason, created_at_utc
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        revert_log_id,
                        close_id,
                        log_row["invoice_id"],
                        "HUMAN_CA",
                        "REVERTED",
                        current_snapshot_json,
                        prev_json,
                        f"Reverted audit log {log_id}",
                        now_utc,
                    ),
                )
            elif log_action == "RISK_SIMULATED":
                conn.execute(
                    "UPDATE monthly_closes SET updated_at_utc = ? WHERE close_id = ?",
                    (now_utc, close_id),
                )
                conn.execute(
                    """
                    INSERT INTO audit_logs (
                        log_id, close_id, invoice_id, actor, action,
                        previous_snapshot_json, new_snapshot_json, reason, created_at_utc
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        revert_log_id,
                        close_id,
                        log_row["invoice_id"],
                        "HUMAN_CA",
                        "REVERTED",
                        log_row["new_snapshot_json"],
                        prev_json,
                        f"Reverted audit log {log_id}",
                        now_utc,
                    ),
                )
            else:
                invoice_id = log_row["invoice_id"]
                target_idx: int | None = None
                for idx, rec in enumerate(detail.invoices):
                    if rec.input.invoice_id == invoice_id:
                        target_idx = idx
                        break
                if target_idx is None:
                    raise RecordNotFoundError(
                        f"Invoice '{invoice_id}' not found in close '{close_id}'."
                    )

                current_snapshot_json = detail.invoices[target_idx].model_dump_json()
                restored_record = InvoiceCloseRecord.model_validate_json(prev_json)

                updated_records = list(detail.invoices)
                updated_records[target_idx] = restored_record
                updated_summary, new_status = _recompute_summary_and_status(
                    detail.summary, updated_records
                )

                conn.execute(
                    "UPDATE invoices SET record_json = ? WHERE close_id = ? AND invoice_id = ?",
                    (restored_record.model_dump_json(), close_id, invoice_id),
                )
                conn.execute(
                    """
                    UPDATE monthly_closes
                    SET status = ?, summary_json = ?, updated_at_utc = ?
                    WHERE close_id = ?
                    """,
                    (new_status, updated_summary.model_dump_json(), now_utc, close_id),
                )
                conn.execute(
                    """
                    INSERT INTO audit_logs (
                        log_id, close_id, invoice_id, actor, action,
                        previous_snapshot_json, new_snapshot_json, reason, created_at_utc
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        revert_log_id,
                        close_id,
                        invoice_id,
                        "HUMAN_CA",
                        "REVERTED",
                        current_snapshot_json,
                        restored_record.model_dump_json(),
                        f"Reverted audit log {log_id}",
                        now_utc,
                    ),
                )

            conn.commit()
            updated = _load_close_detail_in_conn(conn, close_id)
            assert updated is not None
            return updated


def add_bill_photo_invoice(
    close_id: str,
    new_record: InvoiceCloseRecord,
    reason: str,
) -> CloseDetailResponse:
    """Append an extracted bill-photo invoice and record a revertable audit log."""
    with DB_LOCK:
        with _connect() as conn:
            _ensure_schema(conn)
            detail = _load_close_detail_in_conn(conn, close_id)
            if detail is None:
                raise RecordNotFoundError(f"Close '{close_id}' not found.")

            previous_snapshot_json = json.dumps(
                [rec.model_dump(mode="json") for rec in detail.invoices]
            )
            max_row = conn.execute(
                "SELECT COALESCE(MAX(position), -1) AS max_pos FROM invoices WHERE close_id = ?",
                (close_id,),
            ).fetchone()
            next_pos = int(max_row["max_pos"]) + 1 if max_row else len(detail.invoices)

            updated_records = [*detail.invoices, new_record]
            updated_summary, new_status = _recompute_summary_and_status(
                detail.summary, updated_records
            )
            now_utc = _utc_now_iso()
            log_id = _next_log_id(conn, close_id)

            conn.execute(
                """
                INSERT INTO invoices (close_id, invoice_id, record_json, position)
                VALUES (?, ?, ?, ?)
                """,
                (close_id, new_record.input.invoice_id, new_record.model_dump_json(), next_pos),
            )
            conn.execute(
                """
                UPDATE monthly_closes
                SET status = ?, summary_json = ?, updated_at_utc = ?
                WHERE close_id = ?
                """,
                (new_status, updated_summary.model_dump_json(), now_utc, close_id),
            )
            conn.execute(
                """
                INSERT INTO audit_logs (
                    log_id, close_id, invoice_id, actor, action,
                    previous_snapshot_json, new_snapshot_json, reason, created_at_utc
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    log_id,
                    close_id,
                    new_record.input.invoice_id,
                    "BILL_PHOTO_UPLOAD",
                    "BILL_PHOTO_ADDED",
                    previous_snapshot_json,
                    new_record.model_dump_json(),
                    reason,
                    now_utc,
                ),
            )

            conn.commit()
            updated = _load_close_detail_in_conn(conn, close_id)
            assert updated is not None
            return updated


def log_risk_simulation(
    close_id: str,
    simulation: RiskSimulation,
) -> CloseDetailResponse:
    """Append an immutable RISK_SIMULATED audit log row for a close."""
    with DB_LOCK:
        with _connect() as conn:
            _ensure_schema(conn)
            detail = _load_close_detail_in_conn(conn, close_id)
            if detail is None:
                raise RecordNotFoundError(f"Close '{close_id}' not found.")

            now_utc = _utc_now_iso()
            log_id = _next_log_id(conn, close_id)
            conn.execute(
                "UPDATE monthly_closes SET updated_at_utc = ? WHERE close_id = ?",
                (now_utc, close_id),
            )
            conn.execute(
                """
                INSERT INTO audit_logs (
                    log_id, close_id, invoice_id, actor, action,
                    previous_snapshot_json, new_snapshot_json, reason, created_at_utc
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    log_id,
                    close_id,
                    "CLOSE_WIDE",
                    "HUMAN_CA",
                    "RISK_SIMULATED",
                    detail.summary.model_dump_json(),
                    simulation.model_dump_json(),
                    (
                        f"Risk simulation ({simulation.claim_mode}): "
                        f"verdict={simulation.verdict}, "
                        f"net_benefit_paise={simulation.net_benefit_paise}"
                    ),
                    now_utc,
                ),
            )

            conn.commit()
            updated = _load_close_detail_in_conn(conn, close_id)
            assert updated is not None
            return updated
