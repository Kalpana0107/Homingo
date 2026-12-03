---
trigger: always_on
description: Operational protocol, 3-team lane isolation, frozen contract governance, and pre-commit verification rules for all coding agents.
---

# AGENT-RULES.md — Team Coordination & Anti-Pollution Protocol

Three developers are running separate AI coding agents in parallel across separate branches. Follow these rules strictly so no model overwrites, breaks, or contradicts another teammate's code.

## 1. Mandatory Session Start Ritual (Every Single Prompt)

Before creating, editing, or deleting ANY file, output this 3-line check first:

1. **Active Role & Branch:** `Role: P1 | P2 | P3` and expected branch (`team-1/work`, `team-2/work`, or `team-3/work`).
2. **Planned Files:** Exact list of files you intend to touch (confirm every path is inside your role's exclusive allowlist).
3. **Contract Check:** Confirm you read `.agents/rules/constraints.md` and `TEAMS/CONTRACTS.md` (and `backend/gstfirm/contracts.py` if present).

## 2. Exclusive File Ownership & Anti-Pollution Laws

- **P1 / TEAM-1 (`team-1/work`)** may ONLY write inside:
  - `backend/gstfirm/contracts.py`, `backend/gstfirm/pipeline.py`, `backend/gstfirm/__init__.py`
  - `backend/gstfirm/rules/**`, `backend/gstfirm/db/**`, `backend/gstfirm/api/**`
  - `backend/scripts/generate_dataset.py`, `backend/scripts/smoke.py`
  - `backend/data/sample_*.json`, `backend/data/ground_truth.json`, `backend/data/supplier_history.json`
  - `backend/tests/{test_contracts,test_rules,test_db_api,test_pipeline,test_vendor_risk,test_risk_sim}.py`
  - `contracts/**`, `README.md`
- **P2 / TEAM-2 (`team-2/work`)** may ONLY write inside:
  - `backend/gstfirm/agents/**`
  - `backend/scripts/run_eval.py`
  - `backend/data/evals/**`
  - `backend/tests/{test_agents,test_eval}.py`
- **P3 / TEAM-3 (`team-3/work`)** may ONLY write inside:
  - `frontend/**`
  - `docs/pitch/**`
- **NO DRIVE-BY REFACTORS:** Never reformat, lint, rename, or "clean up" files outside your lane, even if you notice a typo.
- **NO DUPLICATING LOGIC ACROSS LANES:**
  - P2 MUST NOT re-implement GSTIN validation or cap checks inside `backend/gstfirm/agents/` (consume `DeterministicRuleResult` from P1).
  - P3 MUST NOT calculate GSTR-3B totals or override statuses client-side (read `summary` and `invoices` from FastAPI responses).

## 3. Frozen Contract Governance

These files are **FROZEN** once pushed to `main` (only TEAM-1 with `--allow-frozen` may amend contracts via a coordinated announcement):

- `backend/gstfirm/contracts.py`
- `TEAMS/CONTRACTS.md`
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

### Lane P1 / TEAM-1 Rules (FastAPI + SQLite + Rules + Integration)

- Expose exact HTTP routes on `http://localhost:8000` (prefix `/api`):
  - `GET /api/health`
  - `POST /api/closes/sample`
  - `POST /api/closes`
  - `GET /api/closes`
  - `GET /api/closes/{close_id}`
  - `POST /api/closes/{close_id}/review/{invoice_id}`
  - `POST /api/closes/{close_id}/revert/{log_id}`
  - `GET /api/evals/latest`
  - `GET /api/closes/{close_id}/suppliers`
  - `POST /api/closes/{close_id}/bills/photo`
  - `GET /api/closes/{close_id}/suppliers/{gstin}/whatsapp`
  - `POST /api/closes/{close_id}/risk-simulation`
- Call P2 strictly via `from backend.gstfirm.agents.pipeline import run_agent_pipeline`, plus `read_and_audit_bill` (from `backend.gstfirm.agents.bill_reader`) and `draft_whatsapp` (from `backend.gstfirm.agents.whatsapp_drafter`) with `MOCK_LLM` fallbacks when P2 helpers are not yet present. During `U1`–`U3` (before `U8`), `backend/gstfirm/pipeline.py` returns the parsed `contracts/api-examples/close_detail.json` stub.
- Use the exact same Mod-36 checksum helper (`compute_gstin_check_digit`) in `backend/scripts/generate_dataset.py` and `backend/gstfirm/rules/gstin.py` so valid synthetic GSTINs pass 100% and `INV-15` fails cleanly.

### Lane P2 / TEAM-2 Rules (2-Agent Pipeline + Evals)

- Expose exactly ONE public entry function: `run_agent_pipeline(policy, invoices, gstr2b_entries, rule_results)` in `backend/gstfirm/agents/pipeline.py`, returning `tuple[list[InvoiceCloseRecord], UsageMetrics]`.
- Never mutate SQLite directly from `backend/gstfirm/agents/`; return `(records, usage)` to TEAM-1's orchestrator.
- Track `llm_tokens_used`, `llm_cost_paise`, `processing_time_ms`, and `mock_llm` accurately on every run.
- `backend/scripts/run_eval.py` MUST write structured `EvalReport` JSON to `backend/data/evals/latest_report.json` AND print a clean Markdown table to stdout for Slide 7 and `README.md`.

### Lane P3 / TEAM-3 Rules (React + Vite + TypeScript + Tailwind v4 + Pitch)

- Keep component tree flat and readable inside `frontend/src/`:
  - `src/types/api.ts` (exact TS interfaces matching `TEAMS/CONTRACTS.md` / `backend/gstfirm/contracts.py`)
  - `src/api/client.ts` (all fetch calls to `API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000"`)
  - `src/utils/formatters.ts` (`formatINR(paise: number): string` + badge style map)
  - `src/mocks/mockData.ts` (toggleable offline preview payload matching `contracts/api-examples/*.json`)
  - `src/components/IntakeTab.tsx` (Tab 1: Sample Run button, optional JSON upload, 4 KPI cards, filterable 20-invoice table)
  - `src/components/CAReviewTab.tsx` (Tab 2: Paused exception cards with Diagnoser box, Auditor box, required `ca_note`, Approve/Reject/Override actions)
  - `src/components/DossierTab.tsx` (Tab 3: GSTR-3B Table 4 summary, grouped Supplier Chase Emails with copy button, Immutable Audit Log with 1-click Revert button, Eval Benchmark panel)
  - `src/App.tsx` (Sidebar with Close history + Backend Health badge + 3-tab shell)
- Every mutation (Run Close, Approve, Reject, Override, Revert) MUST disable buttons while loading, show clear error banners on non-200 responses, and reflect authoritative SQLite state returned by FastAPI.

## 5. Mandatory Verification Before Claiming "Done"

An agent MUST NEVER say a task is complete without running AND reporting exact command outputs for:

- **P1:** `MOCK_LLM=true pytest backend/tests -q && python scripts/check_repo.py --role p1` (or unit-specific tests before `U8`)
- **P2:** `MOCK_LLM=true pytest backend/tests/test_agents.py backend/tests/test_eval.py -q && python scripts/check_repo.py --role p2`
- **P3:** `cd frontend && npm run build && cd .. && python scripts/check_repo.py --role p3`

**Commit Prefix Convention:** Use `team-1:`, `team-2:`, or `team-3:` (e.g., `team-3: U7 CA review queue and GSTR-3B dossier rollback tabs`).
