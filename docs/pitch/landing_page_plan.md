---
title: "Homingo GST Firm — Fintech Landing Page"
type: feat
date: 2026-12-02
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-ready
---

# Homingo GST Firm — Fintech Landing Page

## Goal
Give visitors and hackathon judges an executive-grade B2B fintech landing page at `http://localhost:5173/` that communicates our 2026 GST USP in 5 seconds, lets them test an interactive 4-scenario live trace right inside the Hero, and transitions cleanly into the 3-tab Monthly Close Desk + 8-step Interactive Guide.

## Research Grounding (`/last30days`)
- **Split Hero + Live Preview:** Outcome-driven copy + Dual CTA on left; interactive live trace card on right ("anti-AI fatigue" over abstract blobs).
- **Proximal Trust Strip:** Compliance & safety invariants (`Integer-Paise Math`, `IMS Table 4(B)(1)`, `0 / 20 Hard-Cap Violations`, `MCA Rule 11(g) Rollback`) placed directly beneath CTAs.
- **Bento Grid + Comparison Table:** High-density scannable architecture cards and outcome comparison contrasting Homingo AI Firm vs Tally+OCR and naive LLM chatbots.

## Constraints
- **Lane:** P3 (`team-3/work`) — strictly `frontend/` and `docs/pitch/`.
- **Tech:** React + TypeScript + Tailwind CSS v4 + `lucide-react` only (zero extra npm dependencies, zero client-side GST math).

## Verification
- `cd frontend && npm run build`
- `python scripts/check_repo.py --role p3`
