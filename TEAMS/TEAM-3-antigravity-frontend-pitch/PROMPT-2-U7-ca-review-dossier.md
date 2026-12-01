Paste this whole file into your agent (or @-mention it). Team 3, unit U7.

# TEAM-3 · U7 — Tab 2 (CA Partner Queue) & Tab 3 (GSTR-3B Dossier + Audit Rollback)

Build phase (Dec 1 · 9:30–11:30 PM IST). Depends on U6.

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`, `.agents/rules/agent-rules.md`
- `TEAMS/CONTRACTS.md`: §2.2, §2.3 (`CAReviewRequest`), §2.4 (`EvalReport`)
- `TEAMS/TEAM-3-antigravity-frontend-pitch/START-HERE.md`

## Process

Plan first, list the exact files, and stop for review before editing. Edit only owned paths (`frontend/`).

## Goal

Build the two signature "full-stack AI firm" screens on top of `U6`: the **CA Partner Review Queue** (showing Diagnoser vs. Auditor citations + Approve/Reject/Override controls) and the **Final GSTR-3B Dossier** (Table 4 ITC summary, grouped Supplier Chase Emails, Immutable Audit Trail with 1-Click Revert, and Eval Benchmark card).

## Owned paths / Do not touch

- Owned: `frontend/src/components/CAReviewTab.tsx`, `frontend/src/components/DossierTab.tsx`, `frontend/src/App.tsx`.
- Do not touch: `backend/`, `contracts/`, `README.md`.

## Files (exact)

- `frontend/src/components/CAReviewTab.tsx`
- `frontend/src/components/DossierTab.tsx`
- `frontend/src/App.tsx` (wire Tabs 2 & 3)

## Approach

1. `CAReviewTab.tsx`:
   - Filter to `needs_ca_review === true && final_status === "PENDING_CA_REVIEW"` (with toggle `"Show resolved exceptions"`).
   - Render each exception as a structured glass-box review card:
     - Header: `invoice_id`, `supplier_name`, `invoice_number`, formatted `total_paise` + prominent red/amber `rule_flags` badges (`BLOCKED_ITC_SEC_17_5`, `OVER_SINGLE_INVOICE_CAP`, etc.).
     - Side-by-side 2-column box:
       - **Agent 1 (Diagnoser):** `root_cause_group`, `suggested_ims_action`, highlighted `evidence_quote`, and `reasoning`.
       - **Agent 2 (Auditor):** `verdict` badge (`AGREE`/`DISAGREE`/`ESCALATE_TO_CA`), `quote_verified` check icon, and `auditor_reason`.
     - Action footer: required `ca_note` input (disable buttons if `< 3` chars), optional `override_ims_action` dropdown (`ACCEPT`/`REJECT`/`KEEP_PENDING`), and 3 buttons: **Approve**, **Reject**, **Override** (disable during flight; show inline error banner on failure).
2. `DossierTab.tsx`:
   - **GSTR-3B Table 4 Summary:** 3 clear financial cards (`Eligible ITC — Claimable`, `Ineligible Sec 17(5) Blocked ITC`, `At-Risk / Held ITC`) plus AI compute cost vs. traditional CA baseline card.
   - **Grouped Supplier Chase Emails:** Cards sorted by `at_risk_itc_paise`, showing supplier name, GSTIN, grouped invoice numbers (e.g. `INV-18, INV-19`), rupees at risk, and a 1-click **"Copy Email"** button.
   - **Immutable Audit Log + 1-Click Rollback:** Chronological table of `audit_logs` (`actor`, `action`, `invoice_id`, `reason`, `created_at_utc`); every row with `previous_snapshot_json !== null` shows a **"Revert"** button.
   - **Eval Benchmark Panel:** Displays metrics from `EvalReport` (`bucket_accuracy_pct`, `fuzzy_match_recall_pct`, `blocked_itc_recall_pct`, `hard_cap_violations`, `total_runtime_s`, `total_cost_paise`), with clean placeholder if not yet run.

## Test scenarios

- [ ] `cd frontend; npm run build` passes cleanly with zero TypeScript errors.
- [ ] In Mock mode, clicking **Approve/Override** updates state cleanly and requires `ca_note` >= 3 chars.
- [ ] Clicking **"Copy Email"** copies the grouped supplier chase draft; **Revert** button renders only when `previous_snapshot_json` is non-null.

## Verify

```powershell
cd frontend; npm run build; cd ..
python scripts/check_repo.py --role p3
```

## Done checklist

- [ ] All 3 tabs render cleanly with zero console errors or horizontal overflow on laptop screens.
- [ ] `check_repo.py --role p3` exits `0`.
- [ ] Committed and pushed to `team-3/work`; 3-line summary printed.

## When finished

1. Run the verify command above.
2. If it fails, fix only inside `frontend/` and re-run (up to 3 tries). If it still fails, stop and print the error.
3. When it passes: `git add -A`, then `git commit -m "team-3: U7 CA review queue and GSTR-3B dossier rollback tabs"`.
4. Then `git push -u origin team-3/work`. Never force-push. Never push to `main`.
5. Print a 3-line summary: what was built, build result, and any known gap.
6. If git reports a conflict or asks for a login, stop and say so. Do not resolve it; Wahab does.

