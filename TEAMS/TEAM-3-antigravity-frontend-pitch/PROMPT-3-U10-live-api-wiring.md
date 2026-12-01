Paste this whole file into your agent (or @-mention it). Team 3, unit U10.

# TEAM-3 · U10 — Wire React Frontend to Live FastAPI (`:8000`) & Eval Panel

Integrate phase (Dec 2 · 11:30 AM–2:00 PM IST). Start ONLY after Wahab says "go" (`git pull origin main` first so `U3` and `U8` are on your branch).

## Read first

- `AGENTS.md`, `.agents/rules/constraints.md`
- `TEAMS/CONTRACTS.md`: §2 (exact routes, status codes, error format)
- `TEAMS/TEAM-3-antigravity-frontend-pitch/START-HERE.md`

## Process

Plan first, list the exact files, and stop for review before editing. Edit only owned paths (`frontend/`).

## Goal

Connect all 3 React tabs to live FastAPI (`http://localhost:8000`), ensure every mutation re-fetches authoritative SQLite state, handle loading/404/network errors gracefully, and verify the full end-to-end click-through live.

## Owned paths / Do not touch

- Owned: `frontend/src/api/client.ts`, `frontend/src/App.tsx`, `frontend/src/components/{IntakeTab,CAReviewTab,DossierTab}.tsx`.
- Do not touch: `backend/`, `contracts/`, `README.md`.

## Files (exact)

- `frontend/src/api/client.ts`
- `frontend/src/App.tsx`
- `frontend/src/components/IntakeTab.tsx`, `CAReviewTab.tsx`, `DossierTab.tsx`

## Approach

1. `client.ts`:
   - Default `API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000"`.
   - Implement live `fetch` calls for all 8 endpoints in `CONTRACTS.md` §2 (`checkHealth`, `runSampleClose`, `runCustomClose`, `listCloses`, `getCloseDetail`, `submitCAReview`, `revertAuditLog`, `getLatestEval`).
   - Parse FastAPI error JSON (`{"detail": "..."}`) into human-readable toast/banner messages.
2. Default app to **Live API mode** (keep a small sidebar toggle for `Offline Mock Preview` only if backend is unreachable).
3. On every mutation (`Run Sample Close`, `Approve`, `Reject`, `Override`, `Revert`), show spinner, disable action buttons during flight, update state directly from returned `CloseDetailResponse` AND refresh `listCloses()`.
4. Fetch `GET /api/evals/latest` on mount and render inside `DossierTab.tsx` (handle `404` cleanly with `"Run python backend/scripts/run_eval.py to populate benchmark"`).

## Test scenarios

- [ ] Start `uvicorn backend.gstfirm.api.main:app --port 8000` (with `MOCK_LLM=true`) and `npm run dev` (`:5173`): sidebar shows green `Backend Connected`.
- [ ] Click **"Run Monthly Close (Sample)"**: loads all 20 invoices (`10` auto-approved, `10` paused for CA review) with zero CORS or schema errors.
- [ ] Resolve `INV-16` (Sec 17(5) Diwali dinner) in Tab 2 with a note -> pending count drops from `10` to `9` and new `HUMAN_CA` row appears in Tab 3 Audit Log.
- [ ] Click **Revert** on that `HUMAN_CA` row in Tab 3 -> `INV-16` returns to `PENDING_CA_REVIEW`, pending count returns to `10`, and `REVERTED` row appends to Audit Log.
- [ ] Reload browser page -> state persists from SQLite cleanly.

## Verify

```powershell
cd frontend; npm run build; cd ..
python scripts/check_repo.py --role p3
```

## Done checklist

- [ ] Live end-to-end click-through verified against running FastAPI server.
- [ ] `npm run build` green; `check_repo.py --role p3` exits `0`.
- [ ] Committed and pushed to `team-3/work`; 3-line summary printed.

## When finished

1. Run the verify command above.
2. If it fails, fix only inside `frontend/` and re-run (up to 3 tries). If it still fails, stop and print the error.
3. When it passes: `git add -A`, then `git commit -m "team-3: U10 wire React tabs to live FastAPI and eval panel"`.
4. Then `git push -u origin team-3/work`. Never force-push. Never push to `main`.
5. Print a 3-line summary: what was built, live click-through result, and any known gap.
6. If git reports a conflict or asks for a login, stop and say so. Do not resolve it; Wahab does.

