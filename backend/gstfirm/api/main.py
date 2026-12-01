"""FastAPI application exposing monthly close, CA review, rollback, and eval endpoints."""

from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Body, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from backend.gstfirm.contracts import (
    CAReviewRequest,
    CloseCreateRequest,
    CloseDetailResponse,
    CloseListItem,
    EvalReport,
    GSTR2BEntryInput,
    PolicyConfig,
    PurchaseInvoiceInput,
)
from backend.gstfirm.db.database import (
    InvalidOperationError,
    RecordNotFoundError,
    apply_ca_review,
    get_close_detail,
    init_db,
    list_closes,
    revert_audit_log,
    save_close,
)
from backend.gstfirm.pipeline import run_monthly_close

REPO_ROOT = Path(__file__).resolve().parents[3]
DATA_DIR = REPO_ROOT / "backend" / "data"


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="AI Accounting & GST Monthly Close Firm API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict[str, object]:
    mock_llm = os.getenv("MOCK_LLM", "true").strip().lower() in {"1", "true", "yes"}
    return {"ok": True, "version": "0.1.0", "mock_llm": mock_llm}


@app.post("/api/closes/sample", response_model=CloseDetailResponse)
def create_sample_close(
    policy: PolicyConfig | None = Body(default=None),
) -> CloseDetailResponse:
    reg_path = DATA_DIR / "sample_purchase_register.json"
    gstr2b_path = DATA_DIR / "sample_gstr2b.json"
    if not reg_path.exists() or not gstr2b_path.exists():
        raise HTTPException(
            status_code=500,
            detail="Sample dataset files are missing. Run generate_dataset.py first.",
        )

    effective_policy = policy or PolicyConfig()
    invoices = [
        PurchaseInvoiceInput.model_validate(item)
        for item in json.loads(reg_path.read_text(encoding="utf-8"))
    ]
    gstr2b_entries = [
        GSTR2BEntryInput.model_validate(item)
        for item in json.loads(gstr2b_path.read_text(encoding="utf-8"))
    ]
    detail = run_monthly_close(effective_policy, invoices, gstr2b_entries)
    return save_close(detail)


@app.post("/api/closes", response_model=CloseDetailResponse)
def create_close(req: CloseCreateRequest) -> CloseDetailResponse:
    detail = run_monthly_close(req.policy, req.purchase_register, req.gstr2b)
    return save_close(detail)


@app.get("/api/closes", response_model=list[CloseListItem])
def get_closes() -> list[CloseListItem]:
    return list_closes()


@app.get("/api/closes/{close_id}", response_model=CloseDetailResponse)
def get_close(close_id: str) -> CloseDetailResponse:
    detail = get_close_detail(close_id)
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Close '{close_id}' not found")
    return detail


@app.post("/api/closes/{close_id}/review/{invoice_id}", response_model=CloseDetailResponse)
def review_invoice(
    close_id: str,
    invoice_id: str,
    req: CAReviewRequest,
) -> CloseDetailResponse:
    try:
        return apply_ca_review(close_id, invoice_id, req)
    except RecordNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except InvalidOperationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/closes/{close_id}/revert/{log_id}", response_model=CloseDetailResponse)
def revert_log(close_id: str, log_id: str) -> CloseDetailResponse:
    try:
        return revert_audit_log(close_id, log_id)
    except RecordNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except InvalidOperationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/evals/latest", response_model=EvalReport)
def get_latest_eval() -> EvalReport:
    report_path = DATA_DIR / "evals" / "latest_report.json"
    if not report_path.exists():
        raise HTTPException(status_code=404, detail="No eval report found yet")
    return EvalReport.model_validate_json(report_path.read_text(encoding="utf-8"))
