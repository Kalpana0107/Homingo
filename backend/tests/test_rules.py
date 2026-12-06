"""Unit tests for deterministic GST validation, matching, caps, summary, and dataset invariants."""

from __future__ import annotations

import json
from pathlib import Path

from backend.gstfirm.contracts import (
    AuditorOutput,
    DiagnoserOutput,
    GSTR2BEntryInput,
    InvoiceCloseRecord,
    PolicyConfig,
    PurchaseInvoiceInput,
    UsageMetrics,
)
from backend.gstfirm.rules.gstin import (
    compute_gstin_check_digit,
    validate_gstin,
)
from backend.gstfirm.rules.matcher import evaluate_deterministic_rules
from backend.gstfirm.rules.summary import build_gstr3b_summary

DATA_DIR = Path(__file__).resolve().parents[1] / "data"
RULES_DIR = Path(__file__).resolve().parents[1] / "gstfirm" / "rules"


def _load_sample_dataset() -> tuple[list[PurchaseInvoiceInput], list[GSTR2BEntryInput], dict]:
    invoices = [
        PurchaseInvoiceInput.model_validate(item)
        for item in json.loads((DATA_DIR / "sample_purchase_register.json").read_text(encoding="utf-8"))
    ]
    gstr2b = [
        GSTR2BEntryInput.model_validate(item)
        for item in json.loads((DATA_DIR / "sample_gstr2b.json").read_text(encoding="utf-8"))
    ]
    ground_truth = json.loads((DATA_DIR / "ground_truth.json").read_text(encoding="utf-8"))
    return invoices, gstr2b, ground_truth


def test_hg1_valid_and_invalid_gstins() -> None:
    invoices, gstr2b, _ = _load_sample_dataset()
    policy = PolicyConfig()
    results = evaluate_deterministic_rules(policy, invoices, gstr2b)

    for inv in invoices:
        if inv.invoice_id == "INV-15":
            assert validate_gstin(inv.supplier_gstin) == ["INVALID_GSTIN_CHECKSUM"]
            res = results["INV-15"]
            assert res.deterministic_bucket == "INVALID_RECORD"
            assert "INVALID_GSTIN_CHECKSUM" in res.rule_flags
            assert "TAX_SPLIT_STATE_MISMATCH" in res.rule_flags
            assert res.hard_escalation_required is True
        else:
            assert validate_gstin(inv.supplier_gstin) == [], f"{inv.invoice_id} failed GSTIN check"

    assert validate_gstin("BADGSTIN") == ["INVALID_GSTIN_FORMAT"]
    assert validate_gstin("99AAACK4321M1Z" + compute_gstin_check_digit("99AAACK4321M1Z")) == [
        "INVALID_GSTIN_FORMAT"
    ]


def test_exact_and_rounding_matches_inv01_to_inv10() -> None:
    invoices, gstr2b, _ = _load_sample_dataset()
    results = evaluate_deterministic_rules(PolicyConfig(), invoices, gstr2b)

    # INV-01..04, INV-09..10 are clean exact matches; INV-05/07/08/16/17/20 are EXACT_MATCH with statutory/policy/agent flags
    for idx in (1, 2, 3, 4, 9, 10):
        inv_id = f"INV-{idx:02d}"
        res = results[inv_id]
        assert res.deterministic_bucket == "EXACT_MATCH"
        assert res.hard_escalation_required is False
        assert res.rule_flags == []

    # INV-05: CGST Rule 37 (>180 days UNPAID -> Table 4(B)(2))
    inv05 = results["INV-05"]
    assert inv05.deterministic_bucket == "EXACT_MATCH"
    assert "RULE_37_180D_REVERSAL" in inv05.rule_flags
    assert "Table 4(B)(2)" in inv05.gstr3b_table_route
    assert inv05.hard_escalation_required is True
    assert inv05.non_statutory_firm_policy is False

    # INV-06: Inter-state PoS tax split error
    inv06 = results["INV-06"]
    assert inv06.deterministic_bucket == "INVALID_RECORD"
    assert "POS_TAX_SPLIT_ERROR" in inv06.rule_flags
    assert "TAX_SPLIT_STATE_MISMATCH" in inv06.rule_flags
    assert inv06.hard_escalation_required is True

    # INV-07: RCM Sec 9(3) GTA freight -> Table 3.1(d) & Table 4(A)(3)
    inv07 = results["INV-07"]
    assert inv07.deterministic_bucket == "EXACT_MATCH"
    assert "RCM_SEC_9_3" in inv07.rule_flags
    assert "Table 3.1(d)" in inv07.gstr3b_table_route
    assert "Table 4(A)(3)" in inv07.gstr3b_table_route
    assert inv07.hard_escalation_required is True

    assert abs(results["INV-09"].tax_variance_paise) == 50
    assert abs(results["INV-10"].tax_variance_paise) == 50


def test_no_premature_fuzzy_match_for_inv11_to_inv13() -> None:
    invoices, gstr2b, _ = _load_sample_dataset()
    results = evaluate_deterministic_rules(PolicyConfig(), invoices, gstr2b)

    for inv_id in ("INV-11", "INV-12", "INV-13"):
        res = results[inv_id]
        assert res.deterministic_bucket == "MISSING_IN_2B"
        assert res.matched_gstr2b_entry_id is None


def test_amount_mismatch_inv14_and_missing_inv18_inv19() -> None:
    invoices, gstr2b, _ = _load_sample_dataset()
    results = evaluate_deterministic_rules(PolicyConfig(), invoices, gstr2b)

    assert results["INV-14"].deterministic_bucket == "AMOUNT_MISMATCH"
    assert results["INV-14"].tax_variance_paise == 36_000
    assert results["INV-18"].deterministic_bucket == "MISSING_IN_2B"
    assert results["INV-19"].deterministic_bucket == "MISSING_IN_2B"


def test_hg1_single_invoice_cap_inv20() -> None:
    invoices, gstr2b, _ = _load_sample_dataset()
    results = evaluate_deterministic_rules(PolicyConfig(), invoices, gstr2b)

    res = results["INV-20"]
    assert res.deterministic_bucket == "EXACT_MATCH"
    assert "OVER_SINGLE_INVOICE_CAP" in res.rule_flags
    assert res.hard_escalation_required is True
    assert res.non_statutory_firm_policy is True
    assert "OVER_SINGLE_INVOICE_CAP" in res.policy_flags


def test_hg1_org_wide_unmatched_itc_cap() -> None:
    gstin_a = "27AABCA1111A1Z" + compute_gstin_check_digit("27AABCA1111A1Z")
    gstin_b = "27AABCB2222B1Z" + compute_gstin_check_digit("27AABCB2222B1Z")
    batch = [
        PurchaseInvoiceInput(
            invoice_id="UNM-1",
            invoice_number="U/001",
            invoice_date="2026-11-10",
            supplier_name="Unmatched Vendor A",
            supplier_gstin=gstin_a,
            hsn_sac_code="7318",
            line_description="Steel fasteners batch A",
            taxable_paise=8_000_000,
            cgst_paise=720_000,
            sgst_paise=720_000,
            igst_paise=0,
            total_paise=9_440_000,
        ),
        PurchaseInvoiceInput(
            invoice_id="UNM-2",
            invoice_number="U/002",
            invoice_date="2026-11-11",
            supplier_name="Unmatched Vendor B",
            supplier_gstin=gstin_b,
            hsn_sac_code="7318",
            line_description="Steel fasteners batch B",
            taxable_paise=7_000_000,
            cgst_paise=630_000,
            sgst_paise=630_000,
            igst_paise=0,
            total_paise=8_260_000,
        ),
    ]
    # Combined unmatched ITC = 1_440_000 + 1_260_000 = 2_700_000 paise (> 2_500_000 cap)
    results = evaluate_deterministic_rules(PolicyConfig(), batch, [])
    for inv_id in ("UNM-1", "UNM-2"):
        assert "OVER_CLOSE_UNMATCHED_ITC_CAP" in results[inv_id].rule_flags
        assert results[inv_id].hard_escalation_required is True


def test_duplicate_invoice_id_detection() -> None:
    gstin = "27AABCA1111A1Z" + compute_gstin_check_digit("27AABCA1111A1Z")
    inv1 = PurchaseInvoiceInput(
        invoice_id="DUP-1",
        invoice_number="DUP/001",
        invoice_date="2026-11-05",
        supplier_name="Vendor Dup",
        supplier_gstin=gstin,
        hsn_sac_code="7208",
        line_description="Steel sheets",
        taxable_paise=500_000,
        cgst_paise=45_000,
        sgst_paise=45_000,
        igst_paise=0,
        total_paise=590_000,
    )
    inv2 = inv1.model_copy(update={"invoice_id": "DUP-2"})
    results = evaluate_deterministic_rules(PolicyConfig(), [inv1, inv2], [])
    assert "DUPLICATE_INVOICE_ID" in results["DUP-1"].rule_flags
    assert "DUPLICATE_INVOICE_ID" in results["DUP-2"].rule_flags
    assert results["DUP-1"].deterministic_bucket == "INVALID_RECORD"
    assert results["DUP-1"].hard_escalation_required is True


def test_summary_integer_paise_and_supplier_grouping() -> None:
    invoices, gstr2b, _ = _load_sample_dataset()
    results = evaluate_deterministic_rules(PolicyConfig(), invoices, gstr2b)
    inv_map = {inv.invoice_id: inv for inv in invoices}

    records: list[InvoiceCloseRecord] = []
    for inv_id in ("INV-01", "INV-16", "INV-18", "INV-19"):
        inp = inv_map[inv_id]
        rule_res = results[inv_id]
        is_blocked = inv_id == "INV-16"
        is_clean = inv_id == "INV-01"
        records.append(
            InvoiceCloseRecord(
                input=inp,
                rule_result=rule_res,
                diagnoser=DiagnoserOutput(
                    invoice_id=inv_id,
                    expense_category="General",
                    suggested_bucket=rule_res.deterministic_bucket,
                    matched_gstr2b_entry_id=rule_res.matched_gstr2b_entry_id,
                    blocked_itc_sec_17_5=is_blocked,
                    root_cause_group=(
                        "CLEAN"
                        if is_clean
                        else ("BLOCKED_ITC_GREY_AREA" if is_blocked else "SUPPLIER_LATE_FILING")
                    ),
                    suggested_ims_action=(
                        "ACCEPT" if is_clean else ("ESCALATE_TO_CA" if is_blocked else "KEEP_PENDING")
                    ),
                    evidence_quote=inp.line_description,
                    reasoning="Deterministic test fixture.",
                ),
                auditor=AuditorOutput(
                    invoice_id=inv_id,
                    verdict="AGREE",
                    verified_ims_action=(
                        "ACCEPT" if is_clean else ("ESCALATE_TO_CA" if is_blocked else "KEEP_PENDING")
                    ),
                    quote_verified=True,
                    auditor_reason="Verified.",
                ),
                final_bucket=rule_res.deterministic_bucket,
                final_ims_action=(
                    "ACCEPT" if is_clean else ("ESCALATE_TO_CA" if is_blocked else "KEEP_PENDING")
                ),
                needs_ca_review=not is_clean,
                final_status="AUTO_APPROVED" if is_clean else "PENDING_CA_REVIEW",
            )
        )

    usage = UsageMetrics(
        llm_tokens_used=0,
        llm_cost_paise=0,
        processing_time_ms=10,
        mock_llm=True,
    )
    summary = build_gstr3b_summary(records, usage)
    assert isinstance(summary.eligible_itc_paise, int)
    assert isinstance(summary.ineligible_blocked_itc_paise, int)
    assert isinstance(summary.at_risk_unmatched_itc_paise, int)
    assert summary.eligible_itc_paise == 180_000
    assert summary.ineligible_blocked_itc_paise == 60_000
    assert summary.at_risk_unmatched_itc_paise == 720_000
    assert len(summary.supplier_exposure_groups) == 1
    grp = summary.supplier_exposure_groups[0]
    assert grp.supplier_name == "Apex Fasteners Pvt Ltd"
    assert grp.invoice_ids == ["INV-18", "INV-19"]
    assert grp.at_risk_itc_paise == 720_000


def test_zero_llm_sdk_imports_in_rules_package() -> None:
    forbidden = ("google.genai", "openai", "anthropic", "langchain", "crewai", "langgraph")
    for py_file in RULES_DIR.glob("*.py"):
        text = py_file.read_text(encoding="utf-8")
        for pkg in forbidden:
            assert pkg not in text, f"Forbidden import '{pkg}' found in {py_file.name}"

