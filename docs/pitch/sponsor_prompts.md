# Lane-Safe Prompts to Implement Backend Sponsor Integrations (P1 & P2)

> **Why separate prompts?** `scripts/check_repo.py --role p3` strictly locks P3 (`team-3/work`) to `frontend/` and `docs/pitch/`. Run `Step 0` on `main` (P1) and then run `Prompt P1` (`team-1/work`) and `Prompt P2` (`team-2/work`) to wire **Bitsbee Ops MCP**, **Olostep**, **Crustdata**, and **Keploy** cleanly.

---

## Step 0 — P1 on `main` (Only if adding optional packages/env keys)
- In `.env.example` (never `.env`!), document optional keys:
  - `OLOSTEP_API_KEY=`
  - `CRUSTDATA_API_KEY=`
- In `requirements.txt`, add `mcp>=1.2.0` (for Bitsbee Ops FastMCP server) if building the MCP bridge.
- Run `python scripts/check_repo.py --role p1 --allow-frozen` and push `main`.

---

## Prompt P1 — Bitsbee Ops MCP Server + Crustdata Enrichment + Keploy API Tests
```markdown
Read AGENTS.md, .agents/rules/constraints.md, .agents/rules/agent-rules.md, and TEAMS/CONTRACTS.md first.
ROLE: P1 (branch: `team-1/work`).
Exact files you may create/edit:
- `backend/gstfirm/mcp_server.py` (or `backend/gstfirm/api/mcp_bridge.py` inside `backend/gstfirm/api/`)
- `backend/gstfirm/rules/vendor_enrichment.py` (optional Crustdata helper; pure HTTP fallback, zero LLM)
- `backend/tests/test_mcp_and_sponsors.py`
- `README.md`

Tasks:
1. **Bitsbee Ops MCP Bridge (`backend/gstfirm/api/mcp_bridge.py`):**
   - Expose a FastMCP server wrapping existing FastAPI/DB helpers (NO new SQLite logic outside `database.py` + `DB_LOCK`):
     - `list_pending_ca_exceptions(close_id: str)` -> returns `PENDING_CA_REVIEW` cards (`invoice_id`, `supplier_name`, `total_paise`, `ca_review_reason`, `supplier_risk_band`).
     - `decide_ca_exception(close_id: str, invoice_id: str, decision: Literal["CA_APPROVED","CA_REJECTED","CA_OVERRIDDEN"], ca_note: str, override_ims_action: str | None = None)` -> calls `apply_ca_review(...)` and writes immutable `AuditLogEntry`.
     - `revert_ca_decision(close_id: str, log_id: str)` -> calls `revert_audit_log(...)`.
     - `get_whatsapp_chase(close_id: str, gstin: str)` -> returns `{phone, message, wa_link}`.
2. **Crustdata Supplier Enrichment (Optional, `MOCK_LLM=true` safe):**
   - Read `os.getenv("CRUSTDATA_API_KEY")`. When unset or `MOCK_LLM=true`, return deterministic synthetic company metadata for `backend/data/supplier_history.json` GSTINs; when set, query `https://api.crustdata.com` with timeout `5s` and fallback safely.
3. **Keploy API Regression Recording (`README.md` + `keploy/`):**
   - Start `MOCK_LLM=true uvicorn backend.gstfirm.api.main:app --port 8000`
   - Run `keploy record -c "uvicorn backend.gstfirm.api.main:app --port 8000"` and hit `/api/health`, `/api/closes/sample`, `/api/closes/{id}/suppliers`, `/api/closes/{id}/suppliers/{gstin}/whatsapp`, `/api/closes/{id}/risk-simulation`, `/api/closes/{id}/review/{invoice_id}`, and `/api/closes/{id}/revert/{log_id}`.
   - Star `https://github.com/keploy/keploy` on GitHub and document `keploy test` in `README.md`.
4. Verify: `$env:MOCK_LLM="true"; pytest backend/tests -q && python scripts/check_repo.py --role p1`
```

---

## Prompt P2 — Olostep CBIC Section 17(5) Grounding
```markdown
Read AGENTS.md, .agents/rules/constraints.md, .agents/rules/agent-rules.md, and TEAMS/CONTRACTS.md first.
ROLE: P2 (branch: `team-2/work`).
Exact files you may create/edit:
- `backend/gstfirm/agents/olostep_grounding.py`
- `backend/gstfirm/agents/diagnoser.py`
- `backend/tests/test_agents.py`

Tasks:
1. **Olostep GST Circular & Sec 17(5) Lookup (`backend/gstfirm/agents/olostep_grounding.py`):**
   - Read `os.getenv("OLOSTEP_API_KEY")`.
   - When `MOCK_LLM=true` or `OLOSTEP_API_KEY` is missing, return deterministic offline statutory citations (e.g., CGST Act Section 17(5)(b) for food/catering HSN `996331`, Section 17(5)(a) for personal motor vehicle repairs HSN `998729`).
   - When `MOCK_LLM=false` and `OLOSTEP_API_KEY` is set, query Olostep's `https://api.olostep.com/v1/scrapes` or search endpoint (`timeout=8`) for CBIC GST circular context on blocked-ITC grey areas, appending the concise citation into `DiagnoserOutput.reasoning`.
   - Never block or crash the pipeline if Olostep times out—fall back cleanly to offline rules.
2. Verify: `$env:MOCK_LLM="true"; pytest backend/tests/test_agents.py backend/tests/test_eval.py -q && python scripts/check_repo.py --role p2`
3. Post a short LinkedIn/X demo clip tagging **Olostep** (required by `hackathon.homingo.co.in/prizes` to qualify for `$100/$50/$25` cash prizes).
```

