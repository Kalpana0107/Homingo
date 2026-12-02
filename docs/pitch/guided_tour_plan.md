---
title: "Interactive Cross-Tab Guided Onboarding Tour"
type: feat
date: 2026-12-02
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-ready
---

# Interactive Cross-Tab Guided Onboarding Tour

## Goal
Automatically guide first-time visitors on landing across every component of the Homingo GST Monthly Close Desk (Sidebar, Tab 1 Intake & Live Close, Tab 2 CA Partner Queue, Tab 3 GSTR-3B Dossier, Supplier Chase, Audit Log Rollback, and Eval Benchmark), with keyboard accessibility and one-click replay.

## Constraints
- **Lane:** P3 (`team-3/work`) — edits strictly inside `frontend/` and `docs/plans/`.
- **Zero extra dependencies:** Built in pure React + TypeScript + Tailwind CSS v4 + `lucide-react` (no `driver.js` or `react-joyride` npm installs per `.agents/rules/constraints.md`).
- **Accessibility:** `Escape` dismisses, `ArrowLeft`/`ArrowRight` step navigation, `role="dialog"`, `aria-live="polite"`, and `localStorage` persistence (`homingo_gst_tour_seen_v1`).

## Implementation Units
1. `frontend/src/components/GuidedTour.tsx` — Zero-dependency `ring-[9999px]` spotlight overlay + viewport-clamped popover card + tab-mount wait loop + keyboard controls.
2. `frontend/src/App.tsx` — Add `GuidedTour` state, auto-open on first visit, sidebar **"Interactive Guide"** button, and `data-tour` anchors on Sidebar sections.
3. `frontend/src/components/IntakeTab.tsx`, `CAReviewTab.tsx`, `DossierTab.tsx` — Add stable `data-tour` attributes on main component sections.

## Verification
- `cd frontend && npm run build` (TypeScript + Vite build passes with 0 errors)
- `python scripts/check_repo.py --role p3` (passes lane & Tailwind v4 checks)
