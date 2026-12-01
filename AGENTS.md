# AGENTS.md — AI-Native Accounting & GST Firm (Homingo Edition 01 · Track A2)

## 1. Project Identity & Locked Stack
We are building an end-to-end **AI Accounting & GST Monthly Close Firm** for Indian SMBs (Synthetic Client: `BharatCraft Components Pvt Ltd`, GSTIN `27AABCB1234F1Z5`, Period `2026-11`).
- **Hard Code Freeze:** 2 Dec 2026, 4:00 PM IST. **Final Wrap (Demo + PPT):** 2 Dec 2026, 11:00 PM IST.
- **Backend Stack (LOCKED):** Python 3.11+, FastAPI (`http://localhost:8000`), SQLite (WAL mode + `DB_LOCK`), Pydantic v2 (`extra="forbid"`).
- **Frontend Stack (LOCKED):** React + Vite + TypeScript + Tailwind CSS v4 (`http://localhost:5173`), calling FastAPI over HTTP `fetch`.
- **Pipeline (LOCKED):** `JSON/CSV Intake` -> `Deterministic Python GST Engine` -> `Agent 1: Exception Diagnoser` -> `Agent 2: Independent Auditor` -> `React CA Partner Queue / Final GSTR-3B Dossier`.

## 2. Mandatory Rule Files (READ BEFORE EVERY EDIT)
Before writing or modifying ANY file, you MUST read:
1. `.agents/rules/constraints.md` — Hard technical, GST, React/Tailwind v4, security, and scope limits.
2. `.agents/rules/agent-rules.md` — 3-team lane boundaries, frozen contracts, anti-pollution protocol, and verification gates.
3. `TEAMS/CONTRACTS.md` (and `.agents/references/MASTER_SPEC.md`) — Exact Pydantic schemas, HTTP `/api/*` routes, `backend/gstfirm/` interfaces, 20-invoice ground truth, and eval formulas.

## 3. 3-Team Exclusive Lane Map (NEVER CROSS LANES)
Every AI session MUST state its active role (`P1`, `P2`, or `P3`) and exact target file paths BEFORE editing.

| Role | Git Branch | EXCLUSIVE Write Access | STRICTLY READ-ONLY |
|---|---|---|---|
| **P1 / TEAM-1 (Core & Integrator)** | `team-1/work` | `backend/gstfirm/{contracts.py,pipeline.py,rules/,db/,api/}`, `backend/scripts/{generate_dataset.py,smoke.py}`, `backend/data/{sample_*,ground_truth.json}`, `backend/tests/{test_contracts,test_rules,test_db_api,test_pipeline}.py`, `contracts/`, `README.md` | `backend/gstfirm/agents/`, `backend/scripts/run_eval.py`, `backend/data/evals/`, `frontend/` (post-`U1`), `docs/pitch/` |
| **P2 / TEAM-2 (Agents & Evals)** | `team-2/work` | `backend/gstfirm/agents/`, `backend/scripts/run_eval.py`, `backend/data/evals/`, `backend/tests/{test_agents,test_eval}.py` | `backend/gstfirm/{contracts,pipeline,rules/,db/,api/}`, `backend/data/{sample_*,ground_truth.json}`, `frontend/`, `docs/pitch/`, `README.md` |
| **P3 / TEAM-3 (React UI & Pitch)** | `team-3/work` | `frontend/`, `docs/pitch/` | `backend/`, `contracts/`, `TEAMS/`, `README.md` |

## 4. Exact Run & Verification Commands (From Repo Root)
- **Backend Dev Server:** `uvicorn backend.gstfirm.api.main:app --reload --port 8000`
- **React Dev Server:** `cd frontend && npm run dev` (serves `http://localhost:5173`)
- **Generate 20-Invoice Dataset (P1):** `python backend/scripts/generate_dataset.py`
- **Backend Unit Tests (P1):** `MOCK_LLM=true pytest backend/tests/test_contracts.py backend/tests/test_rules.py backend/tests/test_db_api.py backend/tests/test_pipeline.py -q`
- **Agent Unit Tests Offline (P2):** `MOCK_LLM=true pytest backend/tests/test_agents.py backend/tests/test_eval.py -q`
- **Full 20-Invoice Eval Benchmark (P2):** `python backend/scripts/run_eval.py`
- **React Typecheck & Build (P3):** `cd frontend && npm run build`
- **Mandatory Gate Before EVERY Commit (ALL):** `python scripts/check_repo.py --role <p1|p2|p3>`
