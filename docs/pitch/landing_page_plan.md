---
title: "Homingo GST Firm — Unified Frontend Design & Implementation Plan"
type: feat
date: 2026-12-02
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-ready
---

# Homingo GST Firm — Unified Frontend Design Plan (`ce-brainstorm` + `ce-plan`)

## 1. Goal & Problem Framing (`ce-brainstorm`)
Upgrade both surfaces of the Homingo frontend (`LandingPage.tsx` in **Persuade** mode and the 3-tab Monthly Close Desk in **Operate** mode) into a cohesive, non-templated **Sovereign Ledger** financial product experience—eliminating generic AI SaaS indigo-on-slate styling, unaligned numerals, mobile sidebar crowding, and factual dataset drift.

### Key Decisions Locked
1. **Visual World ("Sovereign Ledger"):** Deep Ledger Obsidian (`#0B1219`) + Warm Alabaster Parchment (`#F7F5F0`) + Crisp Sheet White (`#FFFFFF`) + Sovereign Emerald (`#047857` / `#10B981`) + Statutory Amber (`#B45309`) + Audit Crimson (`#BE123C`).
2. **Typography (`ui-ux-pro-max` + `impeccable`):** `Manrope` for architectural display & crisp UI legibility + `JetBrains Mono` with `tabular-nums` for all integer-paise INR amounts, GSTINs, and eval metrics.
3. **100% Ground-Truth Factual Parity:** Update `LandingPage.tsx` Live Trace Sandbox so all 4 interactive scenarios match `backend/data/sample_purchase_register.json` & `sample_gstr2b.json` verbatim:
   - `INV-16`: `Saffron Spice Hospitality LLP` (`DH/2026/044`, `₹12,600.00`)
   - `INV-20`: `Bharat Heavy Machining Systems Ltd` (`BM/2026/901`, `₹88,500.00`)
   - `INV-11`: `Shree Industrial Supplies Pvt Ltd` (`SI-2026-042` vs `042`, `₹11,800.00`)
   - `INV-18/19`: `Apex Fasteners Pvt Ltd` (`AF/2026/088` + `AF/2026/094`, `₹7,200.00` ITC at risk)
4. **Anti-Slop Craft & Motion (`emil-design-eng` + `frontend-design` + `design-taste-frontend`):**
   - Remove generic `ALL-CAPS` eyebrows, ghost cards (dual border+shadow), `border-l-4` quote stripes, and sluggish `transition-all`.
   - Enforce `active:scale-[0.98]` press micro-feedback, `cubic-bezier(0.23, 1, 0.32, 1)` (`--ease-out-expo`), `scale(0.96)` popover entrances, WCAG AA `>= 4.5:1` contrast, and `prefers-reduced-motion` support.
   - Add responsive mobile/tablet drawer for the sidebar in `App.tsx` while preserving every `data-tour="..."` anchor for `GuidedTour.tsx`.
5. **Strict Lane Compliance:** P3 (`team-3/work`) writes ONLY inside `frontend/**` and `docs/pitch/**`, keeps zero client-side GST math, preserves snake_case `types/api.ts`, and uses Tailwind CSS v4 (`@tailwindcss/vite` + `@import "tailwindcss";`) with `lucide-react` only.

## 2. File-by-File Implementation Plan (`ce-plan`)
1. **`docs/pitch/DESIGN.md`** — Document the Sovereign Ledger design tokens and rules.
2. **`frontend/index.html` & `frontend/public/favicon.svg`** — Set product title, meta theme color `#0B1219`, load `Manrope` and `JetBrains Mono`, and ship a custom geometric ledger-shield favicon.
3. **`frontend/src/index.css`** — Define `@theme` tokens (`--font-sans`, `--font-mono`, custom easings), `::selection`, `focus-visible`, tabular numeral defaults, and `@media (prefers-reduced-motion: reduce)` rules.
4. **`frontend/src/utils/formatters.ts`** — Align status/bucket/flag badge palettes with `>= 4.5:1` contrast and clean `1px` semantic borders.
5. **`frontend/src/components/LandingPage.tsx`** — Rebuild hero, 4-scenario live trace sandbox, 5-stage linear pipeline, GSTR-3B Table 4 routing diagram + 20-invoice benchmark card, 3 architectural pillars, comparison matrix, and final CTA footer.
6. **`frontend/src/App.tsx`** — Implement Sovereign Ink sidebar (`#0F1722`), mobile/tablet collapsible navigation drawer, Alabaster workspace (`#F7F5F0`), crisp tab switcher (`role="tablist"`), and live status pill.
7. **`frontend/src/components/IntakeTab.tsx`** — Refine runner card, collapsible JSON uploader, 4 KPI ledger cards (`tabular-nums`), filter toolbar, and expandable 20-invoice Reconciliation Ledger.
8. **`frontend/src/components/CAReviewTab.tsx`** — Refine exception queue header, Diagnoser vs Auditor side-by-side glass-box cards (without `border-l-4` stripes), mandatory CA note validation, and tactile Approve/Reject/Override actions.
9. **`frontend/src/components/DossierTab.tsx`** — Refine GSTR-3B Table 4 summary cards, grouped Supplier Chase Email cards, Immutable Audit Log with 1-click Revert, and Honesty Gate Eval Benchmark panel.
10. **`frontend/src/components/GuidedTour.tsx`** — Align spotlight card tokens, keyboard navigation hints, and `scale(0.96)` entrance animation.

## 3. Verification (`ce-work`)
- `cd frontend && npm run build` (TypeScript `tsc -b` + Vite production build)
- `cd frontend && npm run lint` (oxlint check)
- `python scripts/check_repo.py --role p3`
- Visual inspection of live dev server (`http://localhost:5173`) across desktop and mobile viewports if browser/preview is available.

---

## 4. Querencia-Inspired Interactive Workflow Upgrade (`ce-brainstorm` + `ce-plan`)
- **Inspiration (`https://querencia.art/`, `0xque/design`):** `intelligent-connectors` (SVG orthogonal/curved node connections with port markers), `cross-surface-handoff`, `transactional-undo`, and `q-theme-morph` (crescent-mask sun/moon SVG morph).
- **Research Grounding (`/last30days`):** Interactive explainers (`SessionGraph`, `FAT16`, `How the US Economy Works`) succeed when users can click nodes, step through live execution, and inspect raw input/output contracts rather than reading static boxes.
- **Target Architecture:**
  1. `frontend/src/components/PipelineWorkflow.tsx`: Interactive 5-stage (`01 Register Intake` → `02 Python Rules` → `03 Diagnoser Agent` → `04 Auditor Agent` → `05 CA Desk & GSTR-3B`) + 2-branch outcome (`AUTO_APPROVED` vs `PENDING_CA_REVIEW` + `1-Click Revert`) SVG-connected workflow canvas with `Play Flow` auto-stepper, 4 selectable sample invoice scenarios (`INV-01`, `INV-16`, `INV-20`, `INV-18/19`), and an inline stage Inspector showing Input Contract, Deterministic/Agent Logic, and Output State.
  2. `frontend/src/components/ThemeToggle.tsx`: Morphing SVG sun/crescent button synced with Light/Dark theme state across `LandingPage.tsx` and `App.tsx`.
