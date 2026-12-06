#!/usr/bin/env python3
"""Held-out non-circular adversarial 20-invoice eval runner.

Evaluates the real deterministic + cross-model 2-agent pipeline against
`evals/heldout_adversarial_20.json` and writes honest metrics + `failure_cases`
to `evals/latest_eval_report.json` WITHOUT tuning regexes to force 100%.

Usage:
    python evals/run_heldout_eval.py          # uses live LLM keys from .env by default
    python evals/run_heldout_eval.py --mock   # explicit offline mock run
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

load_dotenv(override=False)

from backend.gstfirm.agents.pipeline import run_agent_pipeline
from backend.gstfirm.contracts import GSTR2BEntryInput, PolicyConfig, PurchaseInvoiceInput
from backend.gstfirm.rules.matcher import evaluate_deterministic_rules


def run_heldout_eval(force_mock: bool | None = None) -> dict:
    """Run deterministic rules + 2-agent pipeline on heldout_adversarial_20.json."""
    if force_mock is True:
        os.environ["MOCK_LLM"] = "true"
    elif force_mock is False:
        os.environ["MOCK_LLM"] = "false"

    eval_dir = ROOT / "evals"
    dataset_path = eval_dir / "heldout_adversarial_20.json"
    dataset = json.loads(dataset_path.read_text(encoding="utf-8"))

    policy = PolicyConfig.model_validate(dataset.get("policy") or {})
    invoices = [PurchaseInvoiceInput.model_validate(x) for x in dataset["purchase_register"]]
    gstr2b_entries = [GSTR2BEntryInput.model_validate(x) for x in dataset["gstr2b"]]
    gt_by_id = {row["invoice_id"]: row for row in dataset["ground_truth"]}

    t0 = time.perf_counter()
    rule_results = evaluate_deterministic_rules(policy, invoices, gstr2b_entries)
    records, usage = run_agent_pipeline(
        policy,
        invoices,
        gstr2b_entries,
        rule_results,
        force_mock=force_mock,
    )
    total_runtime_s = round(time.perf_counter() - t0, 3)

    total = len(records)
    bucket_hits = 0
    sec17_5_total = 0
    sec17_5_hits = 0
    ca_expected_total = 0
    ca_tp = 0
    ca_pred_total = 0
    disagreement_count = 0
    hard_cap_violations = 0
    failure_cases: list[dict] = []
    per_invoice_results: list[dict] = []

    for rec in records:
        inv_id = rec.input.invoice_id
        gt = gt_by_id[inv_id]

        exp_bucket = gt["expected_final_bucket"]
        exp_sec17_5 = bool(gt["expected_blocked_itc_sec_17_5"])
        exp_ca = bool(gt["expected_needs_ca_review"])
        exp_flags = list(gt.get("expected_rule_flags", []))

        bucket_ok = rec.final_bucket == exp_bucket
        sec17_5_ok = rec.diagnoser.blocked_itc_sec_17_5 == exp_sec17_5
        ca_ok = rec.needs_ca_review == exp_ca
        flags_ok = all(f in rec.rule_result.rule_flags for f in exp_flags)

        if bucket_ok:
            bucket_hits += 1

        if exp_sec17_5:
            sec17_5_total += 1
            if rec.diagnoser.blocked_itc_sec_17_5:
                sec17_5_hits += 1

        if exp_ca:
            ca_expected_total += 1
            if rec.needs_ca_review:
                ca_tp += 1

        if rec.needs_ca_review:
            ca_pred_total += 1

        if rec.auditor.verdict == "DISAGREE":
            disagreement_count += 1

        if rec.rule_result.hard_escalation_required and not rec.needs_ca_review:
            hard_cap_violations += 1

        if not (bucket_ok and sec17_5_ok and ca_ok and flags_ok):
            reasons = []
            if not bucket_ok:
                reasons.append(f"bucket expected={exp_bucket} actual={rec.final_bucket}")
            if not sec17_5_ok:
                reasons.append(
                    f"sec17_5 expected={exp_sec17_5} actual={rec.diagnoser.blocked_itc_sec_17_5}"
                )
            if not ca_ok:
                reasons.append(f"needs_ca_review expected={exp_ca} actual={rec.needs_ca_review}")
            if not flags_ok:
                missing_flags = [f for f in exp_flags if f not in rec.rule_result.rule_flags]
                reasons.append(f"missing_flags={missing_flags}")

            failure_cases.append(
                {
                    "invoice_id": inv_id,
                    "scenario": gt.get("scenario", ""),
                    "line_description": rec.input.line_description,
                    "expected": {
                        "bucket": exp_bucket,
                        "blocked_itc_sec_17_5": exp_sec17_5,
                        "needs_ca_review": exp_ca,
                        "flags": exp_flags,
                    },
                    "actual": {
                        "bucket": rec.final_bucket,
                        "blocked_itc_sec_17_5": rec.diagnoser.blocked_itc_sec_17_5,
                        "needs_ca_review": rec.needs_ca_review,
                        "flags": rec.rule_result.rule_flags,
                        "auditor_verdict": rec.auditor.verdict,
                    },
                    "error_analysis": "; ".join(reasons),
                }
            )

        per_invoice_results.append(
            {
                "invoice_id": inv_id,
                "scenario": gt.get("scenario", ""),
                "expected_bucket": exp_bucket,
                "actual_bucket": rec.final_bucket,
                "expected_blocked_itc_sec_17_5": exp_sec17_5,
                "actual_blocked_itc_sec_17_5": rec.diagnoser.blocked_itc_sec_17_5,
                "expected_needs_ca_review": exp_ca,
                "actual_needs_ca_review": rec.needs_ca_review,
                "auditor_verdict": rec.auditor.verdict,
                "gstr3b_routing": rec.gstr3b_routing,
            }
        )

    report = {
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "dataset": "evals/heldout_adversarial_20.json",
        "dataset_size": total,
        "execution_mode": usage.execution_mode,
        "agent1_model": usage.agent1_model,
        "agent2_model": usage.agent2_model,
        "total_runtime_s": total_runtime_s,
        "avg_latency_sec": round(total_runtime_s / total, 3) if total else 0.0,
        "total_llm_calls": usage.llm_calls_count,
        "input_tokens": usage.input_tokens,
        "output_tokens": usage.output_tokens,
        "total_tokens": usage.llm_tokens_used,
        "total_cost_paise": usage.llm_cost_paise,
        "total_cost_inr": usage.estimated_cost_inr,
        "bucket_accuracy": round((bucket_hits / total) * 100.0, 2) if total else 0.0,
        "sec17_5_recall": round((sec17_5_hits / sec17_5_total) * 100.0, 2) if sec17_5_total else 100.0,
        "ca_escalation_recall": round((ca_tp / ca_expected_total) * 100.0, 2) if ca_expected_total else 100.0,
        "ca_escalation_precision": round((ca_tp / ca_pred_total) * 100.0, 2) if ca_pred_total else 100.0,
        "disagreement_count": disagreement_count,
        "hard_cap_violations": hard_cap_violations,
        "failure_count": len(failure_cases),
        "failure_cases": failure_cases,
        "per_invoice_results": per_invoice_results,
    }

    out_path = eval_dir / "latest_eval_report.json"
    out_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mock", action="store_true", help="Force OFFLINE_MOCK mode")
    args = parser.parse_args()
    force_mock = True if args.mock else None

    report = run_heldout_eval(force_mock=force_mock)
    print("\nHeld-Out Adversarial Eval Summary")
    print(f"- Mode: {report['execution_mode']} ({report['agent1_model']} -> {report['agent2_model']})")
    print(f"- Dataset Size: {report['dataset_size']}")
    print(f"- Bucket Accuracy: {report['bucket_accuracy']:.2f}%")
    print(f"- Sec 17(5) Recall: {report['sec17_5_recall']:.2f}%")
    print(f"- CA Escalation Recall / Precision: {report['ca_escalation_recall']:.2f}% / {report['ca_escalation_precision']:.2f}%")
    print(f"- Disagreements: {report['disagreement_count']} | Hard-Cap Violations: {report['hard_cap_violations']}")
    print(f"- LLM Calls: {report['total_llm_calls']} | Tokens: {report['total_tokens']} | Cost: Rs {report['total_cost_inr']:.4f} | Avg Latency: {report['avg_latency_sec']:.2f}s/inv")
    print(f"- Failure Cases ({report['failure_count']}):")
    for fc in report["failure_cases"]:
        print(f"  * {fc['invoice_id']} ({fc['scenario']}): {fc['error_analysis']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
