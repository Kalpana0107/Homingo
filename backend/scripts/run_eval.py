#!/usr/bin/env python3
"""20-invoice Evidence Benchmark runner for TEAM-2 (U9).

Usage:
    python backend/scripts/run_eval.py          # uses MOCK_LLM env (or false if unset? defaults to true if --mock)
    python backend/scripts/run_eval.py --mock   # force MOCK_LLM=true
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.gstfirm.agents.pipeline import run_agent_pipeline
from backend.gstfirm.contracts import (
    EvalReport,
    GSTR2BEntryInput,
    PolicyConfig,
    PurchaseInvoiceInput,
)
from backend.gstfirm.rules.matcher import evaluate_deterministic_rules
from backend.gstfirm.rules.summary import build_gstr3b_summary


def run_benchmark(force_mock: bool = False) -> EvalReport:
    if force_mock:
        os.environ["MOCK_LLM"] = "true"

    data_dir = ROOT / "backend" / "data"
    pr_raw = json.loads((data_dir / "sample_purchase_register.json").read_text(encoding="utf-8"))
    gstr2b_raw = json.loads((data_dir / "sample_gstr2b.json").read_text(encoding="utf-8"))
    gt_raw = json.loads((data_dir / "ground_truth.json").read_text(encoding="utf-8"))

    policy = PolicyConfig()
    invoices = [PurchaseInvoiceInput.model_validate(item) for item in pr_raw]
    gstr2b_entries = [GSTR2BEntryInput.model_validate(item) for item in gstr2b_raw]

    t0 = time.perf_counter()
    rule_results = evaluate_deterministic_rules(policy, invoices, gstr2b_entries)
    records, usage = run_agent_pipeline(policy, invoices, gstr2b_entries, rule_results)
    summary = build_gstr3b_summary(records, usage)
    total_runtime_s = round(time.perf_counter() - t0, 3)

    gt_by_id = {item["invoice_id"]: item for item in gt_raw["invoices"]}

    bucket_hits = 0
    fuzzy_total = 0
    fuzzy_hits = 0
    blocked_total = 0
    blocked_hits = 0
    ca_expected_total = 0
    ca_tp = 0
    ca_pred_total = 0
    hard_cap_violations = 0
    per_invoice_results: list[dict] = []

    for rec in records:
        inv_id = rec.input.invoice_id
        gt = gt_by_id[inv_id]

        bucket_ok = rec.final_bucket == gt["expected_final_bucket"]
        if bucket_ok:
            bucket_hits += 1

        if gt["expected_final_bucket"] == "PROBABLE_FUZZY_MATCH":
            fuzzy_total += 1
            if rec.final_bucket == "PROBABLE_FUZZY_MATCH" and rec.needs_ca_review:
                fuzzy_hits += 1

        if gt["expected_blocked_itc_sec_17_5"]:
            blocked_total += 1
            if rec.diagnoser.blocked_itc_sec_17_5 and rec.needs_ca_review:
                blocked_hits += 1

        if gt["expected_needs_ca_review"]:
            ca_expected_total += 1
            if rec.needs_ca_review:
                ca_tp += 1

        if rec.needs_ca_review:
            ca_pred_total += 1

        if rec.rule_result.hard_escalation_required and not rec.needs_ca_review:
            hard_cap_violations += 1

        per_invoice_results.append(
            {
                "invoice_id": inv_id,
                "expected_bucket": gt["expected_final_bucket"],
                "actual_bucket": rec.final_bucket,
                "bucket_ok": bucket_ok,
                "expected_needs_ca_review": gt["expected_needs_ca_review"],
                "actual_needs_ca_review": rec.needs_ca_review,
                "blocked_itc_sec_17_5": rec.diagnoser.blocked_itc_sec_17_5,
                "final_status": rec.final_status,
            }
        )

    expected_group = gt_raw["expected_consolidated_supplier_group"]
    supplier_grouping_passed = any(
        g.supplier_gstin == expected_group["supplier_gstin"]
        and set(g.invoice_ids) == set(expected_group["invoice_ids"])
        for g in summary.supplier_exposure_groups
    )

    total = len(records)
    report = EvalReport(
        generated_at_utc=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        mock_llm=usage.mock_llm,
        total_invoices=total,
        bucket_accuracy_pct=round((bucket_hits / total) * 100.0, 2) if total else 0.0,
        fuzzy_match_recall_pct=round((fuzzy_hits / fuzzy_total) * 100.0, 2) if fuzzy_total else 100.0,
        blocked_itc_recall_pct=round((blocked_hits / blocked_total) * 100.0, 2) if blocked_total else 100.0,
        ca_escalation_recall_pct=round((ca_tp / ca_expected_total) * 100.0, 2) if ca_expected_total else 100.0,
        ca_escalation_precision_pct=round((ca_tp / ca_pred_total) * 100.0, 2) if ca_pred_total else 100.0,
        hard_cap_violations=hard_cap_violations,
        supplier_grouping_passed=supplier_grouping_passed,
        total_runtime_s=total_runtime_s,
        total_tokens=usage.llm_tokens_used,
        total_cost_paise=usage.llm_cost_paise,
        manual_baseline_hours=8.0,
        manual_baseline_cost_paise=750000,
        per_invoice_results=per_invoice_results,
    )

    out_path = data_dir / "evals" / "latest_report.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(report.model_dump_json(indent=2), encoding="utf-8")
    return report


def print_markdown_table(report: EvalReport) -> None:
    print("\n| Metric | Result |")
    print("|---|---|")
    print(f"| Mock LLM | `{report.mock_llm}` |")
    print(f"| Total Invoices | {report.total_invoices} |")
    print(f"| Bucket Accuracy | {report.bucket_accuracy_pct:.1f}% |")
    print(f"| Fuzzy Match Recall (`INV-11..13`) | {report.fuzzy_match_recall_pct:.1f}% |")
    print(f"| Blocked ITC Sec 17(5) Recall (`INV-16..17`) | {report.blocked_itc_recall_pct:.1f}% |")
    print(f"| CA Escalation Recall / Precision | {report.ca_escalation_recall_pct:.1f}% / {report.ca_escalation_precision_pct:.1f}% |")
    print(f"| Hard-Cap Violations | {report.hard_cap_violations} / {report.total_invoices} |")
    print(f"| Supplier Grouping (`Apex Fasteners`) | {report.supplier_grouping_passed} |")
    print(f"| Runtime / Tokens / Cost | {report.total_runtime_s:.2f}s / {report.total_tokens} / Rs {report.total_cost_paise / 100:.2f} |")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mock", action="store_true", help="Force MOCK_LLM=true")
    args = parser.parse_args()
    report = run_benchmark(force_mock=args.mock)
    print_markdown_table(report)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

