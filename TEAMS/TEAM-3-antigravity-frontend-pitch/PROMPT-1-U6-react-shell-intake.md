Paste this whole file into your agent (or @-mention it). Team 3, unit U6.

# TEAM-3 · U6 — TypeScript Contracts, INR Formatter, App Shell & Tab 1 (Intake)

Build phase (Dec 1 · 7:00–9:30 PM IST). Depends on U1 on `main`.

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`, `.agents/rules/agent-rules.md`
- `TEAMS/CONTRACTS.md`: §1.1, §2 (all JSON shapes)
- `contracts/api-examples/close_detail.json` and `eval_report.json` (read-only)
- `TEAMS/TEAM-3-antigravity-frontend-pitch/START-HERE.md`

## Process

Plan first, list the exact files, and stop for review before editing. Edit only owned paths (`frontend/`).

## Goal

Create strict TypeScript interfaces mirroring `CONTRACTS.md`, the INR paise formatter, an offline mock preview adapter, the responsive App Shell (sidebar + 3-tab navigation), and a polished Tab 1 (`IntakeTab.tsx`).

## Owned paths / Do not touch

- Owned: `frontend/src/**`.
- Do not touch: `backend/`, `contracts/`, `README.md`, `TEAMS/`.

## Files (exact)

- `frontend/src/types/api.ts`
- `frontend/src/utils/formatters.ts`
- `frontend/src/mocks/mockData.ts` (mirrors `contracts/api-examples/close_detail.json` & `eval_report.json`)
- `frontend/src/api/client.ts` (native `fetch` wrapper with clean fallback toggle `useMock`)
- `frontend/src/components/IntakeTab.tsx`
- `frontend/src/App.tsx`

## Approach

1. `src/types/api.ts`: Mirror every Enum and model in `TEAMS/CONTRACTS.md` verbatim (`snake_case`, integer `*_paise: number`).
2. `src/utils/formatters.ts`: Implement `formatINR(paise: number): string` (Indian number formatting e.g. `5000000` -> `₹50,000.00`), plus clean Tailwind badge color maps for `MatchBucket`, `FinalInvoiceStatus`, and `RuleFlagCode`.
3. `src/App.tsx`:
   - Clean fintech aesthetic (slate/white surface, crisp borders, emerald/amber/rose status pills, zero clutter).
   - Left sidebar: Firm Name & Client info (`BharatCraft Components Pvt Ltd · 27AABCB1234F1Z5`), Backend status pill (`Live :8000` or `Mock Preview`), Policy Caps summary (`Single Bill Cap: ₹50,000`, `Unmatched ITC Cap: ₹25,000`), and Close History selector.
   - Top 3-tab switcher with live count badges: `1. Intake & Live Close`, `2. CA Partner Queue (N pending)`, `3. GSTR-3B Dossier & Audit Log`.
4. `src/components/IntakeTab.tsx`:
   - Primary CTA button: **"Run Monthly Close (Sample 20-Invoice SMB Batch)"** + collapsible optional custom JSON file uploader (`purchase_register.json` + `gstr2b.json`).
   - 4 KPI cards: `Total Invoices`, `Auto-Approved (Straight-Through)`, `Paused for CA Review`, `Runtime & AI Cost (₹)`.
   - Filterable invoice table showing `invoice_id`, `supplier_name`, `invoice_number`, `total_paise` (formatted INR), `final_bucket` badge, `rule_flags` pills, `final_ims_action`, and `final_status`.

## Interfaces

- Consume (§2): `CloseDetailResponse`, `EvalReport`, `PolicyConfig`.

## Test scenarios

- [ ] `cd frontend; npm run build` passes with zero TypeScript or Vite errors.
- [ ] Opening `http://localhost:5173` renders the sidebar, 4 KPI cards, and filterable invoice table cleanly in Mock Preview mode with INR formatted accurately (`₹50,000.00`).
- [ ] Zero `tailwind.config.*` files, zero `@tailwind base`, zero direct LLM URLs.

## Verify

```powershell
cd frontend; npm run build; cd ..
python scripts/check_repo.py --role p3
```

## Done checklist

- [ ] `npm run build` green; `check_repo.py --role p3` exits `0`.
- [ ] Committed and pushed to `team-3/work`; 3-line summary printed.

## When finished

1. Run the verify command above.
2. If it fails, fix only inside `frontend/` and re-run (up to 3 tries). If it still fails, stop and print the error.
3. When it passes: `git add -A`, then `git commit -m "team-3: U6 react shell TS types formatter and intake tab"`.
4. Then `git push -u origin team-3/work`. Never force-push. Never push to `main`.
5. Print a 3-line summary: what was built, build result, and any known gap.
6. If git reports a conflict or asks for a login, stop and say so. Do not resolve it; Wahab does.

