"""Offline tests for the 20-invoice eval benchmark (U9)."""
from __future__ import annotations

import json
from pathlib import Path

from backend.gstfirm.contracts import EvalReport
from backend.scripts.run_eval import run_benchmark, run_usp_eval


def test_eval_benchmark_mock_passes_all_gates() -> None:
    report = run_benchmark(force_mock=True)
    assert report.total_invoices == 20
    assert report.bucket_accuracy_pct >= 90.0
    assert report.fuzzy_match_recall_pct == 100.0
    assert report.blocked_itc_recall_pct == 100.0
    assert report.hard_cap_violations == 0
    assert report.supplier_grouping_passed is True

    out_path = Path("backend/data/evals/latest_report.json")
    assert out_path.exists()
    parsed = EvalReport.model_validate(json.loads(out_path.read_text(encoding="utf-8")))
    assert parsed.hard_cap_violations == 0


def test_usp_eval_covers_bill_photo_auditor_and_vendor_risk() -> None:
    usp = run_usp_eval(force_mock=True)
    assert usp["bill_photo_accuracy_pct"] == 100.0
    assert usp["auditor_low_confidence_escalation_recall_pct"] == 100.0
    if usp["vendor_risk_evaluated"]:
        assert usp["vendor_risk_band_accuracy_pct"] == 100.0
        assert usp["apex_high_risk"] is True

