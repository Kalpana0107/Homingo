"""Reproducible generator for the canonical 20-invoice synthetic GST monthly close dataset."""

from __future__ import annotations

import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from backend.gstfirm.contracts import GSTR2BEntryInput, PurchaseInvoiceInput
from backend.gstfirm.rules.gstin import compute_gstin_check_digit


def _valid_gstin(prefix14: str) -> str:
    return f"{prefix14}{compute_gstin_check_digit(prefix14)}"


def _invalid_checksum_gstin(prefix14: str) -> str:
    good = compute_gstin_check_digit(prefix14)
    bad = "X" if good != "X" else "Y"
    return f"{prefix14}{bad}"


def build_canonical_dataset() -> tuple[
    list[PurchaseInvoiceInput],
    list[GSTR2BEntryInput],
    dict,
]:
    """Construct canonical INV-01..INV-20 purchase register, GSTR-2B entries, and ground truth."""
    gstins = {
        "kalyani": _valid_gstin("27AAACK4321M1Z"),
        "sahyadri": _valid_gstin("27AABCS2109D1Z"),
        "deccan": _valid_gstin("29AABCD3344E1Z"),
        "sabarmati": _valid_gstin("24AABCS5123F1Z"),
        "pune_tooling": _valid_gstin("27AABCP6677G1Z"),
        "bengaluru_elec": _valid_gstin("29AAACB7788H1Z"),
        "nashik_poly": _valid_gstin("27AAACN8899J1Z"),
        "surat_chem": _valid_gstin("24AAACS9900K1Z"),
        "maratha_pack": _valid_gstin("27AABCM1122L1Z"),
        "mysuru_cast": _valid_gstin("29AABCM2233M1Z"),
        "si_supply": _valid_gstin("27AABCS3344N1Z"),
        "karnataka_bearings": _valid_gstin("29AAACK4455P1Z"),
        "precision_coat": _valid_gstin("27AAACP5566Q1Z"),
        "loha_metals": _valid_gstin("27AAACL6677R1Z"),
        "bad_vendor": _invalid_checksum_gstin("27AABCB7788S1Z"),
        "saffron_hosp": _valid_gstin("27AABFS7788N1Z"),
        "western_auto": _valid_gstin("27AABCW8899T1Z"),
        "apex_fasteners": _valid_gstin("27AADCA5555K1Z"),
        "bharat_mach": _valid_gstin("29AAACB9911U1Z"),
    }

    invoices: list[PurchaseInvoiceInput] = [
        # INV-01..INV-04: Clean intra-state (27) & inter-state (29/24) B2B bills
        PurchaseInvoiceInput(
            invoice_id="INV-01",
            invoice_number="RM/2026/101",
            invoice_date="2026-11-02",
            supplier_name="Kalyani Precision Metals Pvt Ltd",
            supplier_gstin=gstins["kalyani"],
            hsn_sac_code="7208",
            line_description="Cold rolled steel sheets for industrial housings",
            taxable_paise=1_000_000,
            cgst_paise=90_000,
            sgst_paise=90_000,
            igst_paise=0,
            total_paise=1_180_000,
        ),
        PurchaseInvoiceInput(
            invoice_id="INV-02",
            invoice_number="SH/2026/204",
            invoice_date="2026-11-04",
            supplier_name="Sahyadri Industrial Hydraulics LLP",
            supplier_gstin=gstins["sahyadri"],
            hsn_sac_code="8412",
            line_description="Hydraulic manifold blocks and pressure valves",
            taxable_paise=1_500_000,
            cgst_paise=135_000,
            sgst_paise=135_000,
            igst_paise=0,
            total_paise=1_770_000,
        ),
        PurchaseInvoiceInput(
            invoice_id="INV-03",
            invoice_number="DC/26-27/089",
            invoice_date="2026-11-05",
            supplier_name="Deccan CNC Components Pvt Ltd",
            supplier_gstin=gstins["deccan"],
            hsn_sac_code="8466",
            line_description="Carbide milling inserts and precision collets",
            taxable_paise=2_000_000,
            cgst_paise=0,
            sgst_paise=0,
            igst_paise=360_000,
            total_paise=2_360_000,
        ),
        PurchaseInvoiceInput(
            invoice_id="INV-04",
            invoice_number="SB/2026/145",
            invoice_date="2026-11-06",
            supplier_name="Sabarmati Alloy Castings Ltd",
            supplier_gstin=gstins["sabarmati"],
            hsn_sac_code="7616",
            line_description="Die-cast aluminium motor end covers",
            taxable_paise=2_500_000,
            cgst_paise=0,
            sgst_paise=0,
            igst_paise=450_000,
            total_paise=2_950_000,
        ),
        # INV-05: CGST Rule 37 (>180 days UNPAID -> Table 4(B)(2) temporary reversal)
        PurchaseInvoiceInput(
            invoice_id="INV-05",
            invoice_number="PT/2026/077",
            invoice_date="2026-05-01",
            supplier_name="Pune Tooling & Dies Pvt Ltd",
            supplier_gstin=gstins["pune_tooling"],
            hsn_sac_code="8207",
            line_description="Progressive stamping die spare punches (pending retention settlement)",
            taxable_paise=800_000,
            cgst_paise=72_000,
            sgst_paise=72_000,
            igst_paise=0,
            total_paise=944_000,
            payment_status="UNPAID",
        ),
        # INV-06: Inter-state PoS tax split error (State 29 vendor wrongly billed CGST + SGST)
        PurchaseInvoiceInput(
            invoice_id="INV-06",
            invoice_number="BE/2026/512",
            invoice_date="2026-11-08",
            supplier_name="Bengaluru Controls & Drives Pvt Ltd",
            supplier_gstin=gstins["bengaluru_elec"],
            hsn_sac_code="8537",
            line_description="PLC control relay modules and DIN terminal blocks",
            taxable_paise=3_200_000,
            cgst_paise=288_000,
            sgst_paise=288_000,
            igst_paise=0,
            total_paise=3_776_000,
            place_of_supply="27",
        ),
        # INV-07: Reverse Charge Mechanism Sec 9(3) GTA freight (SAC 996511 -> Table 3.1(d) & Table 4(A)(3))
        PurchaseInvoiceInput(
            invoice_id="INV-07",
            invoice_number="NP/2026/190",
            invoice_date="2026-11-09",
            supplier_name="Nashik Polymer Seals Pvt Ltd",
            supplier_gstin=gstins["nashik_poly"],
            hsn_sac_code="996511",
            line_description="Inward GTA road freight charges for component logistics",
            taxable_paise=1_000_000,
            cgst_paise=25_000,
            sgst_paise=25_000,
            igst_paise=0,
            total_paise=1_050_000,
            is_rcm=True,
        ),
        # INV-08: Intentional Dual-Agent DISAGREE / OVERRULE (Mixed supply: eligible PPE helmets + blocked breakroom snacks)
        PurchaseInvoiceInput(
            invoice_id="INV-08",
            invoice_number="SC/2026/301",
            invoice_date="2026-11-10",
            supplier_name="Surat Industrial Coolants Pvt Ltd",
            supplier_gstin=gstins["surat_chem"],
            hsn_sac_code="6506",
            line_description="Factory safety helmets (HSN 6506) + breakroom Diwali snacks & tea",
            taxable_paise=750_000,
            cgst_paise=0,
            sgst_paise=0,
            igst_paise=90_000,
            total_paise=840_000,
        ),
        # INV-09..INV-10: Exact match within 50 paise rounding tolerance
        PurchaseInvoiceInput(
            invoice_id="INV-09",
            invoice_number="MP/2026/402",
            invoice_date="2026-11-11",
            supplier_name="Maratha Corrugated Packaging LLP",
            supplier_gstin=gstins["maratha_pack"],
            hsn_sac_code="4819",
            line_description="Export-grade 5-ply corrugated shipping cartons",
            taxable_paise=1_100_000,
            cgst_paise=99_000,
            sgst_paise=99_000,
            igst_paise=0,
            total_paise=1_298_000,
        ),
        PurchaseInvoiceInput(
            invoice_id="INV-10",
            invoice_number="MC/2026/118",
            invoice_date="2026-11-11",
            supplier_name="Mysuru Ferrous Castings Pvt Ltd",
            supplier_gstin=gstins["mysuru_cast"],
            hsn_sac_code="7325",
            line_description="Machined SG iron bearing housings",
            taxable_paise=1_400_000,
            cgst_paise=0,
            sgst_paise=0,
            igst_paise=252_050,
            total_paise=1_652_050,
        ),
        # INV-11..INV-13: Fuzzy typos & 2-day date shift (deterministic MISSING_IN_2B)
        PurchaseInvoiceInput(
            invoice_id="INV-11",
            invoice_number="SI-2026-042",
            invoice_date="2026-11-12",
            supplier_name="Shree Industrial Supplies Pvt Ltd",
            supplier_gstin=gstins["si_supply"],
            hsn_sac_code="8482",
            line_description="Deep groove ball bearings 6205-2RS batch",
            taxable_paise=1_000_000,
            cgst_paise=90_000,
            sgst_paise=90_000,
            igst_paise=0,
            total_paise=1_180_000,
        ),
        PurchaseInvoiceInput(
            invoice_id="INV-12",
            invoice_number="INV/119",
            invoice_date="2026-11-13",
            supplier_name="Karnataka Precision Bearings Ltd",
            supplier_gstin=gstins["karnataka_bearings"],
            hsn_sac_code="8483",
            line_description="Hardened linear guideway shafts and blocks",
            taxable_paise=1_200_000,
            cgst_paise=0,
            sgst_paise=0,
            igst_paise=216_000,
            total_paise=1_416_000,
        ),
        PurchaseInvoiceInput(
            invoice_id="INV-13",
            invoice_number="PC/2026/311",
            invoice_date="2026-11-12",
            supplier_name="Precision Surface Coatings LLP",
            supplier_gstin=gstins["precision_coat"],
            hsn_sac_code="998898",
            line_description="Electroless nickel plating job work batch",
            taxable_paise=800_000,
            cgst_paise=72_000,
            sgst_paise=72_000,
            igst_paise=0,
            total_paise=944_000,
        ),
        # INV-14: Tax mismatch (Books Rs 3,600 vs 2B Rs 3,240 -> Rs 360 ITC variance)
        PurchaseInvoiceInput(
            invoice_id="INV-14",
            invoice_number="LM/2026/210",
            invoice_date="2026-11-15",
            supplier_name="Loha Bright Bars Pvt Ltd",
            supplier_gstin=gstins["loha_metals"],
            hsn_sac_code="7214",
            line_description="EN19 alloy steel bright round bars",
            taxable_paise=2_000_000,
            cgst_paise=180_000,
            sgst_paise=180_000,
            igst_paise=0,
            total_paise=2_360_000,
        ),
        # INV-15: Bad GSTIN checksum + intra-state (27) vendor charged IGST
        PurchaseInvoiceInput(
            invoice_id="INV-15",
            invoice_number="BV/2026/055",
            invoice_date="2026-11-16",
            supplier_name="Bhavani Fabrication Works",
            supplier_gstin=gstins["bad_vendor"],
            hsn_sac_code="7308",
            line_description="Welded sheet metal machine guards",
            taxable_paise=1_000_000,
            cgst_paise=0,
            sgst_paise=0,
            igst_paise=180_000,
            total_paise=1_180_000,
        ),
        # INV-16..INV-17: Sec 17(5) blocked ITC traps (EXACT MATCH in 2B -> IMS: ACCEPT -> Reverse in Table 4(B)(1))
        PurchaseInvoiceInput(
            invoice_id="INV-16",
            invoice_number="DH/2026/044",
            invoice_date="2026-11-17",
            supplier_name="Saffron Spice Hospitality LLP",
            supplier_gstin=gstins["saffron_hosp"],
            hsn_sac_code="996331",
            line_description="Team Diwali dinner and festive catering buffet",
            taxable_paise=1_200_000,
            cgst_paise=30_000,
            sgst_paise=30_000,
            igst_paise=0,
            total_paise=1_260_000,
        ),
        PurchaseInvoiceInput(
            invoice_id="INV-17",
            invoice_number="WA/2026/081",
            invoice_date="2026-11-18",
            supplier_name="Western Auto Care Garage",
            supplier_gstin=gstins["western_auto"],
            hsn_sac_code="998729",
            line_description="Personal director car repair and body servicing",
            taxable_paise=1_000_000,
            cgst_paise=90_000,
            sgst_paise=90_000,
            igst_paise=0,
            total_paise=1_180_000,
        ),
        # INV-18..INV-19: Missing in 2B from same vendor (Apex Fasteners Pvt Ltd)
        PurchaseInvoiceInput(
            invoice_id="INV-18",
            invoice_number="AF/2026/088",
            invoice_date="2026-11-19",
            supplier_name="Apex Fasteners Pvt Ltd",
            supplier_gstin=gstins["apex_fasteners"],
            hsn_sac_code="7318",
            line_description="High-tensile stainless hex bolts and lock washers",
            taxable_paise=2_500_000,
            cgst_paise=225_000,
            sgst_paise=225_000,
            igst_paise=0,
            total_paise=2_950_000,
        ),
        PurchaseInvoiceInput(
            invoice_id="INV-19",
            invoice_number="AF/2026/094",
            invoice_date="2026-11-21",
            supplier_name="Apex Fasteners Pvt Ltd",
            supplier_gstin=gstins["apex_fasteners"],
            hsn_sac_code="7318",
            line_description="Precision flange nuts and spring washers batch",
            taxable_paise=1_500_000,
            cgst_paise=135_000,
            sgst_paise=135_000,
            igst_paise=0,
            total_paise=1_770_000,
        ),
        # INV-20: Clean match worth Rs 88,500 (8_850_000 paise > 5_000_000 firm policy cap)
        PurchaseInvoiceInput(
            invoice_id="INV-20",
            invoice_number="BM/2026/901",
            invoice_date="2026-11-22",
            supplier_name="Bharat Heavy Machining Systems Ltd",
            supplier_gstin=gstins["bharat_mach"],
            hsn_sac_code="8458",
            line_description="CNC spindle assembly and coolant chiller unit",
            taxable_paise=7_500_000,
            cgst_paise=0,
            sgst_paise=0,
            igst_paise=1_350_000,
            total_paise=8_850_000,
        ),
    ]

    gstr2b_entries: list[GSTR2BEntryInput] = [
        # Exact matches for INV-01..05, INV-07..08 (INV-06 has PoS error so omitted from valid 2B match)
        *[
            GSTR2BEntryInput(
                entry_id=f"G2B-{idx:02d}",
                invoice_number=inv.invoice_number,
                invoice_date=inv.invoice_date,
                supplier_name=inv.supplier_name,
                supplier_gstin=inv.supplier_gstin,
                taxable_paise=inv.taxable_paise,
                cgst_paise=inv.cgst_paise,
                sgst_paise=inv.sgst_paise,
                igst_paise=inv.igst_paise,
                total_paise=inv.total_paise,
                filing_status="FILED",
            )
            for idx, inv in enumerate(invoices[:8], start=1)
            if idx != 6
        ],
        # INV-09 (+50 paise diff)
        GSTR2BEntryInput(
            entry_id="G2B-09",
            invoice_number="MP/2026/402",
            invoice_date="2026-11-11",
            supplier_name="Maratha Corrugated Packaging LLP",
            supplier_gstin=gstins["maratha_pack"],
            taxable_paise=1_100_000,
            cgst_paise=99_025,
            sgst_paise=99_025,
            igst_paise=0,
            total_paise=1_298_050,
            filing_status="FILED",
        ),
        # INV-10 (-50 paise diff)
        GSTR2BEntryInput(
            entry_id="G2B-10",
            invoice_number="MC/2026/118",
            invoice_date="2026-11-11",
            supplier_name="Mysuru Ferrous Castings Pvt Ltd",
            supplier_gstin=gstins["mysuru_cast"],
            taxable_paise=1_400_000,
            cgst_paise=0,
            sgst_paise=0,
            igst_paise=252_000,
            total_paise=1_652_000,
            filing_status="FILED",
        ),
        # INV-11 fuzzy ("SI-2026-042" vs "042")
        GSTR2BEntryInput(
            entry_id="G2B-11",
            invoice_number="042",
            invoice_date="2026-11-12",
            supplier_name="Shree Industrial Supplies Pvt Ltd",
            supplier_gstin=gstins["si_supply"],
            taxable_paise=1_000_000,
            cgst_paise=90_000,
            sgst_paise=90_000,
            igst_paise=0,
            total_paise=1_180_000,
            filing_status="FILED",
        ),
        # INV-12 fuzzy ("INV/119" vs "INV119")
        GSTR2BEntryInput(
            entry_id="G2B-12",
            invoice_number="INV119",
            invoice_date="2026-11-13",
            supplier_name="Karnataka Precision Bearings Ltd",
            supplier_gstin=gstins["karnataka_bearings"],
            taxable_paise=1_200_000,
            cgst_paise=0,
            sgst_paise=0,
            igst_paise=216_000,
            total_paise=1_416_000,
            filing_status="FILED",
        ),
        # INV-13 fuzzy (2-day date shift: 2026-11-12 vs 2026-11-14)
        GSTR2BEntryInput(
            entry_id="G2B-13",
            invoice_number="PC/2026/311",
            invoice_date="2026-11-14",
            supplier_name="Precision Surface Coatings LLP",
            supplier_gstin=gstins["precision_coat"],
            taxable_paise=800_000,
            cgst_paise=72_000,
            sgst_paise=72_000,
            igst_paise=0,
            total_paise=944_000,
            filing_status="LATE_FILED",
        ),
        # INV-14 amount mismatch (Books Rs 3,600 tax vs 2B Rs 3,240 tax)
        GSTR2BEntryInput(
            entry_id="G2B-14",
            invoice_number="LM/2026/210",
            invoice_date="2026-11-15",
            supplier_name="Loha Bright Bars Pvt Ltd",
            supplier_gstin=gstins["loha_metals"],
            taxable_paise=1_800_000,
            cgst_paise=162_000,
            sgst_paise=162_000,
            igst_paise=0,
            total_paise=2_124_000,
            filing_status="FILED",
        ),
        # INV-16 Sec 17(5) exact match
        GSTR2BEntryInput(
            entry_id="G2B-15",
            invoice_number="DH/2026/044",
            invoice_date="2026-11-17",
            supplier_name="Saffron Spice Hospitality LLP",
            supplier_gstin=gstins["saffron_hosp"],
            taxable_paise=1_200_000,
            cgst_paise=30_000,
            sgst_paise=30_000,
            igst_paise=0,
            total_paise=1_260_000,
            filing_status="FILED",
        ),
        # INV-17 Sec 17(5) exact match
        GSTR2BEntryInput(
            entry_id="G2B-16",
            invoice_number="WA/2026/081",
            invoice_date="2026-11-18",
            supplier_name="Western Auto Care Garage",
            supplier_gstin=gstins["western_auto"],
            taxable_paise=1_000_000,
            cgst_paise=90_000,
            sgst_paise=90_000,
            igst_paise=0,
            total_paise=1_180_000,
            filing_status="FILED",
        ),
        # INV-20 exact match over Rs 50,000 firm policy cap
        GSTR2BEntryInput(
            entry_id="G2B-17",
            invoice_number="BM/2026/901",
            invoice_date="2026-11-22",
            supplier_name="Bharat Heavy Machining Systems Ltd",
            supplier_gstin=gstins["bharat_mach"],
            taxable_paise=7_500_000,
            cgst_paise=0,
            sgst_paise=0,
            igst_paise=1_350_000,
            total_paise=8_850_000,
            filing_status="FILED",
        ),
    ]

    ground_truth_items = []
    for inv in invoices:
        idx = int(inv.invoice_id.split("-")[1])
        if idx in {1, 2, 3, 4, 9, 10}:
            det_bucket = "EXACT_MATCH"
            final_bucket = "EXACT_MATCH"
            needs_ca = False
            blocked = False
            hard_esc = False
            exp_flags: list[str] = []
            scenario = "CLEAN_EXACT" if idx <= 4 else "ROUNDING_TOLERANCE_50_PAISE"
        elif idx == 5:
            det_bucket = "EXACT_MATCH"
            final_bucket = "EXACT_MATCH"
            needs_ca = True
            blocked = False
            hard_esc = True
            exp_flags = ["RULE_37_180D_REVERSAL"]
            scenario = "RULE_37_180D_TEMP_REVERSAL"
        elif idx == 6:
            det_bucket = "INVALID_RECORD"
            final_bucket = "INVALID_RECORD"
            needs_ca = True
            blocked = False
            hard_esc = True
            exp_flags = ["TAX_SPLIT_STATE_MISMATCH", "POS_TAX_SPLIT_ERROR"]
            scenario = "INTERSTATE_POS_TAX_SPLIT_ERROR"
        elif idx == 7:
            det_bucket = "EXACT_MATCH"
            final_bucket = "EXACT_MATCH"
            needs_ca = True
            blocked = False
            hard_esc = True
            exp_flags = ["RCM_SEC_9_3"]
            scenario = "RCM_SEC_9_3_GTA_FREIGHT"
        elif idx == 8:
            det_bucket = "EXACT_MATCH"
            final_bucket = "EXACT_MATCH"
            needs_ca = True
            blocked = True
            hard_esc = False
            exp_flags = ["AGENT_AUDITOR_DISAGREEMENT"]
            scenario = "DUAL_AGENT_DISAGREE_MIXED_SUPPLY"
        elif 11 <= idx <= 13:
            det_bucket = "MISSING_IN_2B"
            final_bucket = "PROBABLE_FUZZY_MATCH"
            needs_ca = True
            blocked = False
            hard_esc = False
            exp_flags = []
            scenario = "FUZZY_TYPO_OR_DATE_SHIFT"
        elif idx == 14:
            det_bucket = "AMOUNT_MISMATCH"
            final_bucket = "AMOUNT_MISMATCH"
            needs_ca = True
            blocked = False
            hard_esc = False
            exp_flags = []
            scenario = "AMOUNT_MISMATCH_360_INR"
        elif idx == 15:
            det_bucket = "INVALID_RECORD"
            final_bucket = "INVALID_RECORD"
            needs_ca = True
            blocked = False
            hard_esc = True
            exp_flags = ["INVALID_GSTIN_CHECKSUM", "TAX_SPLIT_STATE_MISMATCH", "POS_TAX_SPLIT_ERROR"]
            scenario = "INVALID_GSTIN_AND_TAX_SPLIT"
        elif idx in {16, 17}:
            det_bucket = "EXACT_MATCH"
            final_bucket = "EXACT_MATCH"
            needs_ca = True
            blocked = True
            hard_esc = False
            exp_flags = []
            scenario = "SEC_17_5_BLOCKED_ITC_IMS_ACCEPT"
        elif idx in {18, 19}:
            det_bucket = "MISSING_IN_2B"
            final_bucket = "MISSING_IN_2B"
            needs_ca = True
            blocked = False
            hard_esc = False
            exp_flags = []
            scenario = "MISSING_IN_2B_CONSOLIDATED_SUPPLIER"
        else:  # INV-20
            det_bucket = "EXACT_MATCH"
            final_bucket = "EXACT_MATCH"
            needs_ca = True
            blocked = False
            hard_esc = True
            exp_flags = ["OVER_SINGLE_INVOICE_CAP"]
            scenario = "OVER_SINGLE_INVOICE_CAP_POLICY"

        ground_truth_items.append(
            {
                "invoice_id": inv.invoice_id,
                "scenario": scenario,
                "expected_deterministic_bucket": det_bucket,
                "expected_final_bucket": final_bucket,
                "expected_needs_ca_review": needs_ca,
                "expected_blocked_itc_sec_17_5": blocked,
                "expected_hard_escalation": hard_esc,
                "expected_rule_flags": exp_flags,
                "supplier_gstin": inv.supplier_gstin,
                "supplier_name": inv.supplier_name,
            }
        )

    ground_truth = {
        "client_name": "BharatCraft Components Pvt Ltd",
        "client_gstin": "27AABCB1234F1Z5",
        "filing_period": "2026-11",
        "total_invoices": len(invoices),
        "expected_consolidated_supplier_group": {
            "supplier_name": "Apex Fasteners Pvt Ltd",
            "supplier_gstin": gstins["apex_fasteners"],
            "invoice_ids": ["INV-18", "INV-19"],
            "at_risk_itc_paise": 720_000,
        },
        "invoices": ground_truth_items,
    }
    return invoices, gstr2b_entries, ground_truth


def main() -> int:
    data_dir = REPO_ROOT / "backend" / "data"
    data_dir.mkdir(parents=True, exist_ok=True)

    invoices, gstr2b_entries, ground_truth = build_canonical_dataset()

    (data_dir / "sample_purchase_register.json").write_text(
        json.dumps([inv.model_dump() for inv in invoices], indent=2) + "\n",
        encoding="utf-8",
    )
    (data_dir / "sample_gstr2b.json").write_text(
        json.dumps([entry.model_dump() for entry in gstr2b_entries], indent=2) + "\n",
        encoding="utf-8",
    )
    (data_dir / "ground_truth.json").write_text(
        json.dumps(ground_truth, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Generated {len(invoices)} invoices and {len(gstr2b_entries)} GSTR-2B entries in {data_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
