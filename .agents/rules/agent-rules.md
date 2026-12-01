---
trigger: always_on
description: Operational protocol, 3-person lane isolation, frozen contract governance, and pre-commit verification rules for all coding agents.
---

# AGENT-RULES.md — Team Coordination & Anti-Pollution Protocol

Three developers are running separate AI coding agents in parallel across separate branches. Follow these rules strictly so no model overwrites, breaks, or contradicts another teammate's code.

## 1. Mandatory Session Start Ritual (Every Single Prompt)
Before creating, editing, or deleting ANY file, output this 3-line check first:
1. **Active Role & Branch:** `Role: P1 | P2 | P3` and expected branch (`feat/p1-backend-rules`, `feat/p2-agents-evals`, or `feat/p3-frontend-docs`).
2. **Planned Files:** Exact list of files you intend to touch (confirm every path is inside your role's exclusive allowlist).
3. **Contract Check:** Confirm you read `.agents/rules/constraints.md` and `backend/schemas.py` (if present).

## 2. Exclusive File Ownership & Anti-Pollution Laws
- **P1 (`feat/p1-backend-rules`)** may ONLY write inside:
  - `backend/main.py`
  - `backend/db/**`
  - `backend/rules/**`
  - `data/**`
  - `tests/test_rules.py`
- **P2 (`feat/p2-agents-evals`)** may ONLY write inside:
  - `backend/agents/**`
  - `evals/**`
  - `tests/test_agents.py`
- **P3 (`feat/p3-frontend-docs`)** may ONLY write inside:
  - `frontend/**`
  - `README.md`
  - `docs/pitch/**`
- **NO DRIVE-BY REFACTORS:** Never reformat, lint, rename, or "clean up" files outside your lane, even if you notice a typo.
- **NO DUPLICATING LOGIC ACROSS LANES:**
  - P2 MUST NOT re-implement GSTIN validation or cap checks inside `backend/agents/` (consume `DeterministicRuleResult` from P1).
  - P3 MUST NOT calculate GSTR-3B totals or override statuses client-side (read `summary` and `invoices` from FastAPI responses).

## 3. Frozen Contract Governance
These files are **FROZEN** once pushed to `main`:
- `backend/schemas.py`
- `requirements.txt`
- `AGENTS.md`
- `.agents/rules/constraints.md`
- `.agents/rules/agent-rules.md`
- `.agents/references/MASTER_SPEC.md`
- `scripts/check_repo.py`

### Cross-Lane Request Protocol (When You Need a Change Outside Your Lane)
If implementing your task appears to require modifying a frozen file or another teammate's file:
1. **STOP immediately.** Do NOT edit that file.
2. Print this exact block in your response:
```text
[CROSS-LANE REQUEST]
- From Role: P<1|2|3>
- To Role: P<1|2|3> (or ALL for frozen contract)
- Target File: <exact/path>
- Requested Change: <exact field/route/behavior>
- Reason: <1 sentence why current contract cannot satisfy this>
```
Continue only on work strictly within your lane until the human approves.

## 4. Role-Specific Coding Rules

### Lane P1 Rules (FastAPI + SQLite + Rules)
- Expose exact HTTP routes on `http://localhost:8000`:
  - `GET /health`
  - `POST /api/closes/sample`
  - `POST /api/closes`
  - `GET /api/closes`
  - `GET /api/closes/{close_id}`
  - `POST /api/closes/{close_id}/review/{invoice_id}`
  - `POST /api/closes/{close_id}/revert/{log_id}`
  - `GET /api/evals/latest`
- Call P2 strictly via `from backend.agents.pipeline import run_agent_pipeline`. If `USE_STUB_AGENTS=true` (while P2 is still building), return deterministic placeholder `InvoiceCloseRecord` objects matching `backend/schemas.py`.
- Use the exact same Mod-36 checksum helper in `data/generate_dataset.py` and `backend/rules/gst_validator.py` so valid synthetic GSTINs pass 100% and `INV-15` fails cleanly.

### Lane P2 Rules (2-Agent Pipeline + Evals)
- Expose exactly ONE public entry function: `run_agent_pipeline(policy, invoices, gstr2b_entries, rule_results)` in `backend/agents/pipeline.py`.
- Never mutate SQLite directly from `backend/agents/`; return `(records, usage_dict)` to P1's FastAPI handler.
- Track `llm_tokens_used`, `llm_cost_paise`, and `processing_time_ms` accurately on every run.
- `evals/run_eval.py` MUST write structured results to `evals/latest_report.json` AND print a clean Markdown table to stdout for Slide 7 and `README.md`.

### Lane P3 Rules (React + Vite + TypeScript + Tailwind v4)
- Keep component tree flat and readable inside `frontend/src/`:
  - `src/types/api.ts` (exact TS interfaces matching `backend/schemas.py`)
  - `src/api/client.ts` (all fetch calls to `API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000"`)
  - `src/utils/formatters.ts` (`formatINR(paise: number): string` + badge style map)
  - `src/data/mockClose.ts` (toggleable offline preview payload matching exact FastAPI JSON so P3 can build UI before P1 merges)
  - `src/components/IntakeTab.tsx` (Tab 1: Sample Run button, optional JSON upload, 4 KPI cards, 20-invoice table)
  - `src/components/CAReviewTab.tsx` (Tab 2: Paused exception cards with Diagnoser box, Auditor box, required `ca_note`, Approve/Reject/Override actions)
  - `src/components/DossierTab.tsx` (Tab 3: GSTR-3B Table 4 summary, grouped Supplier Chase Emails with copy button, Immutable Audit Log with 1-click Revert button, Eval Benchmark panel)
  - `src/App.tsx` (Sidebar with Close history + Backend Health badge + 3-tab shell)
- Every mutation (Run Close, Approve, Reject, Override, Revert) MUST disable buttons while loading, show clear error banners on non-200 responses, and re-fetch `GET /api/closes/{close_id}` on success so UI state always reflects SQLite truth.

## 5. Mandatory Verification Before Claiming "Done"
An agent MUST NEVER say a task is complete without running AND reporting exact command outputs for:
- **P1:** `pytest tests/test_rules.py -q && python scripts/check_repo.py --role p1`
- **P2:** `MOCK_LLM=true pytest tests/test_agents.py -q && python scripts/check_repo.py --role p2`
- **P3:** `cd frontend && npm run build && cd .. && python scripts/check_repo.py --role p3`

**Commit Prefix Convention:** Every commit message MUST start with `[P1]`, `[P2]`, or `[P3]` (e.g., `[P3] feat: build CA Partner Review Queue cards with override controls`).

