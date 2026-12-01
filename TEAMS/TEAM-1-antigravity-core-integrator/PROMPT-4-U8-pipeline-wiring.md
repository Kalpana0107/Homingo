Paste this whole file into your agent (or @-mention it). Team 1, unit U8.

# TEAM-1 · U8 — Real End-to-End Pipeline Orchestrator Wiring

Integrate phase (Dec 2 · 9:00–11:30 AM IST). Start ONLY after U2, U3, U4, and U5 are merged to `main` (`git pull origin main` first).

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`
- `TEAMS/CONTRACTS.md`: §1.1–§1.4, §2.2, §3
- `TEAMS/TEAM-1-antigravity-core-integrator/START-HERE.md`

## Process

Plan first, list the exact files, and stop for review before editing. Edit only owned paths.

## Goal

Replace the `U1` stub in `backend/gstfirm/pipeline.py` with the real end-to-end orchestrator: `evaluate_deterministic_rules` (TEAM-1) -> `run_agent_pipeline` (TEAM-2) -> `build_gstr3b_summary` (TEAM-1) -> SQLite save + initial audit logs.

## Owned paths / Do not touch

- Owned: `backend/gstfirm/pipeline.py`, `backend/tests/test_pipeline.py`.
- Do not touch: `backend/gstfirm/agents/`, `frontend/`. If TEAM-2's `run_agent_pipeline` has a bug, send them `PROMPT-FIX-integration.md`.

## Files (exact)

- `backend/gstfirm/pipeline.py`
- `backend/tests/test_pipeline.py`

## Approach

1. `run_monthly_close(policy, invoices, gstr2b_entries)` executes sequentially:
   - Step 1: Call `evaluate_deterministic_rules(policy, invoices, gstr2b_entries)`.
   - Step 2: Call `run_agent_pipeline(policy, invoices, gstr2b_entries, rule_results)` -> `(records, usage)`.
   - Step 3: Assert safety invariant in orchestrator: no invoice with `rule_result.hard_escalation_required == True` may ever have `final_status == "AUTO_APPROVED"`. If violated, raise `RuntimeError` immediately (fail loud).
   - Step 4: Call `build_gstr3b_summary(records, usage)`.
   - Step 5: Construct initial `AuditLogEntry` rows (`SYSTEM_RULES`, `AGENT_DIAGNOSER`, `AGENT_AUDITOR`), determine close status (`"AWAITING_CA_REVIEW"` if `pending_ca_review_count > 0` else `"CLOSED"`), and return validated `CloseDetailResponse`.

## Interfaces

- Provide (§1.4): `run_monthly_close(policy, invoices, gstr2b_entries) -> CloseDetailResponse`.
- Consume: §1.2 (`evaluate_deterministic_rules`, `build_gstr3b_summary`), §1.3 (`run_agent_pipeline`).

## Test scenarios

- [ ] End-to-end `POST /api/closes/sample` with `MOCK_LLM=true` processes all 20 synthetic invoices, auto-approves `INV-01..10`, pauses `INV-11..20` (`pending_ca_review_count == 10`), and returns valid `CloseDetailResponse`.
- [ ] `INV-16` and `INV-17` (Sec 17(5) exact matches) are paused in `PENDING_CA_REVIEW` and counted in `ineligible_blocked_itc_paise`.
- [ ] `INV-18` and `INV-19` (`Apex Fasteners`) appear together as 1 entry in `summary.supplier_exposure_groups`.
- [ ] `INV-20` (₹88,500) is paused with `OVER_SINGLE_INVOICE_CAP` (`0` cap violations).
- [ ] Full CA review + 1-click revert flow works end-to-end on the real pipeline output.

## Verify

```powershell
$env:MOCK_LLM="true"; pytest backend/tests/test_pipeline.py -q; pytest backend/tests -q
python scripts/check_repo.py --role p1
```

## Done checklist

- [ ] Full backend test suite green on `MOCK_LLM=true`.
- [ ] `POST /api/closes/sample` verified live via `uvicorn` Swagger `/docs`.
- [ ] Committed and pushed to `team-1/work`; merged to `main`; told TEAM-2 ("go" for U9) and TEAM-3 ("go" for U10).

## When finished

1. Run the verify command above.
2. If it fails, fix only inside owned paths and re-run (up to 3 tries). If it still fails, stop and print the error.
3. When it passes: `git add -A`, then `git commit -m "team-1: U8 wire real rules agents and DB pipeline"`.
4. Then `git push -u origin team-1/work`. Never force-push. Never push to `main`.
5. Print a 3-line summary: what was built, test result, and any known gap.

