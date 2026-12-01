# TEAM-2 — AI Agents (Diagnoser + Auditor) & Evidence Eval Benchmark

Tool: Google Antigravity.

## Golden rules (read once)
- You never touch `main`, never open PRs, and never resolve git conflicts. Your agent commits and pushes only to `team-2/work`; Wahab merges it.
- Always open a **fresh Antigravity session** for each prompt below so context stays sharp.
- Only start `PROMPT-3-U9` after Wahab says **"go"** in team chat (meaning `U2`, `U3`, `U8` are merged to `main`).

## Mission
Build the strictly 2-step governed AI reasoning layer (`Diagnoser` -> `Auditor` -> deterministic Python tie-breaker) using flat Pydantic Structured Outputs, safe retry fallback, offline `MOCK_LLM=true` mode, supplier chase email grouping, and the 20-invoice Evidence Benchmark (`backend/data/evals/latest_report.json`) that proves accuracy, 100% Sec 17(5) recall, and **0 / 20 hard-cap violations**.

## Your units

| U-ID | Title | When (IST) | Depends on |
|---|---|---|---|
| `U4` | Structured LLM client (`MOCK_LLM` + retries) & Agent 1 (Diagnoser) | Build (Dec 1 · 7:00–9:30 PM) | `U1` on `main` |
| `U5` | Agent 2 (Auditor), deterministic tie-breaker & `run_agent_pipeline` | Build (Dec 1 · 9:30–11:30 PM) | `U4` |
| `U9` | 20-invoice Evidence Benchmark (`run_eval.py` + `latest_report.json`) | Integrate (Dec 2 · 11:30 AM–2:00 PM, wait for Wahab "go") | `U2`, `U5`, `U8` merged |

## Owned paths
- `backend/gstfirm/agents/` (`llm_client.py`, `diagnoser.py`, `auditor.py`, `pipeline.py`)
- `backend/scripts/run_eval.py`
- `backend/data/evals/latest_report.json`
- `backend/tests/{test_agents.py,test_eval.py}`

## Do not touch
- `backend/gstfirm/{contracts.py,pipeline.py}`, `backend/gstfirm/{rules,db,api}/`, `backend/data/sample_*.json`, `backend/data/ground_truth.json` (TEAM-1).
- `frontend/`, `README.md`, `docs/pitch/` (TEAM-3).

## Interfaces you provide
- `TEAMS/CONTRACTS.md` §1.3: `run_agent_pipeline(policy, invoices, gstr2b_entries, rule_results) -> tuple[list[InvoiceCloseRecord], UsageMetrics]`
- §2.4: `backend/data/evals/latest_report.json` (served by TEAM-1 at `GET /api/evals/latest` and rendered by TEAM-3).

## Interfaces you consume
- §1.1: `backend/gstfirm/contracts.py` (Pydantic models & Enums).
- §1.2 (for `U9` evals): `evaluate_deterministic_rules`, `backend/data/sample_*.json`, `backend/data/ground_truth.json`.

## Setup (do once)

```powershell
git clone <REPO_URL>
cd Homingo
git checkout -b team-2/work
$env:PYTHONUTF8="1"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:MOCK_LLM="true"; pytest backend/tests/test_contracts.py -q
```

## Prompts (run in order)

| Prompt file | Unit | When to run |
|---|---|---|
| [PROMPT-1-U4-llm-client-diagnoser.md](PROMPT-1-U4-llm-client-diagnoser.md) | `U4` | Dec 1 · 7:00 PM (right after cloning `main`) |
| [PROMPT-2-U5-auditor-pipeline.md](PROMPT-2-U5-auditor-pipeline.md) | `U5` | Right after `U4` passes |
| [PROMPT-3-U9-eval-benchmark.md](PROMPT-3-U9-eval-benchmark.md) | `U9` | Dec 2 · Wait for Wahab "go" (`git pull origin main` first) |
| [PROMPT-FIX-integration.md](PROMPT-FIX-integration.md) | fix | Only if Wahab sends you an integration error |

## Pitfalls
- **No frameworks:** Never import `langchain`, `crewai`, `autogen`, or `langgraph`. Plain Python + official SDK + Pydantic v2 only.
- **No silent auto-approval:** Even if Agent 1 and Agent 2 both agree `ACCEPT`, Python tie-breaker MUST still pause `PROBABLE_FUZZY_MATCH`, `BLOCKED_ITC_SEC_17_5`, `hard_escalation_required=True`, and `quote_verified=False`.
- **Anti-drift handoff:** Always pass raw `PurchaseInvoiceInput` JSON + `DeterministicRuleResult` JSON to Agent 2—never only Agent 1's prose summary.

