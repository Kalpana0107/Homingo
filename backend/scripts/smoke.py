"""Offline end-to-end smoke check (close -> CA review -> append-only revert)."""

from __future__ import annotations

import json
import os
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

os.environ.setdefault("MOCK_LLM", "true")

from backend.gstfirm.contracts import (
    CAReviewRequest,
    CloseDetailResponse,
    GSTR2BEntryInput,
    PolicyConfig,
    PurchaseInvoiceInput,
)
from backend.gstfirm.db.database import (
    apply_ca_review,
    get_close_detail,
    init_db,
    revert_audit_log,
    save_close,
)
from backend.gstfirm.pipeline import run_monthly_close


def _run_once(db_path: Path) -> None:
    os.environ["DB_PATH"] = str(db_path)
    init_db()

    data_dir = REPO_ROOT / "backend" / "data"
    invoices = [
        PurchaseInvoiceInput.model_validate(item)
        for item in json.loads((data_dir / "sample_purchase_register.json").read_text(encoding="utf-8"))
    ]
    gstr2b = [
        GSTR2BEntryInput.model_validate(item)
        for item in json.loads((data_dir / "sample_gstr2b.json").read_text(encoding="utf-8"))
    ]

    detail = run_monthly_close(PolicyConfig(), invoices, gstr2b)
    assert isinstance(detail, CloseDetailResponse)
    assert detail.summary.total_invoices == 20
    assert detail.summary.auto_approved_count == 10
    assert detail.summary.pending_ca_review_count == 10

    saved = save_close(detail)
    loaded = get_close_detail(saved.close_id)
    assert loaded is not None and loaded.close_id == saved.close_id

    reviewed = apply_ca_review(
        saved.close_id,
        "INV-16",
        CAReviewRequest(
            decision="CA_OVERRIDDEN",
            override_ims_action="KEEP_PENDING",
            ca_note="Smoke test Sec 17(5) blocked ITC verification.",
        ),
    )
    assert reviewed.summary.pending_ca_review_count == 9
    ca_log = reviewed.audit_logs[-1]
    assert ca_log.actor == "HUMAN_CA"

    reverted = revert_audit_log(saved.close_id, ca_log.log_id)
    assert reverted.summary.pending_ca_review_count == 10
    assert reverted.audit_logs[-1].action == "REVERTED"


def main() -> int:
    with tempfile.TemporaryDirectory() as tmp_dir:
        db_file = Path(tmp_dir) / "smoke_gst_firm.db"
        _run_once(db_file)
        _run_once(db_file)
    print("SMOKE OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
