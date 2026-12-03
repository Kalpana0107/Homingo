"""Single bill-photo multimodal extractor + Agent 2 Auditor disagreement gate."""
from __future__ import annotations

from typing import Any

from backend.gstfirm.agents.auditor import audit_bill_photo
from backend.gstfirm.agents.llm_client import call_structured_with_image
from backend.gstfirm.contracts import BillReadRawOutput

BILL_EXTRACTOR_SYSTEM_PROMPT = (
    "You are Agent 1 (Bill Photo Extractor) in an Indian GST Accounting Firm. "
    "Extract ONLY the printed fields visible on the single JPEG/PNG supplier bill image "
    "into flat BillReadRawOutput JSON. "
    "Convert printed rupee amounts to integer paise (1 INR = 100 paise, e.g. Rs 10,000.00 -> 1000000). "
    "NEVER compute, alter, or auto-correct GST math or GSTIN characters—transcribe printed values only. "
    "Set confidence between 0.0 and 1.0 (below 0.80 if blurry, cropped, or partially illegible)."
)

BILL_EXTRACTOR_USER_PROMPT = (
    "Extract invoice_number, supplier_gstin, supplier_name, invoice_date (YYYY-MM-DD), "
    "taxable_paise, cgst_paise, sgst_paise, igst_paise, total_paise, confidence, and notes "
    "strictly from the attached supplier bill photo."
)


def _mock_bill_extractor(meta_payload: dict[str, Any]) -> BillReadRawOutput:
    is_blurry = bool(meta_payload.get("is_blurry"))
    if is_blurry:
        return BillReadRawOutput(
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
            notes="Blurry image detected; printed tax figures require CA review.",
        )

    return BillReadRawOutput(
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
        notes="Clean printed supplier tax invoice extracted via Vision.",
    )


def read_and_audit_bill(
    image_bytes: bytes,
    mime_type: str,
) -> tuple[BillReadRawOutput, bool, str]:
    """Pass 1: Extract printed fields; Pass 2: Independent Auditor disagreement gate."""
    raw, extract_meta = call_structured_with_image(
        schema_cls=BillReadRawOutput,
        system_prompt=BILL_EXTRACTOR_SYSTEM_PROMPT,
        text_prompt=BILL_EXTRACTOR_USER_PROMPT,
        image_bytes=image_bytes,
        mime_type=mime_type,
        mock_handler=_mock_bill_extractor,
    )

    if raw is None:
        fallback = BillReadRawOutput(
            invoice_number="UNKNOWN",
            supplier_gstin="00INVALID0000Z0",
            supplier_name="Unknown Supplier",
            invoice_date="2026-11-01",
            taxable_paise=0,
            cgst_paise=0,
            sgst_paise=0,
            igst_paise=0,
            total_paise=0,
            confidence=0.0,
            notes=f"Bill photo extraction fallback: {extract_meta.error or 'failed'}",
        )
        return fallback, False, fallback.notes

    auditor_out, _, audit_fallback = audit_bill_photo(
        image_bytes=image_bytes,
        mime_type=mime_type,
        extracted=raw,
    )
    auditor_agreed = (
        not audit_fallback
        and auditor_out.verdict == "AGREE"
        and auditor_out.quote_verified
        and raw.confidence >= 0.8
    )
    return raw, auditor_agreed, auditor_out.auditor_reason
