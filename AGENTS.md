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
2. `.agents/rules/agent-rules.md` — 3-person lane boundaries, frozen contracts, anti-pollution protocol, and verification gates.
3. `.agents/references/MASTER_SPEC.md` — Exact Pydantic schemas, SQLite DDL, 20-invoice ground truth, HTTP routes, and eval formulas (note: frontend section uses React + Vite + TS on port `5173`, overriding any older Streamlit notes).

## 3. 3-Person Exclusive Lane Map (NEVER CROSS LANES)
Every AI session MUST state its active role (`P1`, `P2`, or `P3`) and exact target file paths BEFORE editing.

| Role | Git Branch | EXCLUSIVE Write Access | STRICTLY READ-ONLY |
|---|---|---|---|
| **P1 (Backend & Rules)** | `feat/p1-backend-rules` | `backend/main.py`, `backend/db/`, `backend/rules/`, `data/`, `tests/test_rules.py` | `backend/agents/`, `evals/`, `frontend/`, `docs/pitch/` |
| **P2 (Agents & Evals)** | `feat/p2-agents-evals` | `backend/agents/`, `evals/`, `tests/test_agents.py` | `backend/main.py`, `backend/db/`, `backend/rules/`, `data/`, `frontend/`, `docs/pitch/` |
| **P3 (React UI & Pitch)** | `feat/p3-frontend-docs` | `frontend/`, `README.md`, `docs/pitch/` | `backend/`, `data/`, `evals/` |

## 4. Exact Run & Verification Commands (From Repo Root)
- **Backend Dev Server:** `uvicorn backend.main:app --reload --port 8000`
- **React Dev Server:** `cd frontend && npm run dev` (serves `http://localhost:5173`)
- **Generate 20-Invoice Dataset (P1):** `python data/generate_dataset.py`
- **Backend Unit Tests (P1):** `pytest tests/test_rules.py -q`
- **Agent Unit Tests Offline (P2):** `MOCK_LLM=true pytest tests/test_agents.py -q`
- **Full 20-Invoice Eval Benchmark (P2):** `python evals/run_eval.py`
- **React Typecheck & Build (P3):** `cd frontend && npm run build`
- **Mandatory Gate Before EVERY Commit (ALL):** `python scripts/check_repo.py --role <p1|p2|p3>`

