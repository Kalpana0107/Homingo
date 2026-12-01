Paste this whole file into your agent (or @-mention it). Team 1, unit U2.

# TEAM-1 · U2 — Deterministic GST Rules Engine & 20-Invoice Labeled Dataset

Build phase (Dec 1 · 7:00–9:30 PM IST). Depends on U1.

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`, `.agents/rules/agent-rules.md`
- `TEAMS/CONTRACTS.md`: §1.1, §1.2, §3 (20-invoice spec)
- `TEAMS/TEAM-1-antigravity-core-integrator/START-HERE.md`

## Process

Plan first, list the exact files, and stop for review before editing. Edit only owned paths.

## Goal

Build the 100% deterministic Python GST validation, exact GSTR-2B matching, hard financial cap, and GSTR-3B summary engine (zero LLM calls), plus the reproducible 20-invoice synthetic dataset generator (`INV-01`–`INV-20`) with `ground_truth.json`.

## Owned paths / Do not touch

- Owned: `backend/gstfirm/rules/{gstin.py,matcher.py,summary.py}`, `backend/scripts/generate_dataset.py`, `backend/data/{sample_purchase_register.json,sample_gstr2b.json,ground_truth.json}`, `backend/tests/test_rules.py`.
- Do not touch: `backend/gstfirm/agents/`, `backend/scripts/run_eval.py`, `frontend/`, `docs/pitch/`.

## Files (exact)

- `backend/gstfirm/rules/gstin.py`
- `backend/gstfirm/rules/matcher.py`
- `backend/gstfirm/rules/summary.py`
- `backend/scripts/generate_dataset.py`
- `backend/data/sample_purchase_register.json`, `sample_gstr2b.json`, `ground_truth.json`
- `backend/tests/test_rules.py`

## Approach

1. `gstin.py`: Implement `compute_gstin_check_digit(first14)` (Mod-36 weighted checksum), `validate_gstin(gstin)` (regex + state code `01`–`38` + checksum), state tax-split check (`supplier_state == client_state` -> `igst==0` & `cgst==sgst`; else `cgst==sgst==0`), and integer-paise arithmetic check (`abs(taxable+cgst+sgst+igst - total) <= rounding_tolerance_paise`).
2. `matcher.py`: Implement `evaluate_deterministic_rules(policy, invoices, gstr2b_entries)` returning `dict[str, DeterministicRuleResult]`:
   - Detect duplicate `(supplier_gstin, invoice_number)` -> `DUPLICATE_INVOICE_ID` + `hard_escalation_required = True`.
   - Exact match ONLY on exact `supplier_gstin`, exact uppercase stripped `invoice_number`, exact `invoice_date`, and tax/total diff `<= rounding_tolerance_paise` (`100`). Do NOT fuzzy-match here (TEAM-2 owns fuzzy matching).
   - Amount mismatch when same `(supplier_gstin, invoice_number)` differs by `> 100 paise` -> `AMOUNT_MISMATCH`.
   - Otherwise -> `MISSING_IN_2B` (or `INVALID_RECORD` if GSTIN/tax-split/arithmetic failed).
   - Hard Cap #1: `total_paise > policy.single_invoice_cap_paise` (`5_000_000`) -> `OVER_SINGLE_INVOICE_CAP` + `hard_escalation_required = True`.
   - Hard Cap #2: sum of total tax across non-`EXACT_MATCH` rows `> policy.unmatched_itc_cap_paise` (`2_500_000`) -> append `OVER_CLOSE_UNMATCHED_ITC_CAP` to unmatched rows + `hard_escalation_required = True`.
3. `summary.py`: Implement `build_gstr3b_summary(records, usage)` computing exact integer-paise `eligible_itc_paise`, `ineligible_blocked_itc_paise`, `at_risk_unmatched_itc_paise`, counts, and `supplier_exposure_groups` sorted descending by `at_risk_itc_paise`.
4. `generate_dataset.py`: Generate the exact 20 labeled synthetic invoices (`INV-01`..`INV-20`) from `CONTRACTS.md` §3 using `compute_gstin_check_digit` for all valid GSTINs and a deliberately corrupted check digit + IGST on Maharashtra state `27` for `INV-15`. Write `sample_purchase_register.json`, `sample_gstr2b.json`, and `ground_truth.json`.

## Interfaces

- Provide (§1.2): `validate_gstin`, `compute_gstin_check_digit`, `evaluate_deterministic_rules`, `build_gstr3b_summary`.
- Consume (§1.1): `backend/gstfirm/contracts.py`.

## Test scenarios

- [ ] **HG1 (Valid & Invalid GSTIN):** All 19 valid synthetic GSTINs pass `validate_gstin`; `INV-15` fails with `INVALID_GSTIN_CHECKSUM` and `TAX_SPLIT_STATE_MISMATCH` and sets `hard_escalation_required=True`.
- [ ] **Exact & Rounding Match:** `INV-01..10` return `EXACT_MATCH`, `hard_escalation_required=False` (including `INV-09..10` with `50 paise` rounding diff).
- [ ] **No Premature Fuzzy Match:** `INV-11..13` return `MISSING_IN_2B` from deterministic engine so TEAM-2's Diagnoser catches them.
- [ ] **HG1 (Single Invoice Cap):** `INV-20` (₹88,500) returns `EXACT_MATCH` with `OVER_SINGLE_INVOICE_CAP` and `hard_escalation_required=True`.
- [ ] **HG1 (Org-Wide Unmatched Cap):** A synthetic test batch with > ₹25,000 combined unmatched ITC triggers `OVER_CLOSE_UNMATCHED_ITC_CAP` on all unmatched rows.
- [ ] **Zero Floats:** All outputs validate strictly as `int` paise; zero LLM SDK imports in `backend/gstfirm/rules/`.

## Verify

```powershell
python backend/scripts/generate_dataset.py
pytest backend/tests/test_rules.py -q
python scripts/check_repo.py --role p1
```

## Done checklist

- [ ] All 6 test scenarios pass; `sample_purchase_register.json`, `sample_gstr2b.json`, and `ground_truth.json` committed.
- [ ] `python scripts/check_repo.py --role p1` exits `0`.
- [ ] Committed and pushed to `team-1/work`; 3-line summary printed.

## When finished

1. Run the verify command above.
2. If it fails, fix only inside owned paths and re-run (up to 3 tries). If it still fails, stop and print the error.
3. When it passes: `git add -A`, then `git commit -m "team-1: U2 deterministic GST rules and 20-invoice dataset"`.
4. Then `git push -u origin team-1/work`. Never force-push. Never push to `main`.
5. Print a 3-line summary: what was built, test result, and any known gap.
6. If git reports a conflict or asks for a login, stop and say so.

