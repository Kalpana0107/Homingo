Paste this whole file into your agent (or @-mention it). Team 1, unit U11 (Hard Code Freeze at 4:00 PM IST).

# TEAM-1 · U11 — Final Integration Hardening, Offline Rehearsal & README

Freeze & demo phase (Dec 2 · 2:00–4:00 PM IST). Depends on U8, U9, U10 merged to `main`.

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`
- `TEAMS/CONTRACTS.md`
- `backend/data/evals/latest_report.json` (from TEAM-2's U9)

## Process

Plan first, list the steps and files, and stop for review before editing. Edit only owned paths; route fixes in other teams' areas via their `PROMPT-FIX-integration.md`.

## Goal

Verify the full two-terminal demo (`uvicorn` + React `npm run dev`) works both live and offline (`MOCK_LLM=true`), confirm all 4 Honesty Gates are green, and write a judge-ready `README.md` with exact benchmark numbers.

## Owned paths / Do not touch

- Owned: `README.md`, `backend/scripts/smoke.py`, fixes in TEAM-1 paths, PR merging.
- Do not touch: TEAM-2/TEAM-3 files unless owner is unavailable (separate commit `fix(team-N): ...`).

## Files (exact)

- `README.md`
- `backend/scripts/smoke.py` (update to exercise full `MOCK_LLM=true` close + review + revert)

## Approach

1. Run the full Verification Contract on `main`:
   - `pytest backend/tests -q`
   - `python backend/scripts/smoke.py`
   - `cd frontend; npm run build; cd ..`
   - Banned-pattern `git grep` check (`langchain|crewai|autogen|langgraph|streamlit|@tailwind base|_paise:\s*float`) prints nothing.
2. Rehearse twice with `MOCK_LLM=true` (offline safety backup) and once with live LLM key: Run Sample Close -> Approve/Override `INV-16` -> Revert in Audit Log -> Check `/api/evals/latest`.
3. Write crisp `README.md` covering:
   - Problem & USP (Full-Stack AI Accounting & GST Firm vs. Tally plugin)
   - Architecture diagram (ASCII/Mermaid)
   - Exact 2-terminal setup commands (`uvicorn` on `:8000`, `npm run dev` on `:5173`) + `.env.example`
   - Real Benchmark Table copied verbatim from `backend/data/evals/latest_report.json`
   - Explicit limitations & synthetic data disclosure (zero real PII; Homingo Edition 01 compliant) + Demo Video link placeholder.

## Test scenarios

- [ ] Fresh run of `smoke.py` passes twice consecutively without restarting or corrupting SQLite.
- [ ] Zero secrets in `git status` or `git diff`; `.env` is ignored.
- [ ] All 4 Honesty Gates (`HG1`–`HG4`) verified green.
- [ ] `README.md` numbers match `backend/data/evals/latest_report.json` verbatim.

## Verify

```powershell
$env:MOCK_LLM="true"; pytest backend/tests -q
python backend/scripts/smoke.py
cd frontend; npm run build; cd ..
git grep -nE "langchain|crewai|autogen|langgraph|streamlit|@tailwind base|_paise:\s*float" -- backend frontend/src
```

## Done checklist

- [ ] Full Verification Contract green on `main` by 4:00 PM IST freeze.
- [ ] Zero stray/debug files; `README.md` judge-ready.
- [ ] Handed off to TEAM-3 for final Demo Video recording (U12).

## When finished

1. Run the verify command above.
2. Fix any TEAM-1 failure (up to 3 tries) or route to TEAM-2/3.
3. `git add -A`, `git commit -m "team-1: U11 integration hardening smoke check and README"`, `git push -u origin team-1/work`.
4. Merge to `main` and print a 3-line summary.

