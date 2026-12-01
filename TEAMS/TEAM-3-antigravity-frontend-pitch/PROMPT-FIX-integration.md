Paste this whole file into your agent (or @-mention it). Team 3, integration fix.

# TEAM-3 · Integration fix (template)

Fill in the two placeholders, then paste.

## Failure

Integration failed with: `<paste the error, console traceback, or broken UI flow>`.

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`
- `TEAMS/CONTRACTS.md` section `<section, e.g. §2.2 or §2.3>`
- `TEAMS/TEAM-3-antigravity-frontend-pitch/START-HERE.md`

## Process

Plan first, list files, and stop for review before editing. Edit only owned paths (`frontend/`, `docs/pitch/`).

## Approach

1. Reproduce with the exact failing command inside TEAM-3 paths.
2. Reproduce the exact UI/API error in browser DevTools (`:5173` -> `:8000`).
3. If FastAPI is returning the wrong JSON shape or missing CORS header, print a `[CROSS-LANE REQUEST]` for TEAM-1 and STOP—do not edit `backend/`.
4. Fix cleanly inside `frontend/src/` and confirm `npm run build` passes.

## Verify

```powershell
cd frontend; npm run build; cd ..
python scripts/check_repo.py --role p3
```

## When finished

1. Run verify above (up to 3 tries).
2. `git add -A`, `git commit -m "team-3: fix <short summary>"`, `git push -u origin team-3/work`.
3. Print a 3-line summary: root cause, build result, and any known gap.

