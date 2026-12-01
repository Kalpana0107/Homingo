Paste this whole file into your agent (or @-mention it). Team 1, unit U3.

# TEAM-1 · U3 — SQLite WAL State, Append-Only Rollback & FastAPI Endpoints

Build phase (Dec 1 · 9:30–11:30 PM IST). Depends on U2.

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`, `.agents/rules/agent-rules.md`
- `TEAMS/CONTRACTS.md`: §1.1, §1.4, §2 (all HTTP routes & shapes)
- `TEAMS/TEAM-1-antigravity-core-integrator/START-HERE.md`

## Process

Plan first, list the exact files, and stop for review before editing. Edit only owned paths.

## Goal

Build thread-safe SQLite persistence (`monthly_closes`, `invoices`, `audit_logs`) with append-only 1-click rollback and expose all 8 FastAPI HTTP endpoints on `:8000` with strict CORS for React (`:5173`).

## Owned paths / Do not touch

- Owned: `backend/gstfirm/db/database.py`, `backend/gstfirm/api/main.py`, `backend/tests/test_db_api.py`.
- Do not touch: `backend/gstfirm/agents/`, `backend/scripts/run_eval.py`, `frontend/`, `docs/pitch/`.

## Files (exact)

- `backend/gstfirm/db/database.py`
- `backend/gstfirm/api/main.py`
- `backend/tests/test_db_api.py`

## Approach

1. `database.py`:
   - Initialize SQLite (`backend/data/gst_firm.db` by default, overrideable via `DB_PATH` env var for tests) with `PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;`.
   - Guard all writes with module-level `DB_LOCK = threading.Lock()`.
   - Tables: `monthly_closes`, `invoices`, `audit_logs` (immutable; store `previous_snapshot_json` and `new_snapshot_json`).
   - Implement `save_close`, `list_closes`, `get_close_detail`, `apply_ca_review(close_id, invoice_id, req)` (recomputes `GSTR3BSummary` via `build_gstr3b_summary`, flips close status to `"CLOSED"` when `pending_ca_review_count == 0`, appends `HUMAN_CA` audit row), and `revert_audit_log(close_id, log_id)` (restores `previous_snapshot_json`, recomputes summary/status, appends `"REVERTED"` audit row; returns `400` if `previous_snapshot_json` is null; NEVER deletes any row in `audit_logs`).
2. `api/main.py`:
   - Add `CORSMiddleware` allowing `["http://localhost:5173", "http://127.0.0.1:5173"]`, `allow_methods=["*"]`, `allow_headers=["*"]`.
   - Implement all 8 routes from `TEAMS/CONTRACTS.md` §2:
     - `GET /api/health`
     - `POST /api/closes/sample` (loads `backend/data/sample_*.json`, calls `run_monthly_close`, persists via `save_close`)
     - `POST /api/closes`
     - `GET /api/closes`
     - `GET /api/closes/{close_id}`
     - `POST /api/closes/{close_id}/review/{invoice_id}`
     - `POST /api/closes/{close_id}/revert/{log_id}`
     - `GET /api/evals/latest` (reads `backend/data/evals/latest_report.json` or returns `404` with `{"detail": "No eval report found yet"}`).

## Interfaces

- Provide (§2): all 8 FastAPI endpoints on `http://localhost:8000`.
- Consume: `contracts.py`, `rules/summary.py`, `pipeline.run_monthly_close` (stub until U8).

## Test scenarios

- [ ] `GET /api/health` returns `200` with `ok: true`.
- [ ] `POST /api/closes/sample` saves to temp SQLite DB and `GET /api/closes/{close_id}` returns identical `CloseDetailResponse`.
- [ ] `POST /api/closes/{close_id}/review/{invoice_id}` rejects `ca_note` shorter than 3 chars (`422`), updates invoice status, updates `summary`, and appends a `HUMAN_CA` audit row with non-null `previous_snapshot_json`.
- [ ] **HG3 (Append-Only Rollback):** Calling `POST /api/closes/{close_id}/revert/{log_id}` restores the invoice to `PENDING_CA_REVIEW`, increases `audit_logs` row count by `+1` (zero rows deleted), and appends `action="REVERTED"`.
- [ ] Reverting an initial log with `previous_snapshot_json=null` returns `400`.
- [ ] CORS preflight from `http://localhost:5173` succeeds.

## Verify

```powershell
pytest backend/tests/test_db_api.py -q
python scripts/check_repo.py --role p1
```

## Done checklist

- [ ] All 6 test scenarios pass using FastAPI TestClient against a temporary SQLite file.
- [ ] `python scripts/check_repo.py --role p1` exits `0`.
- [ ] Committed and pushed to `team-1/work`; 3-line summary printed.

## When finished

1. Run the verify command above.
2. If it fails, fix only inside owned paths and re-run (up to 3 tries). If it still fails, stop and print the error.
3. When it passes: `git add -A`, then `git commit -m "team-1: U3 sqlite WAL state rollback and FastAPI routes"`.
4. Then `git push -u origin team-1/work`. Never force-push. Never push to `main`.
5. Print a 3-line summary: what was built, test result, and any known gap.
6. If git reports a conflict or asks for a login, stop and say so.

