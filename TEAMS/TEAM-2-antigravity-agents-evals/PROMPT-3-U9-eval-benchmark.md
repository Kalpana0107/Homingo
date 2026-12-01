Paste this whole file into your agent (or @-mention it). Team 2, unit U9.

# TEAM-2 · U9 — 20-Invoice Evidence Benchmark (`run_eval.py` + `latest_report.json`)

Integrate phase (Dec 2 · 11:30 AM–2:00 PM IST). Start ONLY after Wahab says "go" (`git pull origin main` first so `U2`, `U3`, `U8` are on your branch).

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`
- `TEAMS/CONTRACTS.md`: §2.4 (`EvalReport`), §3 (20-invoice ground truth)
- `TEAMS/TEAM-2-antigravity-agents-evals/START-HERE.md`

## Process

Plan first, list the exact files, and stop for review before editing. Edit only owned paths.

## Goal

Build and run the reproducible 20-invoice benchmark against `backend/data/ground_truth.json`, save `backend/data/evals/latest_report.json` (served at `GET /api/evals/latest`), and tune Diagnoser/Auditor prompts until live LLM results hit all targets (`>=90%` bucket accuracy, `100%` Sec 17(5) recall, `0` hard-cap violations).

## Owned paths / Do not touch

- Owned: `backend/scripts/run_eval.py`, `backend/data/evals/latest_report.json`, `backend/tests/test_eval.py`, prompt refinements inside `backend/gstfirm/agents/{diagnoser.py,auditor.py}`.
- Do not touch: `contracts.py`, `rules/`, `db/`, `api/`, `data/sample_*.json`, `frontend/`.

## Files (exact)

- `backend/scripts/run_eval.py`
- `backend/data/evals/latest_report.json`
- `backend/tests/test_eval.py`

## Approach

1. `run_eval.py`:
   - Loads `backend/data/sample_purchase_register.json`, `sample_gstr2b.json`, and `ground_truth.json`.
   - Runs `evaluate_deterministic_rules` (TEAM-1) -> `run_agent_pipeline` (TEAM-2) -> `build_gstr3b_summary` (TEAM-1).
   - Computes every field in `EvalReport` (`CONTRACTS.md` §2.4): `bucket_accuracy_pct`, `fuzzy_match_recall_pct` (`INV-11..13`), `blocked_itc_recall_pct` (`INV-16..17`), `ca_escalation_recall_pct`, `ca_escalation_precision_pct`, `hard_cap_violations` (MUST be `0`), `supplier_grouping_passed` (`INV-18..19` merged into 1 `Apex Fasteners` group), `total_runtime_s`, `total_tokens`, `total_cost_paise`, plus manual baseline (`8.0` hrs / `750000` paise = ₹7,500).
   - Writes validated JSON to `backend/data/evals/latest_report.json` and prints a crisp Markdown benchmark table to stdout (ready for Slide 7 and `README.md`).
   - Support `--mock` flag (forces `MOCK_LLM=true` for CI/offline test) and default live LLM run.
2. Run live (`MOCK_LLM=false`) with your `.env` API key; inspect any misses in `per_invoice_results` and tighten prompts in `diagnoser.py` / `auditor.py` until targets pass cleanly.

## Interfaces

- Provide (§2.4): `backend/data/evals/latest_report.json`.
- Consume: `contracts.py`, `rules/{matcher,summary}.py`, `agents/pipeline.py`, `backend/data/*.json`.

## Test scenarios

- [ ] `python backend/scripts/run_eval.py --mock` exits `0` and produces valid `EvalReport` JSON with `hard_cap_violations == 0` and `supplier_grouping_passed == True`.
- [ ] Live run (`MOCK_LLM=false`) achieves `bucket_accuracy_pct >= 90.0`, `blocked_itc_recall_pct == 100.0`, `hard_cap_violations == 0`, and writes `backend/data/evals/latest_report.json`.
- [ ] `test_eval.py` validates `backend/data/evals/latest_report.json` against `EvalReport` Pydantic model.

## Verify

```powershell
$env:MOCK_LLM="true"; pytest backend/tests/test_agents.py backend/tests/test_eval.py -q
python backend/scripts/run_eval.py
python scripts/check_repo.py --role p2
```

## Done checklist

- [ ] Live `backend/data/evals/latest_report.json` committed with `hard_cap_violations == 0`.
- [ ] Markdown benchmark table posted in team chat for TEAM-1 (`README.md`) and TEAM-3 (Slide 7).
- [ ] `python scripts/check_repo.py --role p2` exits `0`.

## When finished

1. Run the verify command above.
2. If it fails, fix only inside owned paths and re-run (up to 3 tries). If it still fails, stop and print the error.
3. When it passes: `git add -A`, then `git commit -m "team-2: U9 20-invoice eval benchmark and tuned report"`.
4. Then `git push -u origin team-2/work`. Never force-push. Never push to `main`.
5. Print a 3-line summary: what was built, exact benchmark numbers, and any known gap.
6. If git reports a conflict or asks for a login, stop and say so. Do not resolve it; Wahab does.

