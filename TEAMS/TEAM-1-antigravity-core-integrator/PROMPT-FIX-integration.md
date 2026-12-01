Paste this whole file into your agent (or @-mention it). Team 1, integration fix.

# TEAM-1 · Integration fix (template)

Fill in the two placeholders, then paste.

## Failure

Integration with TEAM-X failed with: `<paste the error, failing test name and command>`.

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`
- `TEAMS/CONTRACTS.md` section `<section, e.g. §1.2 or §2.2>`
- `TEAMS/TEAM-1-antigravity-core-integrator/START-HERE.md`
- The failing test and file named in the error

## Process

Plan first, list files, and stop for review before editing. Edit only owned paths.

## Owned paths / Do not touch

- Owned: `backend/gstfirm/{contracts.py,pipeline.py}`, `rules/`, `db/`, `api/`, `backend/scripts/{generate_dataset.py,smoke.py}`, `contracts/`, `TEAMS/`, TEAM-1 tests.
- Do not touch: `backend/gstfirm/agents/`, `backend/scripts/run_eval.py`, `frontend/`, `docs/pitch/`.

## Approach

1. Reproduce with the exact failing command; identify root cause (TEAM-1 code, TEAM-2/3 code, or contract mismatch).
2. If contract is wrong: update `TEAMS/CONTRACTS.md`, `contracts.py`, and `contracts/api-examples/` together in one commit and announce in team chat.
3. If the bug is in TEAM-2 or TEAM-3, print the exact fix request for their `PROMPT-FIX-integration.md` and stop.
4. Add 1 regression test covering the bug.

## Verify

```powershell
$env:MOCK_LLM="true"; pytest backend/tests -q
python scripts/check_repo.py --role p1
```

## When finished

1. Run verify above (up to 3 tries).
2. `git add -A`, `git commit -m "team-1: fix <short summary>"`, `git push -u origin team-1/work`.
3. Print a 3-line summary: root cause, test result, and any known gap.

