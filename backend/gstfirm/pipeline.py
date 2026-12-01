"""Monthly close orchestrator (U1 stub returning the canonical example fixture)."""

from __future__ import annotations

from pathlib import Path

from backend.gstfirm.contracts import (
    CloseDetailResponse,
    GSTR2BEntryInput,
    PolicyConfig,
    PurchaseInvoiceInput,
)

_EXAMPLE_DETAIL_PATH = (
    Path(__file__).resolve().parents[2]
    / "contracts"
    / "api-examples"
    / "close_detail.json"
)


def run_monthly_close(
    policy: PolicyConfig,
    invoices: list[PurchaseInvoiceInput],
    gstr2b_entries: list[GSTR2BEntryInput],
) -> CloseDetailResponse:
    """Stub monthly close orchestrator for U1-U3 before full pipeline wiring in U8."""
    raw_json = _EXAMPLE_DETAIL_PATH.read_text(encoding="utf-8")
    return CloseDetailResponse.model_validate_json(raw_json)

