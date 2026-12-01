# Team Prompts — 3-Division Parallel Execution (`TEAMS/`)

The full, unit-by-unit prompt pack (with `START-HERE.md`, frozen contracts, test scenarios, and verification gates) lives in [TEAMS/README.md](../TEAMS/README.md) and [TEAMS/CONTRACTS.md](../TEAMS/CONTRACTS.md):

- **TEAM-1 (Core & Integrator · `team-1/work`):** [TEAMS/TEAM-1-antigravity-core-integrator/START-HERE.md](../TEAMS/TEAM-1-antigravity-core-integrator/START-HERE.md)
  - `U1` Prework scaffold & frozen contracts (`backend/gstfirm/contracts.py`, `contracts/api-examples/`, Vite + Tailwind v4 base)
  - `U2` Deterministic GST rules & 20-invoice dataset
  - `U3` SQLite WAL + append-only rollback + FastAPI `/api/*`
  - `U8` End-to-end pipeline orchestrator wiring
  - `U11` Integration hardening & `README.md`
- **TEAM-2 (AI Agents & Evals · `team-2/work`):** [TEAMS/TEAM-2-antigravity-agents-evals/START-HERE.md](../TEAMS/TEAM-2-antigravity-agents-evals/START-HERE.md)
  - `U4` Structured LLM client (`MOCK_LLM` + retries) & Agent 1 (Diagnoser)
  - `U5` Agent 2 (Auditor), deterministic tie-breaker & `run_agent_pipeline`
  - `U9` 20-invoice Evidence Benchmark (`backend/scripts/run_eval.py` -> `backend/data/evals/latest_report.json`)
- **TEAM-3 (React Frontend & Pitch · `team-3/work`):** [TEAMS/TEAM-3-antigravity-frontend-pitch/START-HERE.md](../TEAMS/TEAM-3-antigravity-frontend-pitch/START-HERE.md)
  - `U6` TypeScript API types, INR formatter, App shell & Tab 1 (Intake) on mocks
  - `U7` Tab 2 (CA Partner Queue) & Tab 3 (GSTR-3B Dossier + Audit Rollback) on mocks
  - `U10` Live FastAPI `:8000` wiring & Eval panel
  - `U12` 8-slide PPT copy & 2.5-min Demo Video script (`docs/pitch/`)
