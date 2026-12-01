# Complete Step-by-Step Guide (From Zero to Submission by Dec 2 Night)

> **Quick mental model for the React side:** think of `npm` as `pip`, `package.json` as `requirements.txt`, TypeScript interfaces as Java interfaces / Pydantic models, Vite as a super-fast live dev server like `uvicorn --reload`, and React components as functions that take data props and return HTML-like UI.

For unit-by-unit copy-paste prompts and exact file contracts, see [TEAMS/README.md](../TEAMS/README.md) and [TEAMS/CONTRACTS.md](../TEAMS/CONTRACTS.md).

---

## Phase A — Prework: Repo Setup & Contract Lock (`U1`, Dec 1 · 5:30 – 7:00 PM IST)

1. **Governance & Contracts (`main`):**
   - `AGENTS.md`, `.agents/rules/constraints.md`, `.agents/rules/agent-rules.md`, `.agents/references/MASTER_SPEC.md`, `scripts/check_repo.py`, `TEAMS/`, `.gitignore`, `.env.example`.
2. **Backend Contracts & Examples (TEAM-1 `U1`):**
   - Create `requirements.txt` (`fastapi`, `uvicorn`, `pydantic`, `python-dotenv`, `pytest`, `requests`, `httpx`, `google-genai`).
   - Create `backend/gstfirm/contracts.py` mirroring `TEAMS/CONTRACTS.md` verbatim (`extra="forbid"`, integer `*_paise`).
   - Create `contracts/api-examples/*.json` fixtures and stub `backend/gstfirm/pipeline.py` + `backend/scripts/smoke.py`.
3. **Scaffold React + Vite + Tailwind CSS v4 (`frontend/`):**
   ```bash
   npm create vite@latest frontend -- --template react-ts
   cd frontend
   npm install
   npm install tailwindcss @tailwindcss/vite lucide-react
   ```
   Register `tailwindcss()` in `frontend/vite.config.ts` and set `frontend/src/index.css` to `@import "tailwindcss";`.
4. **Push `main` and branch:**
   - TEAM-1 (`team-1/work`), TEAM-2 (`team-2/work`), TEAM-3 (`team-3/work`).

---

## Phase B — Parallel Core Build (`U2`–`U7`, Dec 1 · 7:00 – 11:30 PM IST)

- **TEAM-1 (`team-1/work`):**
  - `U2`: `backend/gstfirm/rules/{gstin.py,matcher.py,summary.py}`, `backend/scripts/generate_dataset.py` -> `backend/data/{sample_purchase_register.json,sample_gstr2b.json,ground_truth.json}`, `backend/tests/test_rules.py`.
  - `U3`: `backend/gstfirm/db/database.py` (SQLite WAL + `DB_LOCK` + append-only `audit_logs` + revert), `backend/gstfirm/api/main.py` (`/api/*` routes + CORS `:5173`), `backend/tests/test_db_api.py`.
- **TEAM-2 (`team-2/work`):**
  - `U4`: `backend/gstfirm/agents/llm_client.py` (2-retry Pydantic guard + `MOCK_LLM=true`), `backend/gstfirm/agents/diagnoser.py`.
  - `U5`: `backend/gstfirm/agents/auditor.py`, `backend/gstfirm/agents/pipeline.py` (`run_agent_pipeline` + Python tie-breaker + consolidated supplier chase emails), `backend/tests/test_agents.py`.
- **TEAM-3 (`team-3/work`):**
  - `U6`: `frontend/src/types/api.ts`, `utils/formatters.ts`, `mocks/mockData.ts`, `api/client.ts`, `components/IntakeTab.tsx`, `App.tsx`.
  - `U7`: `frontend/src/components/CAReviewTab.tsx`, `frontend/src/components/DossierTab.tsx`, wired into `App.tsx`.

---

## Phase C — Integration, Evals & Hard Code Freeze (`U8`–`U11`, Dec 2 · 9:00 AM – 4:00 PM IST)

- **TEAM-1 (`U8`):** Merge `U2`–`U7`, wire real `backend/gstfirm/pipeline.py` (`rules` + `agents` + `db`), verify `POST /api/closes/sample`, then notify TEAM-2 & TEAM-3 `"go"`.
- **TEAM-2 (`U9`):** Pull `main`, run `python backend/scripts/run_eval.py` against all 20 synthetic invoices (`MOCK_LLM=false`), tune prompts until `>= 90%` bucket accuracy, `100%` Sec 17(5) recall, and `0 / 20` hard-cap violations, commit `backend/data/evals/latest_report.json`.
- **TEAM-3 (`U10`):** Pull `main`, switch React default to live `http://localhost:8000` API calls and test full click-through (Sample Close -> CA Review -> GSTR-3B Dossier -> Audit Log Revert).
- **TEAM-1 (`U11`):** Offline/live smoke rehearsal + judge-ready `README.md` with verbatim numbers from `latest_report.json`.
- **4:00 PM IST — HARD CODE FREEZE.**

---

## Phase D — Demo Video, 8-Slide PPT & Final Lock (`U12`, Dec 2 · 4:00 – 11:00 PM IST)

- **TEAM-3 (`U12`):** Populate `docs/pitch/slides_outline.md` (with verbatim eval table + 3 React screenshots) and `docs/pitch/demo_script.md` (2.5-minute flow), build Canva/Google Slides deck, record demo video.
- **Final Check:** Run `python scripts/check_repo.py --role <p1|p2|p3>`, confirm `.env` is NOT committed, and verify 2-terminal startup (`uvicorn backend.gstfirm.api.main:app --reload --port 8000` + `cd frontend && npm run dev`).
