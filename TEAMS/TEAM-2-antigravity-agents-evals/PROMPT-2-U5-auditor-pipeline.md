Paste this whole file into your agent (or @-mention it). Team 2, unit U5.

# TEAM-2 · U5 — Agent 2 (Independent Auditor), Tie-Breaker & `run_agent_pipeline`

Build phase (Dec 1 · 9:30–11:30 PM IST). Depends on U4.

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`, `.agents/rules/agent-rules.md`
- `TEAMS/CONTRACTS.md`: §1.1, §1.3 (`run_agent_pipeline`), §2.2, §3
- `TEAMS/TEAM-2-antigravity-agents-evals/START-HERE.md`

## Process

Plan first, list the exact files, and stop for review before editing. Edit only owned paths.

## Goal

Build Agent 2 (`auditor.py`) with anti-drift raw-data verification, the deterministic Python tie-breaker (HG2 honesty gate), consolidated per-supplier chase email drafting, and the single public entry point `run_agent_pipeline` in `backend/gstfirm/agents/pipeline.py`.

## Owned paths / Do not touch

- Owned: `backend/gstfirm/agents/auditor.py`, `backend/gstfirm/agents/pipeline.py`, `backend/tests/test_agents.py`.
- Do not touch: `contracts.py`, `backend/gstfirm/pipeline.py`, `rules/`, `db/`, `api/`, `frontend/`.

## Files (exact)

- `backend/gstfirm/agents/auditor.py`
- `backend/gstfirm/agents/pipeline.py`
- `backend/tests/test_agents.py` (expand with U5 tests)

## Approach

1. `auditor.py`:
   - Implement `audit_invoice(policy, invoice, matched_or_candidate_2b, rule_result, diagnoser_output) -> tuple[AuditorOutput, CallMeta, bool]`.
   - **Anti-Drift Rule:** Prompt MUST include raw `invoice` JSON + `rule_result` JSON + `diagnoser_output` JSON (never prose-only summaries).
   - Auditor verifies: (a) `evidence_quote` is grounded in raw input, (b) no missed Sec 17(5) blocked-ITC trap, (c) `suggested_ims_action` obeys deterministic bucket and caps.
   - Safe fallback on 3rd failure -> `verdict="ESCALATE_TO_CA"`, `verified_ims_action="ESCALATE_TO_CA"`, `quote_verified=False`.
2. `pipeline.py`:
   - Implement `run_agent_pipeline(policy, invoices, gstr2b_entries, rule_results) -> tuple[list[InvoiceCloseRecord], UsageMetrics]`.
   - Process invoices **sequentially** (zero concurrency races), tracking total wall-clock `processing_time_ms`, `llm_tokens_used`, and integer `llm_cost_paise`.
   - **Deterministic Tie-Breaker (HG2 — Pure Python, Cannot Be Overridden by LLM):**
     Force `needs_ca_review = True`, `final_status = "PENDING_CA_REVIEW"` whenever ANY of these hold:
     - `rule_result.hard_escalation_required == True`
     - `final_bucket != "EXACT_MATCH"` (catches fuzzy matches, mismatches, missing in 2B, invalid records)
     - `diagnoser.blocked_itc_sec_17_5 == True` (also append `BLOCKED_ITC_SEC_17_5` to `rule_flags`)
     - `diagnoser.suggested_ims_action == "ESCALATE_TO_CA"`
     - `auditor.verdict != "AGREE"` (append `AGENT_AUDITOR_DISAGREEMENT` if `"DISAGREE"`)
     - `auditor.quote_verified == False`
     - `used_fallback == True` (append `AGENT_SCHEMA_FALLBACK`)
     Otherwise: `needs_ca_review = False`, `final_status = "AUTO_APPROVED"`, `final_ims_action = "ACCEPT"`.
   - **Consolidated Supplier Chase Emails:** Group all `MISSING_IN_2B` and `AMOUNT_MISMATCH` invoices by `supplier_gstin` and attach ONE clean plain-text chase email listing all affected invoice numbers and total tax at risk (formatted in ₹) onto those records' `diagnoser.supplier_chase_email`.

## Interfaces

- Provide (§1.3): `run_agent_pipeline(policy, invoices, gstr2b_entries, rule_results) -> tuple[list[InvoiceCloseRecord], UsageMetrics]`.
- Consume: §1.1 `contracts.py`, U4 `llm_client.py` & `diagnoser.py`.

## Test scenarios

- [ ] **HG2 (Hard Cap Override Immunity):** Even if mock Diagnoser and Auditor both return `ACCEPT`/`AGREE`, an invoice with `hard_escalation_required=True` STILL ends in `needs_ca_review=True` and `final_status="PENDING_CA_REVIEW"`.
- [ ] **HG2 (Auditor Disagreement Gate):** When Auditor returns `DISAGREE` or `quote_verified=False`, `AGENT_AUDITOR_DISAGREEMENT` is added and `needs_ca_review=True`.
- [ ] **HG2 (Fuzzy Match Gate):** A `PROBABLE_FUZZY_MATCH` invoice NEVER ends as `AUTO_APPROVED`.
- [ ] **Supplier Consolidation:** Two `MISSING_IN_2B` invoices from `Apex Fasteners` receive a consolidated chase email referencing both invoice numbers.
- [ ] `UsageMetrics` returns non-negative integer `llm_tokens_used`, `llm_cost_paise`, `processing_time_ms`.

## Verify

```powershell
$env:MOCK_LLM="true"; pytest backend/tests/test_agents.py -q
python scripts/check_repo.py --role p2
```

## Done checklist

- [ ] All U4 + U5 tests pass offline (`MOCK_LLM=true`).
- [ ] `python scripts/check_repo.py --role p2` exits `0`.
- [ ] Committed and pushed to `team-2/work`; 3-line summary printed.

## When finished

1. Run the verify command above.
2. If it fails, fix only inside owned paths and re-run (up to 3 tries). If it still fails, stop and print the error.
3. When it passes: `git add -A`, then `git commit -m "team-2: U5 auditor agent tie-breaker and run_agent_pipeline"`.
4. Then `git push -u origin team-2/work`. Never force-push. Never push to `main`.
5. Print a 3-line summary: what was built, test result, and any known gap.
6. If git reports a conflict or asks for a login, stop and say so. Do not resolve it; Wahab does.

