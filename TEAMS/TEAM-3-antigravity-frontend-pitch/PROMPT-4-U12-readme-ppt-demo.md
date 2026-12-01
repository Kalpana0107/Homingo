Paste this whole file into your agent (or @-mention it). Team 3, unit U12.

# TEAM-3 · U12 — 8-Slide PPT Copy & 2.5-Minute Demo Video Script

Freeze & demo phase (Dec 2 · 2:00–8:00 PM IST). Depends on `U9` (`latest_report.json`) and `U10` (live UI).

## Read first

- `AGENTS.md`
- `backend/data/evals/latest_report.json` (read-only — use EXACT real numbers only)
- `TEAMS/CONTRACTS.md` §3

## Process

Plan first, list the exact files, and stop for review before editing. Edit only owned paths (`docs/pitch/`).

## Goal

Produce final, concise slide-by-slide copy for the 8-slide Homingo pitch deck (`<= 40 words` per slide, zero fluff, exact real benchmark numbers) and a timed 2.5-minute demo video script ready to record.

## Owned paths / Do not touch

- Owned: `docs/pitch/slides_outline.md`, `docs/pitch/demo_script.md`.
- Do not touch: `backend/`, `frontend/`, `README.md`, `contracts/`.

## Files (exact)

- `docs/pitch/slides_outline.md`
- `docs/pitch/demo_script.md`

## Approach

1. `docs/pitch/slides_outline.md` — Exact copy + visual layout cue for all 8 slides:
   - **Slide 1:** Title, Track (`Agents · A2`), Firm Name, 1-line USP, GitHub link.
   - **Slide 2:** The Broken Status Quo (SMBs bleed ITC & lose 6–15 hrs/mo on manual GSTR-2B matching; 2026 mandatory IMS deemed-acceptance risk).
   - **Slide 3:** Full-Stack AI Firm > Tally Copilot (selling finished monthly close vs. selling another dashboard).
   - **Slide 4:** Hybrid Architecture (Intake -> Deterministic Python Engine -> Diagnoser -> Auditor -> CA Queue / GSTR-3B Dossier).
   - **Slide 5:** 4 Honesty Gates & Safety (integer-paise rules, Sec 17(5) exact-match trap catch, Auditor disagreement gate, append-only 1-click rollback).
   - **Slide 6:** Live Product Walkthrough (exact 3 React screenshot callouts to paste: Intake buckets, CA Queue card for `INV-16`/`INV-20`, Final Dossier + Revert audit log).
   - **Slide 7:** Evidence & Benchmark (exact table copied verbatim from `backend/data/evals/latest_report.json`—never invent numbers).
   - **Slide 8:** Company Potential & Roadmap (₹1,499/mo flat-fee SMB firm economics vs. ₹7,500 manual cost, 90-day path to GSTN/IMS connectors & WhatsApp bill capture).
2. `docs/pitch/demo_script.md` — Timed 150-second voiceover + click choreography:
   - `0:00–0:25`: Problem & USP hook.
   - `0:25–0:55`: Click **"Run Monthly Close (Sample)"** live in React -> show 10 auto-approved vs. 10 paused.
   - `0:55–1:35`: Open Tab 2 (CA Queue) -> highlight `INV-16` (Diwali dinner matched in 2B yet caught under Sec 17(5)) & `INV-20` (₹88,500 hard cap) -> submit CA override with audit note.
   - `1:35–2:05`: Open Tab 3 -> show GSTR-3B Table 4 summary, grouped `Apex Fasteners` chase email (`INV-18` + `INV-19`), and click **Revert** in Immutable Audit Log.
   - `2:05–2:30`: Show live Eval Benchmark panel / terminal output (`0 / 20` hard-cap violations, exact accuracy & ₹ compute cost).

## Verify

```powershell
python scripts/check_repo.py --role p3
```

## Done checklist

- [ ] Every metric in `slides_outline.md` matches `backend/data/evals/latest_report.json` verbatim.
- [ ] Every slide stays `<= 40` words with a clear visual note for Canva/Google Slides.
- [ ] Committed and pushed to `team-3/work`; 3-line summary printed.

## When finished

1. Run verify above.
2. `git add -A`, `git commit -m "team-3: U12 8-slide PPT copy and 2.5-min demo script"`, `git push -u origin team-3/work`.
3. Print a 3-line summary of the deliverables ready for Canva + screen recording.

