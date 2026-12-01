# TEAM-1 — Core Engine, Database, API & Integrator

Tool: Google Antigravity. Open a fresh Antigravity session for each unit prompt below so context stays sharp.

## Integrator checklist (you are the merger; TEAM-2/3 only copy and paste)
TEAM-2 and TEAM-3 never open PRs and never resolve conflicts. Their agents commit and push `team-N/work`; you do the rest.
1. Add both teammates as GitHub collaborators (`Settings > Collaborators > Add people`). Collect their GitHub usernames first.
2. Before anyone clones: `main` on GitHub MUST already contain `AGENTS.md`, `.agents/rules/`, `scripts/check_repo.py`, `TEAMS/`, the `U1` backend scaffold (`contracts.py`, `contracts/api-examples/`), and the bare Vite + React + Tailwind v4 `frontend/` skeleton.
3. As pushes arrive, open one PR per team branch: `gh pr create --base main --head team-N/work --fill` (later pushes update the same PR).
4. Run the Verification Contract on each PR (`pytest backend/tests -q`, `cd frontend; npm run build`, `python scripts/check_repo.py --role <p1|p2|p3>`), then merge.
5. If a branch conflicts with `main`, resolve it yourself (`git checkout team-N/work; git merge origin/main`, resolve, push). Teammates never rebase or resolve conflicts.
6. After merging `U2`–`U7`, tell TEAM-2 "go" for `PROMPT-3-U9` and TEAM-3 "go" for `PROMPT-3-U10`. Their agents run `git pull origin main` first.

## Mission
Build the deterministic backbone and glue everything together: frozen Pydantic contracts + example payloads (`U1`), deterministic GSTIN/math/exact-2B/cap rules + 20-invoice synthetic generator (`U2`), SQLite WAL state + append-only rollback + FastAPI routes (`U3`), real end-to-end pipeline wiring (`U8`), and offline/live demo hardening + `README.md` (`U11`).

## Your units

| U-ID | Title | When (IST) | Depends on |
|---|---|---|---|
| `U1` | Repo scaffold + frozen contracts + examples + React v4 base | Prework (Dec 1 · 5:30–7:00 PM) | — |
| `U2` | Deterministic GST rules + 20-invoice labeled dataset | Build (Dec 1 · 7:00–9:30 PM) | `U1` |
| `U3` | SQLite WAL DB + append-only rollback + FastAPI API | Build (Dec 1 · 9:30–11:30 PM) | `U2` |
| `U8` | Real pipeline orchestrator wiring (`rules` + `agents` + `db`) | Integrate (Dec 2 · 9:00–11:30 AM) | `U2`, `U3`, `U4`, `U5` |
| `U11` | Integration hardening, offline rehearsal, `README.md` | Freeze/Demo (Dec 2 · 2:00–4:00 PM) | `U8`, `U9`, `U10` |

## Owned paths
- `backend/gstfirm/{__init__.py,contracts.py,pipeline.py}`
- `backend/gstfirm/rules/` (`gstin.py`, `matcher.py`, `summary.py`)
- `backend/gstfirm/db/` (`database.py`)
- `backend/gstfirm/api/` (`main.py`)
- `backend/scripts/{generate_dataset.py,smoke.py}`
- `backend/data/{sample_purchase_register.json,sample_gstr2b.json,ground_truth.json}`
- `backend/tests/{test_contracts.py,test_rules.py,test_db_api.py,test_pipeline.py}`
- `contracts/api-examples/`, `requirements.txt`, `.gitignore`, `.env.example`, `README.md`, `AGENTS.md`, `.agents/`, `TEAMS/`, `scripts/check_repo.py`

## Do not touch
- `backend/gstfirm/agents/`, `backend/scripts/run_eval.py`, `backend/data/evals/`, `backend/tests/{test_agents.py,test_eval.py}` (TEAM-2).
- `frontend/`, `docs/pitch/` (TEAM-3 — except bare Vite scaffold during `U1` prework).
- If another team's module breaks during integration, send them the error via their `PROMPT-FIX-integration.md` (or patch in a separate commit `fix(team-N): ...` only if they are unavailable).

## Setup (do once)

```powershell
git checkout -b team-1/work
$env:PYTHONUTF8="1"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Prompts (run in order)
Type `@TEAMS/TEAM-1-antigravity-core-integrator/PROMPT-1-U1-scaffold-contracts.md` (or paste).

| Prompt file | Unit | When to run |
|---|---|---|
| [PROMPT-1-U1-scaffold-contracts.md](PROMPT-1-U1-scaffold-contracts.md) | `U1` | Prework (push directly to `main` before teammates clone) |
| [PROMPT-2-U2-gst-rules-dataset.md](PROMPT-2-U2-gst-rules-dataset.md) | `U2` | Dec 1 · 7:00 PM |
| [PROMPT-3-U3-sqlite-api.md](PROMPT-3-U3-sqlite-api.md) | `U3` | After `U2` |
| [PROMPT-4-U8-pipeline-wiring.md](PROMPT-4-U8-pipeline-wiring.md) | `U8` | Dec 2 · 9:00 AM (after `U3`, `U4`, `U5` merged to `main`) |
| [PROMPT-5-U11-integration-demo.md](PROMPT-5-U11-integration-demo.md) | `U11` | Dec 2 · 2:00 PM (after `U8`, `U9`, `U10` merged) |
| [PROMPT-FIX-integration.md](PROMPT-FIX-integration.md) | any | When an integration failure appears |

## How to verify

```powershell
$env:MOCK_LLM="true"; pytest backend/tests/test_contracts.py backend/tests/test_rules.py backend/tests/test_db_api.py backend/tests/test_pipeline.py -q
python backend/scripts/smoke.py
python scripts/check_repo.py --role p1
```

## Pitfalls
- **Float contamination:** Every money column/field MUST be `int` paise. Never divide by `100` inside rules.
- **GSTIN checksum mismatch:** Use the exact same `compute_gstin_check_digit` helper inside `generate_dataset.py` and `gstin.py` so `INV-01..14,16..20` pass and only `INV-15` fails.
- **SQLite lock errors:** Enable WAL mode + `busy_timeout = 5000` + `DB_LOCK = threading.Lock()` around every write. Process invoices sequentially.
- **CORS:** Explicitly allow `http://localhost:5173` and `http://127.0.0.1:5173` in FastAPI `CORSMiddleware`.

