# Team Prompts — 3-Division Parallel Execution (P1 / P2 / P3)

Copy-paste these prompts directly into each teammate's AI coding session (Google Antigravity, Cursor, Codex, or Claude Code). Every prompt enforces the mandatory **Session Start Ritual**, exclusive file lanes, and pre-commit verification gates from `AGENTS.md`, `.agents/rules/constraints.md`, and `.agents/rules/agent-rules.md`.

> **Prerequisite:** Before starting Phase B, ensure `.agents/references/MASTER_SPEC.md` has the full schemas, SQLite DDL, 20-invoice ground truth, and eval formulas populated, and `backend/schemas.py` + `requirements.txt` are locked on `main`.

---

## Prompt 0 — Phase A: Repo & Contract Lock (Run Once on `main` by P1)

```text
Read AGENTS.md, .agents/rules/constraints.md, .agents/rules/agent-rules.md, and .agents/references/MASTER_SPEC.md first.

You are completing Phase A (Repo Setup & Contract Lock) on branch `main`.
1. Scaffold the React + Vite + TypeScript + Tailwind CSS v4 app in `frontend/` using:
   - `npm create vite@latest frontend -- --template react-ts`
   - `npm install tailwindcss @tailwindcss/vite lucide-react`
   - Register `tailwindcss()` in `frontend/vite.config.ts`
   - Set `frontend/src/index.css` to `@import "tailwindcss";`
   - Do NOT create `tailwind.config.js` or `postcss.config.js`.
2. Create `requirements.txt` (fastapi, uvicorn, pydantic, python-dotenv, pytest, requests, google-genai — NO streamlit, NO langchain/langgraph/crewai/autogen).
3. Create `backend/schemas.py` matching Section 2 of `.agents/references/MASTER_SPEC.md` with Pydantic v2 `ConfigDict(extra="forbid")`, flat `DiagnoserOutput` and `AuditorOutput` models (including `"ESCALATE_TO_CA"`), and integer `*_paise` fields only (zero floats for money).
4. Verify `cd frontend && npm run build` passes cleanly, then commit and push `main` with `[SETUP] scaffold React Vite Tailwind v4 and lock backend/schemas.py`.
```

---

## Prompt 1 — Role P1: Backend, SQLite & Deterministic GST Rules (`feat/p1-backend-rules`)

```text
Read AGENTS.md, .agents/rules/constraints.md, .agents/rules/agent-rules.md, .agents/references/MASTER_SPEC.md, and backend/schemas.py.

Start with the mandatory 3-line Session Start Ritual:
1. Active Role & Branch: Role: P1 | Branch: feat/p1-backend-rules
2. Planned Files: backend/rules/gst_validator.py, backend/rules/matcher.py, backend/db/database.py, backend/main.py, data/generate_dataset.py, tests/test_rules.py
3. Contract Check: Confirm you read constraints.md and backend/schemas.py.

STRICT LANE RULE: Only write inside `backend/main.py`, `backend/db/`, `backend/rules/`, `data/`, and `tests/test_rules.py`. Never touch `backend/agents/`, `evals/`, `frontend/`, `backend/schemas.py`, or `docs/pitch/`.

Build the P1 Backend & Deterministic GST Engine:
1. `backend/rules/gst_validator.py`:
   - Pure Python ONLY (zero LLM calls).
   - 15-char GSTIN regex + state code (`01`–`38`) + Mod-36 check-digit verification helper.
   - Intra-state (`supplier_state == "27"` -> `CGST == SGST`, `IGST == 0`) vs inter-state (`supplier_state != "27"` -> `IGST >= 0`, `CGST == SGST == 0`) validation.
   - Integer-paise arithmetic check (`abs((taxable + cgst + sgst + igst) - total) <= 100` paise).
   - Duplicate `(supplier_gstin, invoice_number)` detection.
2. `data/generate_dataset.py`:
   - Reuse the exact Mod-36 checksum helper from `backend/rules/gst_validator.py` so valid synthetic GSTINs pass 100% and `INV-15` fails cleanly.
   - Generate the 20 synthetic invoices (`INV-01`–`INV-20`) for `BharatCraft Components Pvt Ltd` (`27AABCB1234F1Z5`, period `2026-11`) + `ground_truth.json` (100% synthetic data, zero real PII).
3. `backend/rules/matcher.py`:
   - Exact GSTR-2B matching within `100` paise (`₹1.00`) rounding tolerance.
   - Hard Single-Invoice Cap (`total_paise > 5_000_000` -> `OVER_SINGLE_INVOICE_CAP`).
   - Hard Org-Wide Unmatched ITC Cap (`sum(unmatched_tax_paise) > 2_500_000` -> `OVER_CLOSE_UNMATCHED_ITC_CAP`).
4. `backend/db/database.py`:
   - SQLite with `PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;`.
   - Wrap all SQLite writes in `DB_LOCK = threading.Lock()` and process invoices sequentially.
   - Append-only `audit_logs` table (never DELETE or UPDATE); rollback restores `previous_snapshot_json` onto `invoices` and inserts a `REVERTED` log entry.
5. `backend/main.py`:
   - FastAPI with exact CORS allowlist `["http://localhost:5173", "http://127.0.0.1:5173"]`.
   - Exact routes: `GET /health`, `POST /api/closes/sample`, `POST /api/closes`, `GET /api/closes`, `GET /api/closes/{close_id}`, `POST /api/closes/{close_id}/review/{invoice_id}`, `POST /api/closes/{close_id}/revert/{log_id}`, `GET /api/evals/latest`.
   - Call P2 strictly via `from backend.agents.pipeline import run_agent_pipeline` (with `USE_STUB_AGENTS=true` deterministic fallback).
6. `tests/test_rules.py`:
   - Unit tests covering GSTIN Mod-36, state split, arithmetic tolerance, duplicates, exact match, and both hard caps.

Before finishing, run and report exact output for:
`pytest tests/test_rules.py -q && python scripts/check_repo.py --role p1`
```

---

## Prompt 2 — Role P2: 2-Agent Pipeline & Evals (`feat/p2-agents-evals`)

```text
Read AGENTS.md, .agents/rules/constraints.md, .agents/rules/agent-rules.md, .agents/references/MASTER_SPEC.md, and backend/schemas.py.

Start with the mandatory 3-line Session Start Ritual:
1. Active Role & Branch: Role: P2 | Branch: feat/p2-agents-evals
2. Planned Files: backend/agents/llm_client.py, backend/agents/diagnoser.py, backend/agents/auditor.py, backend/agents/pipeline.py, evals/run_eval.py, tests/test_agents.py
3. Contract Check: Confirm you read constraints.md and backend/schemas.py.

STRICT LANE RULE: Only write inside `backend/agents/`, `evals/`, and `tests/test_agents.py`. Never touch `backend/main.py`, `backend/db/`, `backend/rules/`, `data/`, `frontend/`, `backend/schemas.py`, or `docs/pitch/`. Do NOT install or import langchain, langgraph, crewai, autogen, or llama-index.

Build the P2 2-Agent Pipeline & Eval Suite:
1. `backend/agents/llm_client.py`:
   - Plain Python + official LLM SDK (`google-genai`) + Pydantic v2. Read API key strictly via `os.getenv()`.
   - 3-layer retry guard (`SDK/JSON parse -> Pydantic validation -> business rule check`, `max_retries = 2` feeding exact `ValidationError` back).
   - On attempt 3 failure/timeout, never crash or auto-approve — return safe fallback with `needs_ca_review = True`, `final_status = "PENDING_CA_REVIEW"`, and flag `AGENT_SCHEMA_FALLBACK`.
   - Support `MOCK_LLM=true` for deterministic offline execution with zero network calls.
   - Track `llm_tokens_used`, `llm_cost_paise` (int), and `processing_time_ms` accurately.
2. `backend/agents/diagnoser.py` (Agent 1):
   - Consumes `PurchaseInvoiceInput` + `DeterministicRuleResult` (never re-implements GSTIN or cap rules).
   - Handles fuzzy invoice matching (`PROBABLE_FUZZY_MATCH`), Section 17(5) blocked-ITC detection (food/catering, personal vehicles, club/travel — even on `EXACT_MATCH`!), IMS action recommendation (`ACCEPT`, `REJECT`, `KEEP_PENDING`), and supplier root-cause grouping + chase email drafting.
   - Outputs flat `DiagnoserOutput` (`extra="forbid"`).
3. `backend/agents/auditor.py` (Agent 2):
   - Anti-drift handoff: receives raw `PurchaseInvoiceInput` JSON + `DeterministicRuleResult` JSON + `DiagnoserOutput` JSON.
   - Verifies citations against raw invoice data and flags any disagreement (`ESCALATE_TO_CA`).
   - Outputs flat `AuditorOutput` (`extra="forbid"`).
4. `backend/agents/pipeline.py`:
   - Expose ONLY one public entry function: `run_agent_pipeline(policy, invoices, gstr2b_entries, rule_results)` returning `(records, usage_dict)`.
   - Never mutate SQLite directly.
   - Linear flow: `Diagnoser -> Auditor -> Deterministic Python Tie-Breaker` (`max_hops = 1`, zero loops).
   - Tie-breaker MUST force `needs_ca_review = True` and `PENDING_CA_REVIEW` on any hard cap, `PROBABLE_FUZZY_MATCH`, Section 17(5) blocked ITC, Auditor disagreement, or `AGENT_SCHEMA_FALLBACK`.
5. `evals/run_eval.py`:
   - Runs against all 20 synthetic invoices in `data/`, writes structured results to `evals/latest_report.json`, and prints a clean Markdown table to stdout.
   - Target: 90%+ bucket accuracy, 100% blocked-ITC recall, `0 / 20` hard-cap violations.
6. `tests/test_agents.py`:
   - Offline tests (`MOCK_LLM=true`) covering Diagnoser, Auditor disagreement escalation, Section 17(5) on `EXACT_MATCH`, fuzzy-match pause, and schema-fallback safety.

Before finishing, run and report exact output for:
`MOCK_LLM=true pytest tests/test_agents.py -q && python scripts/check_repo.py --role p2`
```

---

## Prompt 3 — Role P3: React + Vite + Tailwind v4 UI & Pitch (`feat/p3-frontend-docs`)

```text
Read AGENTS.md, .agents/rules/constraints.md, .agents/rules/agent-rules.md, .agents/references/MASTER_SPEC.md, and backend/schemas.py.

Start with the mandatory 3-line Session Start Ritual:
1. Active Role & Branch: Role: P3 | Branch: feat/p3-frontend-docs
2. Planned Files: frontend/src/types/api.ts, frontend/src/utils/formatters.ts, frontend/src/data/mockClose.ts, frontend/src/api/client.ts, frontend/src/components/IntakeTab.tsx, frontend/src/components/CAReviewTab.tsx, frontend/src/components/DossierTab.tsx, frontend/src/App.tsx, README.md, docs/pitch/*
3. Contract Check: Confirm you read constraints.md and backend/schemas.py.

STRICT LANE RULE: Only write inside `frontend/`, `README.md`, and `docs/pitch/`. Never touch `backend/`, `data/`, `evals/`, or `backend/schemas.py`.
REACT/TAILWIND v4 RULES:
- Strictly `.ts` and `.tsx` inside `frontend/src/` (no `.js`/`.jsx`).
- Use Tailwind CSS v4 (`@import "tailwindcss";` in `index.css` + `@tailwindcss/vite` in `vite.config.ts`). NO `tailwind.config.js`, NO `postcss.config.js`, NO `@tailwind base;`.
- Allowed extra package ONLY: `lucide-react`. Use native `useState`/`useEffect` and `fetch()`.
- ZERO business math or LLM API keys in React. Read all totals/statuses from FastAPI JSON and format `*_paise` via `formatINR(paise)`.

Build the P3 React CA Partner Console:
1. `frontend/src/types/api.ts`: Mirror `backend/schemas.py` field-for-field and enum-for-enum (preserve snake_case).
2. `frontend/src/utils/formatters.ts`: `formatINR(paise: number): string` (e.g., `5000000` -> `₹50,000.00`) + status/IMS badge style map.
3. `frontend/src/data/mockClose.ts`: Toggleable offline preview payload matching exact FastAPI JSON so UI works before P1 merges.
4. `frontend/src/api/client.ts`: Typed `fetch()` wrappers for `API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000"`.
5. `frontend/src/components/IntakeTab.tsx`: One-click "Load Sample 20-Invoice Close" button, optional JSON/CSV upload, 4 KPI cards, 20-invoice table with IMS action badges.
6. `frontend/src/components/CAReviewTab.tsx`: Paused exception cards showing Diagnoser box, Auditor box, required `ca_note`, and Approve / Reject / Override actions.
7. `frontend/src/components/DossierTab.tsx`: GSTR-3B Table 4 summary, grouped Supplier Chase Emails with copy button, Immutable Audit Log with 1-click Revert button, and Eval Benchmark panel.
8. `frontend/src/App.tsx`: Sidebar with Close history + Backend Health badge + mock/live toggle + 3-tab shell. Every mutation disables buttons while loading, shows clear error banners on non-200 responses, and re-fetches `GET /api/closes/{close_id}` on success.
9. `README.md`: Clear 2-terminal startup instructions (`uvicorn backend.main:app --reload --port 8000` and `cd frontend && npm run dev`) + eval results table placeholder.

Before finishing, run and report exact output for:
`cd frontend && npm run build && cd .. && python scripts/check_repo.py --role p3`
```
