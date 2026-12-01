Paste this whole file into your agent (or @-mention it). Team 2, unit U4.

# TEAM-2 · U4 — Structured LLM Client (Retries + Offline Mock) & Agent 1 (Diagnoser)

Build phase (Dec 1 · 7:00–9:30 PM IST). Depends on U1 on `main`.

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`, `.agents/rules/agent-rules.md`
- `TEAMS/CONTRACTS.md`: §1.1 (`DiagnoserOutput`, `AuditorOutput`, Enums), §1.3, §3
- `TEAMS/TEAM-2-antigravity-agents-evals/START-HERE.md`

## Process

Plan first, list the exact files, and stop for review before editing. Edit only owned paths.

## Goal

Build a bulletproof Structured Output LLM client (`llm_client.py`) with 2-retry Pydantic self-repair, cost/token metering, and deterministic offline `MOCK_LLM=true` mode, plus Agent 1 (`diagnoser.py`) for fuzzy GSTR-2B matching, Sec 17(5) blocked-ITC detection, and supplier root-cause classification.

## Owned paths / Do not touch

- Owned: `backend/gstfirm/agents/llm_client.py`, `backend/gstfirm/agents/diagnoser.py`, `backend/tests/test_agents.py`.
- Do not touch: `contracts.py`, `rules/`, `db/`, `api/`, `data/`, `frontend/`.

## Files (exact)

- `backend/gstfirm/agents/llm_client.py`
- `backend/gstfirm/agents/diagnoser.py`
- `backend/tests/test_agents.py` (initial U4 tests)

## Approach

1. `llm_client.py`:
   - Expose `call_structured(schema_cls: type[T], system_prompt: str, user_payload: dict, mock_handler: Callable) -> tuple[T | None, CallMeta]` where `CallMeta` tracks `prompt_tokens`, `completion_tokens`, `cost_paise` (integer!), `latency_ms`, `retries_used`, and `error`.
   - When `os.getenv("MOCK_LLM", "true").lower() == "true"`: invoke `mock_handler(user_payload)` deterministically (zero network calls, instant execution).
   - When `MOCK_LLM=false`: call the official SDK in `requirements.txt` (`google-genai` using Structured Outputs `response_schema=schema_cls`).
   - 3-layer guard: `SDK parse -> schema_cls.model_validate(...) -> custom check`. Retry up to `max_retries = 2` appending the exact `ValidationError` message to the retry prompt. If attempt 3 fails or raises an API error, return `(None, meta)`—NEVER crash.
2. `diagnoser.py`:
   - Implement `diagnose_invoice(policy, invoice, rule_result, unmatched_vendor_2b_entries) -> tuple[DiagnoserOutput, CallMeta, bool]` (third value = `used_fallback`).
   - Prompt Agent 1 with raw `invoice` JSON, `rule_result` JSON, and ONLY unmatched `gstr2b` entries for the same `supplier_gstin`:
     - Assign `expense_category`.
     - Check `line_description` for Section 17(5) blocked ITC (food, dinner, catering, personal vehicle/car repair, club membership, personal travel) **even when `deterministic_bucket == "EXACT_MATCH"`**.
     - If `deterministic_bucket == "MISSING_IN_2B"` and an unmatched 2B row has matching amount + similar invoice digits/formatting or date within 3 days -> set `suggested_bucket = "PROBABLE_FUZZY_MATCH"`, `matched_gstr2b_entry_id`, `root_cause_group = "INVOICE_TYPO_FORMAT"`, `suggested_ims_action = "ESCALATE_TO_CA"`.
     - Set exact `evidence_quote` copied verbatim from `line_description` or discrepancy figures.
   - If `call_structured` returns `None`, build safe fallback `DiagnoserOutput` with `root_cause_group="UNRESOLVED"`, `suggested_ims_action="ESCALATE_TO_CA"`, `used_fallback=True`.
   - Implement deterministic `mock_diagnoser(user_payload)` so `MOCK_LLM=true` accurately simulates fuzzy matching, Sec 17(5) keyword detection, and clean categorization.

## Interfaces

- Provide (internal to TEAM-2): `call_structured`, `diagnose_invoice`.
- Consume (§1.1): `PolicyConfig`, `PurchaseInvoiceInput`, `GSTR2BEntryInput`, `DeterministicRuleResult`, `DiagnoserOutput`.

## Test scenarios

- [ ] `MOCK_LLM=true`: clean invoice returns `root_cause_group="CLEAN"`, `blocked_itc_sec_17_5=False`, `suggested_ims_action="ACCEPT"`.
- [ ] `MOCK_LLM=true`: exact-matched Diwali dinner invoice sets `blocked_itc_sec_17_5=True`, `root_cause_group="BLOCKED_ITC_GREY_AREA"`, `suggested_ims_action="ESCALATE_TO_CA"`.
- [ ] `MOCK_LLM=true`: invoice `SI-2026-042` vs unmatched 2B `042` returns `suggested_bucket="PROBABLE_FUZZY_MATCH"` and `suggested_ims_action="ESCALATE_TO_CA"`.
- [ ] Simulated invalid JSON / schema error triggers exactly 2 retries and on 3rd failure returns safe `ESCALATE_TO_CA` fallback with `used_fallback=True` without raising.

## Verify

```powershell
$env:MOCK_LLM="true"; pytest backend/tests/test_agents.py -q
python scripts/check_repo.py --role p2
```

## Done checklist

- [ ] All 4 test scenarios pass offline (`MOCK_LLM=true`).
- [ ] Zero banned frameworks; `python scripts/check_repo.py --role p2` exits `0`.
- [ ] Committed and pushed to `team-2/work`; 3-line summary printed.

## When finished

1. Run the verify command above.
2. If it fails, fix only inside owned paths and re-run (up to 3 tries). If it still fails, stop and print the error.
3. When it passes: `git add -A`, then `git commit -m "team-2: U4 structured llm client retries and diagnoser agent"`.
4. Then `git push -u origin team-2/work`. Never force-push. Never push to `main`.
5. Print a 3-line summary: what was built, test result, and any known gap.
6. If git reports a conflict or asks for a login, stop and say so. Do not resolve it; Wahab does.

