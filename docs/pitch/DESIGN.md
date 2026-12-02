# Design System: Homingo AI Accounting & GST Firm
**Role & Surface Scope:** `frontend/` & `docs/pitch/` (`P3` / `team-3/work`)

## 1. Visual Theme & Atmosphere
Homingo pairs two distinct but unified modes:
- **Persuade Mode (`LandingPage.tsx`)**: **Sovereign Ledger** — Supports both **Light Mode** (Warm Alabaster Parchment `#F7F5F0` + Sheet White `#FFFFFF` with Deep Slate Ink `#111827`) and **Dark Mode** (Deep Ledger Obsidian `#0B1219` + `#101822` surfaces with `#F8FAFC` ink), paired with Sovereign Emerald (`#047857` / `#10B981`). Communicates statutory certainty, Indian Chartered Accountancy rigor, and zero-hallucination engineering without generic AI purple/indigo gradients or decorative glass blobs.
- **Operate Mode (`App.tsx`, `IntakeTab.tsx`, `CAReviewTab.tsx`, `DossierTab.tsx`)**: **High-Legibility CA Workbench** — Persistent Deep Ledger Ink sidebar (`#0F1722` / `#070C12` in dark) paired with Light Alabaster (`#F7F5F0`) / White (`#FFFFFF`) or Dark Obsidian (`#0B1219`) / Slate (`#101822`) ledger workspaces, toggleable in 1 click via the header theme switch (`homingo_theme_v1`).

## 2. Color Palette & Roles
- **Ledger Obsidian (`#0B1219`)** — Landing hero canvas, closing anchor, primary high-contrast dark surfaces.
- **Sidebar Ink (`#0F1722`)** — Persistent desk navigation rail background with `#1E293B` subtle dividers.
- **Alabaster Ledger (`#F7F5F0`)** — Warm neutral page ground reducing harsh clinical glare during CA review.
- **Sheet White (`#FFFFFF`)** — Primary data tables, KPI surfaces, exception cards, and audit log containers.
- **Ledger Stone (`#EFECE4`)** — Secondary muted surface for expanded row inspection, quote panels, and table headers.
- **Hairline Rule (`#DDD9CE`)** — Crisp 1px structural borders separating ledger cells and sections (single-layer elevation; no border+heavy-shadow ghost cards).
- **Deep Slate Ink (`#111827`)** — Primary headings and ledger totals (`>= 14:1` contrast on white).
- **Graphite Muted (`#4B5563`)** — Secondary descriptions, metadata, and column labels (`>= 4.5:1` WCAG AA contrast on white and `#F7F5F0`).
- **Sovereign Emerald (`#047857` / `#10B981` on dark)** — Primary verified state, `EXACT_MATCH`, `AUTO_APPROVED`, `CA_APPROVED`, Table 4(A)(5) Claimable ITC, and primary conversion CTAs on dark surfaces.
- **Treasury Cobalt (`#1D4ED8`)** — Primary interactive focus, `CA_OVERRIDDEN`, `ESCALATE_TO_CA`, and active step indicators.
- **Statutory Amber (`#B45309`)** — `PENDING_CA_REVIEW`, Section 17(5) blocked-ITC traps, fuzzy match warnings, and policy cap alerts.
- **Audit Crimson (`#BE123C`)** — `CA_REJECTED`, `MISSING_IN_2B`, `INVALID_RECORD`, checksum/tax-split failures, and at-risk ITC exposure.

## 3. Typography Rules
- **Primary UI & Display Face:** `Manrope` (weights 400, 500, 600, 700, 800) — humanist-geometric grotesk with open counters for sharp readability across dense tables and bold architectural headlines.
- **Financial & Telemetry Mono Face:** `JetBrains Mono` (weights 400, 500, 600) with `font-variant-numeric: tabular-nums` enforced on all INR paise figures (`₹XX,XXX.XX`), GSTINs, HSN/SAC codes, invoice numbers, durations, and percentages.
- **Typographic Restraint:** Tight tracking (`-0.025em`) on display headings; no `ALL-CAPS` decorative eyebrows above every heading; body prose capped at `65ch`–`75ch` while tables expand to full container width.

## 4. Component Stylings
- **Buttons:** Tactile press response (`active:scale-[0.98]`), explicit `transition-colors` / `transition-transform` at `160ms cubic-bezier(0.23, 1, 0.32, 1)`, minimum `40px` height on primary triggers, verb-plus-object labels (`Run 20-Invoice Close`, `Inspect CA Queue`, `Copy Chase Email`, `Revert Entry`), and visible `2px` focus rings.
- **Cards & Containers:** Consistent `12px` (`rounded-xl`) outer radius for workbench sections and `8px` (`rounded-lg`) for nested inputs/panels. Elevation declared once via crisp `1px solid #DDD9CE` rules (modals/popovers use soft offset shadow). Never use left-border (`border-l-4`) accent stripes on cards or quotes.
- **Badges & Status Pills:** Semantic tinted background + `1px` matching border + `>= 4.5:1` text contrast, never relying on color alone (paired with clear labels and/or Lucide icons).
- **Browser Surfaces:** Custom `::selection` highlight in emerald tint, consistent scrollbar styling, `tabular-nums` globally on `.tabular-nums` and `td`/`th` numeric cells, and full `@media (prefers-reduced-motion: reduce)` compliance.

## 5. Layout & Motion Principles
- **Pacing:** Landing page enforces one focused concept per screen with equal `max-w-7xl` horizontal edges and zero peeking next-section headers on initial `1440x900` viewport.
- **Mobile & Tablet Adaptability:** Below `1024px`, the Operate Desk sidebar collapses into a clean toggleable drawer header so the 3-tab workflow and KPIs appear immediately above the fold.
- **Motion Grammar:** UI transitions stay `150ms–220ms` using `cubic-bezier(0.23, 1, 0.32, 1)`. Popovers and drawers enter from `scale(0.96)` + `opacity: 0` (never `scale(0)`). Zero gratuitous scroll-jacking or continuous decorative loops.

