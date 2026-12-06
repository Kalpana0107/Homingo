"""FastAPI application exposing monthly close, CA review, rollback, and eval endpoints."""

from __future__ import annotations

import json
import os
import urllib.parse
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import Body, FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from backend.gstfirm.agents.llm_client import _is_mock_mode, get_agent_models
from backend.gstfirm.contracts import (
    AuditorOutput,
    BillPhotoStatus,
    BillReadRawOutput,
    BillReadResult,
    CAReviewRequest,
    CloseCreateRequest,
    CloseDetailResponse,
    CloseListItem,
    DemoSummaryResponse,
    DeterministicRuleResult,
    DiagnoserOutput,
    EvalReport,
    GSTR2BEntryInput,
    InvoiceCloseRecord,
    PolicyConfig,
    PurchaseInvoiceInput,
    RiskSimulation,
    RiskSimulationRequest,
    RuleFlagCode,
    SupplierRisk,
    WhatsAppReminder,
)
from backend.gstfirm.db.database import (
    InvalidOperationError,
    RecordNotFoundError,
    add_bill_photo_invoice,
    apply_ca_review,
    get_close_detail,
    init_db,
    list_closes,
    log_risk_simulation,
    reset_demo_closes,
    revert_audit_log,
    save_close,
)
from backend.gstfirm.pipeline import CANONICAL_DEMO_CLOSE_ID, run_monthly_close
from backend.gstfirm.rules.gstin import (
    validate_gstin,
    validate_invoice_arithmetic,
    validate_state_tax_split,
)
from backend.gstfirm.rules.risk_simulator import simulate_tax_risk
from backend.gstfirm.rules.vendor_risk import score_suppliers

load_dotenv(override=False)

REPO_ROOT = Path(__file__).resolve().parents[3]
DATA_DIR = REPO_ROOT / "backend" / "data"
EVALS_DIR = REPO_ROOT / "evals"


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
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://homingo-ui.onrender.com",
        "https://homingo-1.onrender.com",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict[str, object]:
    mock_llm = _is_mock_mode()
    agent1_model, agent2_model = get_agent_models(force_mock=mock_llm)
    return {
        "ok": True,
        "version": "0.1.0",
        "mock_llm": mock_llm,
        "execution_mode": "OFFLINE_MOCK" if mock_llm else "LIVE_LLM",
        "agent1_model": agent1_model,
        "agent2_model": agent2_model,
    }


@app.post("/api/demo/reset")
def reset_demo(all_demos: bool = Query(default=True)) -> dict[str, object]:
    deleted = reset_demo_closes(
        fixed_close_id=CANONICAL_DEMO_CLOSE_ID,
        delete_all_period_demos=all_demos,
    )
    return {"ok": True, "canonical_close_id": CANONICAL_DEMO_CLOSE_ID, "deleted_closes": deleted}


def _compute_canonical_exception_breakdown(detail: CloseDetailResponse | None) -> tuple[int, int, int, dict[str, int]]:
    if detail is not None:
        breakdown: dict[str, int] = {}
        for rec in detail.invoices:
            flags = set(rec.rule_result.rule_flags)
            if rec.final_status == "AUTO_APPROVED":
                key = "exact_clean"
            elif "AGENT_AUDITOR_DISAGREEMENT" in flags:
                key = "dual_agent_disagreement"
            elif "RULE_37_180D_REVERSAL" in flags:
                key = "rule_37_180d_reversal"
            elif "RCM_SEC_9_3" in flags:
                key = "rcm_sec_9_3"
            elif "POS_TAX_SPLIT_ERROR" in flags or "INVALID_GSTIN_CHECKSUM" in flags or "INVALID_GSTIN_FORMAT" in flags:
                key = "invalid_gstin_or_pos"
            elif rec.diagnoser.blocked_itc_sec_17_5 or "BLOCKED_ITC_SEC_17_5" in flags:
                key = "sec_17_5_blocked"
            elif rec.final_bucket == "PROBABLE_FUZZY_MATCH":
                key = "fuzzy_match"
            elif rec.final_bucket == "AMOUNT_MISMATCH":
                key = "amount_mismatch"
            elif "OVER_SINGLE_INVOICE_CAP" in flags:
                key = "over_firm_policy_cap"
            elif rec.final_bucket == "MISSING_IN_2B":
                key = "missing_in_2b"
            else:
                key = "other_ca_review"
            breakdown[key] = breakdown.get(key, 0) + 1
        return (
            detail.summary.total_invoices,
            detail.summary.auto_approved_count,
            detail.summary.pending_ca_review_count,
            breakdown,
        )

    gt_path = DATA_DIR / "ground_truth.json"
    if not gt_path.exists():
        return 0, 0, 0, {}
    gt = json.loads(gt_path.read_text(encoding="utf-8"))
    rows = gt.get("invoices", [])
    breakdown = {}
    auto_ok = 0
    paused = 0
    for row in rows:
        if row.get("expected_needs_ca_review"):
            paused += 1
        else:
            auto_ok += 1
        scenario = str(row.get("scenario", "OTHER")).lower()
        breakdown[scenario] = breakdown.get(scenario, 0) + 1
    return len(rows), auto_ok, paused, breakdown


@app.get("/api/demo-summary", response_model=DemoSummaryResponse)
def get_demo_summary() -> DemoSummaryResponse:
    policy = PolicyConfig()
    stored = get_close_detail(CANONICAL_DEMO_CLOSE_ID)
    total_bills, auto_approved, paused_for_ca, breakdown = _compute_canonical_exception_breakdown(stored)

    heldout_eval: dict | None = None
    heldout_path = EVALS_DIR / "latest_eval_report.json"
    if heldout_path.exists():
        heldout_eval = json.loads(heldout_path.read_text(encoding="utf-8"))

    canonical_eval: dict | None = None
    canonical_eval_path = DATA_DIR / "evals" / "latest_report.json"
    if canonical_eval_path.exists():
        canonical_eval = json.loads(canonical_eval_path.read_text(encoding="utf-8"))

    mock_llm = stored.summary.mock_llm if stored is not None else _is_mock_mode()
    return DemoSummaryResponse(
        client_name=policy.client_name,
        client_gstin=policy.client_gstin,
        filing_period=policy.filing_period,
        canonical_close_id=CANONICAL_DEMO_CLOSE_ID,
        execution_mode="OFFLINE_MOCK" if mock_llm else "LIVE_LLM",
        total_bills=total_bills,
        auto_approved=auto_approved,
        paused_for_ca=paused_for_ca,
        exception_breakdown=breakdown,
        heldout_eval=heldout_eval,
        canonical_eval=canonical_eval,
    )


@app.post("/api/closes/sample", response_model=CloseDetailResponse)
def create_sample_close(
    policy: PolicyConfig | None = Body(default=None),
    use_mock: bool | None = Query(default=None),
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
    detail = run_monthly_close(
        effective_policy,
        invoices,
        gstr2b_entries,
        force_mock=use_mock,
        close_id=CANONICAL_DEMO_CLOSE_ID,
    )
    return save_close(detail, replace_existing=True)


@app.post("/api/closes", response_model=CloseDetailResponse)
def create_close(
    req: CloseCreateRequest,
    use_mock: bool | None = Query(default=None),
) -> CloseDetailResponse:
    detail = run_monthly_close(req.policy, req.purchase_register, req.gstr2b, force_mock=use_mock)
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


def _load_supplier_history() -> list[dict[str, Any]]:
    history_path = DATA_DIR / "supplier_history.json"
    if not history_path.exists():
        return []
    return json.loads(history_path.read_text(encoding="utf-8"))


def _format_rupees(paise: int) -> str:
    rupees = paise // 100
    rem = paise % 100
    return f"₹{rupees:,}.{rem:02d}"


def _mock_read_and_audit_bill(image_bytes: bytes) -> tuple[BillReadRawOutput, bool, str]:
    is_blurry = b"blurry" in image_bytes.lower()
    if is_blurry:
        raw = BillReadRawOutput(
            invoice_number="PH/2026/BLR",
            supplier_gstin="27AAACK4321M1ZJ",
            supplier_name="Kalyani Precision Metals Pvt Ltd",
            invoice_date="2026-11-24",
            taxable_paise=1_000_000,
            cgst_paise=90_000,
            sgst_paise=90_000,
            igst_paise=0,
            total_paise=1_180_000,
            confidence=0.62,
            low_confidence_fields=["invoice_number", "supplier_gstin", "total_paise"],
            notes="Mock blurry bill photo extraction",
        )
        return raw, False, "Low extraction confidence (<0.80) on blurry bill photo."

    raw = BillReadRawOutput(
        invoice_number="PH/2026/001",
        supplier_gstin="27AAACK4321M1ZJ",
        supplier_name="Kalyani Precision Metals Pvt Ltd",
        invoice_date="2026-11-24",
        taxable_paise=1_000_000,
        cgst_paise=90_000,
        sgst_paise=90_000,
        igst_paise=0,
        total_paise=1_180_000,
        confidence=0.96,
        low_confidence_fields=[],
        notes="Mock bill photo extraction",
    )
    return raw, True, "Mock auditor verified extracted invoice numbers and GSTIN."


def _mock_draft_whatsapp(
    supplier_name: str,
    missing_bills: list[dict[str, Any]],
    risk_band: str,
) -> str:
    inv_list = ", ".join(str(b.get("invoice_number", "")) for b in missing_bills) or "pending invoices"
    total_paise = sum(int(b.get("total_paise", 0)) for b in missing_bills)
    urgency = (
        "URGENT: Please file your GSTR-1 by tomorrow 5:00 PM IST to avoid ITC holdback."
        if risk_band == "HIGH"
        else "Please upload/file your GSTR-1 at the earliest so we can close this month's ITC."
    )
    return (
        f"Hello {supplier_name} Accounts Team, "
        f"we noticed missing GSTR-2B bill(s): {inv_list} "
        f"(Total: {_format_rupees(total_paise)}). {urgency}"
    )


@app.get("/api/closes/{close_id}/suppliers", response_model=list[SupplierRisk])
def get_close_suppliers(close_id: str) -> list[SupplierRisk]:
    detail = get_close_detail(close_id)
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Close '{close_id}' not found")
    return score_suppliers(detail, _load_supplier_history())


@app.post("/api/closes/{close_id}/bills/photo", response_model=BillReadResult)
def upload_bill_photo(
    close_id: str,
    file: UploadFile = File(...),
) -> BillReadResult:
    detail = get_close_detail(close_id)
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Close '{close_id}' not found")

    image_bytes = file.file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded bill photo is empty.")

    mime_type = file.content_type or "image/jpeg"
    mock_llm = _is_mock_mode()

    try:
        from backend.gstfirm.agents.bill_reader import (
            compute_field_confidences,
            read_and_audit_bill,
        )

        raw, auditor_agreed, auditor_reason = read_and_audit_bill(image_bytes, mime_type)
        field_confidences = compute_field_confidences(raw)
    except ImportError as exc:
        if not mock_llm:
            raise HTTPException(
                status_code=503,
                detail="Bill photo vision reader is unavailable when MOCK_LLM=false.",
            ) from exc
        raw, auditor_agreed, auditor_reason = _mock_read_and_audit_bill(image_bytes)
        field_confidences = {
            "invoice_number": raw.confidence,
            "supplier_gstin": raw.confidence,
            "supplier_name": raw.confidence,
            "invoice_date": raw.confidence,
            "taxable_paise": raw.confidence,
            "cgst_paise": raw.confidence,
            "sgst_paise": raw.confidence,
            "igst_paise": raw.confidence,
            "total_paise": raw.confidence,
        }

    existing_ids = {rec.input.invoice_id for rec in detail.invoices}
    idx = len(existing_ids) + 1
    while f"INV-PH-{idx:02d}" in existing_ids:
        idx += 1
    invoice_id = f"INV-PH-{idx:02d}"

    inv_input = PurchaseInvoiceInput(
        invoice_id=invoice_id,
        invoice_number=raw.invoice_number,
        invoice_date=raw.invoice_date,
        supplier_name=raw.supplier_name,
        supplier_gstin=raw.supplier_gstin,
        hsn_sac_code="9999",
        line_description=raw.notes or "Uploaded supplier bill photo",
        taxable_paise=raw.taxable_paise,
        cgst_paise=raw.cgst_paise,
        sgst_paise=raw.sgst_paise,
        igst_paise=raw.igst_paise,
        total_paise=raw.total_paise,
    )

    gstin_flags = validate_gstin(raw.supplier_gstin)
    arith_flags = validate_invoice_arithmetic(inv_input, detail.policy.rounding_tolerance_paise)
    split_flags = validate_state_tax_split(inv_input, detail.policy.client_state_code)

    gstin_ok = len(gstin_flags) == 0
    arithmetic_ok = len(arith_flags) == 0

    rule_flags: list[RuleFlagCode] = [*gstin_flags, *split_flags, *arith_flags]
    if inv_input.total_paise > detail.policy.single_invoice_cap_paise:
        rule_flags.append("OVER_SINGLE_INVOICE_CAP")
    if not auditor_agreed:
        rule_flags.append("AGENT_AUDITOR_DISAGREEMENT")

    needs_ca_review = (
        not gstin_ok
        or not arithmetic_ok
        or not auditor_agreed
        or raw.confidence < 0.8
        or len(raw.low_confidence_fields) > 0
        or "OVER_SINGLE_INVOICE_CAP" in rule_flags
    )
    status: BillPhotoStatus = "NEEDS_CA_REVIEW" if needs_ca_review else "AUTO_OK"

    bucket = "INVALID_RECORD" if (not gstin_ok or not arithmetic_ok or split_flags) else "MISSING_IN_2B"
    tax_paise = raw.cgst_paise + raw.sgst_paise + raw.igst_paise

    rule_notes = [
        f"Bill photo intake ({mime_type}): gstin_ok={gstin_ok}, arithmetic_ok={arithmetic_ok}, confidence={raw.confidence:.2f}."
    ]
    rule_result = DeterministicRuleResult(
        invoice_id=invoice_id,
        deterministic_bucket=bucket,
        matched_gstr2b_entry_id=None,
        rule_flags=rule_flags,
        tax_variance_paise=tax_paise,
        hard_escalation_required=needs_ca_review,
        rule_notes=rule_notes,
    )
    diagnoser_out = DiagnoserOutput(
        invoice_id=invoice_id,
        expense_category="Bill Photo Intake",
        suggested_bucket=bucket,
        matched_gstr2b_entry_id=None,
        blocked_itc_sec_17_5=False,
        root_cause_group="UNRESOLVED" if needs_ca_review else "SUPPLIER_LATE_FILING",
        suggested_ims_action="ESCALATE_TO_CA" if needs_ca_review else "KEEP_PENDING",
        evidence_quote=raw.notes or raw.invoice_number,
        reasoning=f"Extracted bill photo {raw.invoice_number} (confidence={raw.confidence:.2f}).",
        supplier_chase_email=None,
    )
    auditor_out = AuditorOutput(
        invoice_id=invoice_id,
        verdict="AGREE" if auditor_agreed else "ESCALATE_TO_CA",
        verified_ims_action="KEEP_PENDING" if not needs_ca_review else "ESCALATE_TO_CA",
        quote_verified=auditor_agreed,
        auditor_reason=auditor_reason,
    )
    new_record = InvoiceCloseRecord(
        input=inv_input,
        rule_result=rule_result,
        diagnoser=diagnoser_out,
        auditor=auditor_out,
        final_bucket=bucket,
        final_ims_action="ESCALATE_TO_CA" if needs_ca_review else "KEEP_PENDING",
        needs_ca_review=needs_ca_review,
        ca_review_reason=(
            "Bill photo failed GSTIN/arithmetic/confidence/auditor check"
            if needs_ca_review
            else None
        ),
        final_status="PENDING_CA_REVIEW" if needs_ca_review else "AUTO_APPROVED",
        ca_note=None,
    )

    add_bill_photo_invoice(
        close_id=close_id,
        new_record=new_record,
        reason=f"Uploaded bill photo {raw.invoice_number} ({status})",
    )

    return BillReadResult(
        invoice_number=raw.invoice_number,
        supplier_gstin=raw.supplier_gstin,
        supplier_name=raw.supplier_name,
        invoice_date=raw.invoice_date,
        taxable_paise=raw.taxable_paise,
        cgst_paise=raw.cgst_paise,
        sgst_paise=raw.sgst_paise,
        igst_paise=raw.igst_paise,
        total_paise=raw.total_paise,
        confidence=raw.confidence,
        low_confidence_fields=raw.low_confidence_fields,
        field_confidences=field_confidences,
        gstin_ok=gstin_ok,
        arithmetic_ok=arithmetic_ok,
        auditor_agreed=auditor_agreed,
        status=status,
        notes=raw.notes,
    )


@app.get("/api/closes/{close_id}/suppliers/{gstin}/whatsapp", response_model=WhatsAppReminder)
def get_supplier_whatsapp(close_id: str, gstin: str) -> WhatsAppReminder:
    detail = get_close_detail(close_id)
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Close '{close_id}' not found")

    target = gstin.strip().upper()
    history_rows = _load_supplier_history()
    suppliers = score_suppliers(detail, history_rows)

    supplier = next((s for s in suppliers if s.gstin.strip().upper() == target), None)
    if supplier is None:
        raise HTTPException(
            status_code=404,
            detail=f"Supplier '{gstin}' not found in close '{close_id}'",
        )

    missing_recs = [
        rec
        for rec in detail.invoices
        if rec.input.supplier_gstin.strip().upper() == target
        and rec.final_bucket == "MISSING_IN_2B"
    ]
    missing_invoice_numbers = [rec.input.invoice_number for rec in missing_recs]
    missing_total_paise = sum(rec.input.total_paise for rec in missing_recs)
    missing_bills_payload = [
        {
            "invoice_number": rec.input.invoice_number,
            "invoice_date": rec.input.invoice_date,
            "total_paise": rec.input.total_paise,
            "tax_paise": rec.input.cgst_paise + rec.input.sgst_paise + rec.input.igst_paise,
        }
        for rec in missing_recs
    ]

    try:
        from backend.gstfirm.agents.whatsapp_drafter import draft_whatsapp

        message = draft_whatsapp(supplier.name, missing_bills_payload, supplier.band)
    except ImportError:
        message = _mock_draft_whatsapp(supplier.name, missing_bills_payload, supplier.band)

    digits = "".join(ch for ch in supplier.phone if ch.isdigit())
    wa_link = f"https://wa.me/{digits}?text={urllib.parse.quote(message)}"

    return WhatsAppReminder(
        gstin=supplier.gstin,
        supplier_name=supplier.name,
        phone=supplier.phone,
        message=message,
        wa_link=wa_link,
        missing_invoice_numbers=missing_invoice_numbers,
        missing_total_paise=missing_total_paise,
    )


@app.post("/api/closes/{close_id}/risk-simulation", response_model=RiskSimulation)
def run_risk_simulation(
    close_id: str,
    req: RiskSimulationRequest,
) -> RiskSimulation:
    detail = get_close_detail(close_id)
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Close '{close_id}' not found")

    simulation = simulate_tax_risk(detail, req)
    log_risk_simulation(close_id, simulation)
    return simulation
