# Complete Step-by-Step Guide (From Zero to Submission by Dec 2 Night)

> **Quick mental model for the React side:** think of `npm` as `pip`, `package.json` as `requirements.txt`, TypeScript interfaces as Java interfaces / Pydantic models, Vite as a super-fast live dev server like `uvicorn --reload`, and React components as functions that take data props and return HTML-like UI.

---

## Phase A — Repo Setup & Contract Lock (Dec 1, 5:15 – 6:45 PM IST)

1. **Create the GitHub repo (Person 1):**
   Create a public GitHub repo (e.g., `ai-gst-firm`), clone it locally, and build the exact folder tree:

   ```bash
   mkdir -p .agents/rules .agents/references scripts data backend/db backend/rules backend/agents evals tests docs/pitch
   ```

2. **Add the 4 governance files + `.gitignore` + `.env.example`:**
   - `AGENTS.md` (repo root)
   - `.agents/rules/constraints.md`
   - `.agents/rules/agent-rules.md`
   - `scripts/check_repo.py`
   - `.agents/references/MASTER_SPEC.md`
   - `.gitignore`:
     ```text
     .env
     __pycache__/
     .venv/
     *.db
     *.db-wal
     *.db-shm
     frontend/node_modules/
     frontend/dist/
     ```
   - `.env.example`:
     ```text
     GEMINI_API_KEY=your_key_here
     MOCK_LLM=true
     USE_STUB_AGENTS=false
     ```

3. **Scaffold the React + Vite + Tailwind CSS v4 app cleanly (Person 1 or Person 3 — takes 2 minutes):**
   Make sure Node.js 20+ is installed (`node -v`), then run from repo root:

   ```bash
   npm create vite@latest frontend -- --template react-ts
   cd frontend
   npm install
   npm install tailwindcss @tailwindcss/vite lucide-react
   ```

   Open `frontend/vite.config.ts` and register the Tailwind v4 plugin:

   ```ts
   import { defineConfig } from 'vite'
   import react from '@vitejs/plugin-react'
   import tailwindcss from '@tailwindcss/vite'

   export default defineConfig({
     plugins: [react(), tailwindcss()],
   })
   ```

   Open `frontend/src/index.css` and replace its contents with a single line:

   ```css
   @import "tailwindcss";
   ```

   Verify React boots cleanly: run `npm run dev` inside `frontend/` and open `http://localhost:5173`. Press `Ctrl+C` to stop, then `cd ..`.

4. **Lock `backend/schemas.py` & `requirements.txt` (Person 1, by 6:45 PM IST):**
   - Keep `fastapi`, `uvicorn`, `pydantic`, `python-dotenv`, `pytest`, `requests`, and your chosen LLM SDK (e.g., `google-genai`) in `requirements.txt` (no `streamlit`).
   - Create `backend/schemas.py` matching Section 2 of `MASTER_SPEC.md`.
   - Push the clean baseline to `main`:
     ```bash
     git add .
     git commit -m "[SETUP] initialize repo, AGENTS.md, constraints, agent-rules, React Vite v4, and frozen schemas"
     git push -u origin main
     ```

5. **All 3 teammates clone/pull `main` and create their exclusive branches:**
   - **Person 1:** `git checkout -b feat/p1-backend-rules`
   - **Person 2:** `git checkout -b feat/p2-agents-evals`
   - **Person 3:** `git checkout -b feat/p3-frontend-docs`

---

## Phase B — Parallel Core Build (Dec 1, 7:00 – 11:30 PM IST)

Everyone works simultaneously in separate folders—zero merge conflicts:

- **Person 1 (`feat/p1-backend-rules`):**
  - Build `backend/rules/gst_validator.py` (GSTIN regex + Mod-36 check digit + state split + integer-paise arithmetic).
  - Build `data/generate_dataset.py` using that exact checksum helper to generate the 20 labeled synthetic invoices (`INV-01`–`INV-20`) + `ground_truth.json`.
  - Build `backend/rules/matcher.py` (exact GSTR-2B matching + `₹50,000` single cap + `₹25,000` org-wide cap) and `backend/db/database.py` (SQLite WAL + `DB_LOCK` + append-only `audit_logs` + revert helper).
  - Run: `pytest tests/test_rules.py -q && python scripts/check_repo.py --role p1`

- **Person 2 (`feat/p2-agents-evals`):**
  - Build `backend/agents/llm_client.py` (Strict Structured Outputs + 2-retry Pydantic validation guard + `MOCK_LLM=true` offline mode + token/paise cost tracker).
  - Build `backend/agents/diagnoser.py` (Agent 1: fuzzy invoice matching, Section 17(5) blocked-ITC detection, supplier grouping & chase email drafting) and `backend/agents/auditor.py` (Agent 2: raw-data quote verification + disagreement flag).
  - Build `backend/agents/pipeline.py` with the deterministic Python tie-breaker that forces `PENDING_CA_REVIEW` on any hard cap, fuzzy match, blocked ITC, or Auditor disagreement.
  - Run: `MOCK_LLM=true pytest tests/test_agents.py -q && python scripts/check_repo.py --role p2`

- **Person 3 (`feat/p3-frontend-docs`):**
  - Create `frontend/src/types/api.ts` mirroring `backend/schemas.py` verbatim.
  - Create `frontend/src/utils/formatters.ts` (`formatINR(paise)` converting `5000000` -> `₹50,000.00`) and `frontend/src/data/mockClose.ts` (sample JSON matching FastAPI output so you can build the full UI tonight without waiting for P1).
  - Build `frontend/src/api/client.ts` and the 3 clean Tailwind tabs (`IntakeTab.tsx`, `CAReviewTab.tsx`, `DossierTab.tsx`) wired inside `App.tsx`.
  - Run: `cd frontend && npm run build && cd .. && python scripts/check_repo.py --role p3`

- **11:30 PM Sync Merge #1:** All 3 push their branches, run `check_repo.py`, and merge cleanly into `main`.

---

## Phase C — Wire End-to-End, Eval & Code Freeze (Dec 2, 9:00 AM – 4:00 PM IST)

- **9:00 AM – 1:00 PM (Full-Stack Wiring):**
  - **Person 1:** Wire `backend/main.py` endpoints with CORS for `http://localhost:5173`, connect `run_agent_pipeline`, and test every route via FastAPI Swagger docs (`http://localhost:8000/docs`).
  - **Person 2:** Build and run `evals/run_eval.py` against all 20 synthetic invoices using the real LLM API (`MOCK_LLM=false`).
  - **Person 3:** Flip React from mock preview to live `http://localhost:8000` API calls. Test full click-through: Run Sample Close -> Inspect Flagged Sec 17(5) & Over-Cap Cards -> Approve/Reject/Override -> Check GSTR-3B Summary & Supplier Chase Email -> Click Revert in Audit Log.

- **1:00 PM – 4:00 PM (Tune Evals & Polish):**
  - **Person 1:** Test a fresh setup from scratch (`pip install -r requirements.txt`, start `uvicorn`, start `npm run dev`) to guarantee zero missing imports or CORS bugs.
  - **Person 2:** Tune Diagnoser/Auditor prompts until `evals/latest_report.json` hits 90%+ bucket accuracy, 100% blocked-ITC recall, and `0 / 20` hard-cap violations.
  - **Person 3:** Polish React spacing/badges and build Slides 1–6 of the 8-slide PPT in Canva/Google Slides.

- **4:00 PM IST — HARD CODE FREEZE:** Stop adding features. Only bugfixes allowed after 4:00 PM.

---

## Phase D — Demo Video, PPT & Lock-In (Dec 2, 4:00 – 11:00 PM IST)

- **4:00 PM – 7:30 PM (Evidence & Visuals):**
  - Drop final real numbers from `evals/latest_report.json` into `README.md` and Slide 7 (Evidence).
  - Take 3 crisp React UI screenshots (Intake buckets, CA Review card catching Diwali dinner / `₹88,500` over-cap bill, Final GSTR-3B Dossier + Revert audit log) for Slide 6.
  - Record a tight 2–3 minute Demo Video showing the live React + FastAPI run, one CA override, one audit-log rollback, and your terminal eval output.

- **8:00 PM – 10:30 PM (Team Audit & Walkthrough):**
  - Run a final `python scripts/check_repo.py` check, verify `.env` is NOT committed, and check `README.md` has exact 2-terminal startup steps (`uvicorn` + `npm run dev`).

