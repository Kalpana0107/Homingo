Paste this whole file into your agent (or @-mention it). Team 1, unit U1 (Prework on `main`).

# TEAM-1 · U1 — Repo Scaffold, Frozen Contracts, API Examples & React v4 Base

Prework phase (Dec 1 · 5:30–7:00 PM IST). Run directly on `main` before TEAM-2 and TEAM-3 clone.

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`, `.agents/rules/agent-rules.md`
- `TEAMS/CONTRACTS.md`: §1.1, §1.4, §2 (`CloseCreateRequest`, `CloseDetailResponse`, `CAReviewRequest`, `EvalReport`)
- `TEAMS/TEAM-1-antigravity-core-integrator/START-HERE.md`

## Process

Plan first, list the exact files, and stop for review before editing.

## Goal

Establish the locked repository skeleton on `main` so all three teams can build in parallel without merge conflicts: frozen Pydantic v2 contracts (`contracts.py`), consistent JSON mock fixtures (`contracts/api-examples/*.json`), `requirements.txt`, stub `run_monthly_close`, smoke script, contract tests, and the bare Vite + React + TypeScript + Tailwind CSS v4 `frontend/` base.

## Owned paths

- `requirements.txt`
- `backend/gstfirm/{__init__.py,contracts.py,pipeline.py}`
- `backend/gstfirm/{rules,db,api,agents}/__init__.py`
- `backend/scripts/smoke.py`
- `backend/tests/test_contracts.py`
- `contracts/api-examples/{close_create.json,close_detail.json,ca_review.json,eval_report.json}`
- `frontend/` (bare Vite `react-ts` + Tailwind v4 setup only)

## Files (exact)

- `requirements.txt`
- `backend/gstfirm/__init__.py`
- `backend/gstfirm/contracts.py`
- `backend/gstfirm/pipeline.py` (stub)
- `backend/gstfirm/rules/__init__.py`, `db/__init__.py`, `api/__init__.py`, `agents/__init__.py`
- `contracts/api-examples/close_create.json`, `close_detail.json`, `ca_review.json`, `eval_report.json`
- `backend/scripts/smoke.py`
- `backend/tests/test_contracts.py`
- `frontend/` (`package.json`, `vite.config.ts`, `src/index.css`, minimal `src/App.tsx`)

## Approach

1. Create `requirements.txt` (`fastapi`, `uvicorn`, `pydantic`, `python-dotenv`, `pytest`, `requests`, `httpx`, `google-genai`). No `streamlit`, no `langchain`/`crewai`/`autogen`/`langgraph`.
2. Implement `backend/gstfirm/contracts.py` mirroring `TEAMS/CONTRACTS.md` §1.1 and §2 verbatim (`ConfigDict(extra="forbid")` on every model, integer `*_paise` fields only, zero floats for money).
3. Create realistic, internally consistent fixtures in `contracts/api-examples/` (`close_create.json`, `close_detail.json`, `ca_review.json`, `eval_report.json`), and write a stub `backend/gstfirm/pipeline.py` (`run_monthly_close`) to return the parsed `contracts/api-examples/close_detail.json`. Write `backend/scripts/smoke.py` to invoke `run_monthly_close` offline and print `SMOKE OK`.
4. Write `backend/tests/test_contracts.py` validating every file in `contracts/api-examples/` and verifying `extra="forbid"` rejects unknown keys and float paise fail validation.
5. Scaffold `frontend/` with `npm create vite@latest frontend -- --template react-ts`, install `tailwindcss @tailwindcss/vite lucide-react`, configure `vite.config.ts` with `tailwindcss()`, and set `frontend/src/index.css` to `@import "tailwindcss";`.

## Interfaces

- Provide: `backend/gstfirm/contracts.py` (§1.1), `contracts/api-examples/*.json` (§2), stub `run_monthly_close` (§1.4).

## Test scenarios

- [ ] Every JSON file in `contracts/api-examples/` parses cleanly with its matching Pydantic model in `contracts.py`.
- [ ] Passing an unknown key into `DiagnoserOutput` or `AuditorOutput` raises `ValidationError`.
- [ ] `backend/scripts/smoke.py` runs offline and prints `SMOKE OK`.
- [ ] `cd frontend; npm run build` succeeds with zero TypeScript errors and zero `tailwind.config.*` files.

## Verify

```powershell
pytest backend/tests/test_contracts.py -q
python backend/scripts/smoke.py
cd frontend; npm run build; cd ..
```

## Done checklist

- [ ] All tests and frontend build green.
- [ ] `AGENTS.md`, `.agents/rules/`, `TEAMS/`, `scripts/check_repo.py` all committed.
- [ ] Pushed to `main` so TEAM-2 and TEAM-3 can clone and branch.

## When finished

1. Run the verify command above.
2. If it fails, fix and re-run (up to 3 tries).
3. When it passes (Prework ONLY): `git add -A`, `git commit -m "team-1: U1 scaffold contracts examples and react v4 base"`, `git push -u origin main`.
4. Immediately switch to your working branch: `git checkout -b team-1/work`.
5. Print a 3-line summary: what was built, verify result, and confirm `main` is ready for TEAM-2 and TEAM-3 to clone.

