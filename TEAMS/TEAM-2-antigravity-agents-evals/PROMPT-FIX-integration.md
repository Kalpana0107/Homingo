Paste this whole file into your agent (or @-mention it). Team 2, integration fix.

# TEAM-2 · Integration fix (template)

Fill in the two placeholders, then paste.

## Failure

Integration failed with: `<paste the error, failing test name and command>`.

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`
- `TEAMS/CONTRACTS.md` section `<section, e.g. §1.3 or §2.4>`
- `TEAMS/TEAM-2-antigravity-agents-evals/START-HERE.md`

## Process

Plan first, list files, and stop for review before editing. Edit only owned paths (`backend/gstfirm/agents/`, `backend/scripts/run_eval.py`, `backend/tests/test_agents.py`, `backend/tests/test_eval.py`).

## Approach

1. Reproduce with the exact failing command inside TEAM-2 paths.
2. If the bug requires changing `contracts.py` or TEAM-1 code, print a `[CROSS-LANE REQUEST]` block and STOP—do not edit outside your lane.
3. Fix the bug cleanly, add 1 regression test, and verify offline (`MOCK_LLM=true`).

## Verify

```powershell
$env:MOCK_LLM="true"; pytest backend/tests/test_agents.py backend/tests/test_eval.py -q
python scripts/check_repo.py --role p2
```

## When finished

1. Run verify above (up to 3 tries).
2. `git add -A`, `git commit -m "team-2: fix <short summary>"`, `git push -u origin team-2/work`.
3. Print a 3-line summary: root cause, test result, and any known gap.

