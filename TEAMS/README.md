# TEAMS: find your folder

Teammates: open your folder, open `START-HERE.md`, and copy-paste each prompt box in order. That's all.

Open your folder -> `START-HERE.md` -> follow it top to bottom.

| Folder | Who | Tool | What you build | First prompt |
|---|---|---|---|---|
| [TEAM-1-antigravity-core-integrator](TEAM-1-antigravity-core-integrator/START-HERE.md) | Wahab (integrator) | Google Antigravity | Contracts, 20-invoice dataset, deterministic GST rules, SQLite + rollback, FastAPI, pipeline wiring; owns contracts & merges everything | [PROMPT-2-U2-gst-rules-dataset](TEAM-1-antigravity-core-integrator/PROMPT-2-U2-gst-rules-dataset.md) (`U1` first if not on `main`) |
| [TEAM-2-antigravity-agents-evals](TEAM-2-antigravity-agents-evals/START-HERE.md) | Teammate 2 | Google Antigravity | Structured LLM client (`MOCK_LLM` + retries), Agent 1 (Diagnoser), Agent 2 (Auditor), deterministic tie-breaker, 20-invoice eval benchmark | [PROMPT-1-U4-llm-client-diagnoser](TEAM-2-antigravity-agents-evals/PROMPT-1-U4-llm-client-diagnoser.md) |
| [TEAM-3-antigravity-frontend-pitch](TEAM-3-antigravity-frontend-pitch/START-HERE.md) | Teammate 3 | Google Antigravity | React + Vite + TypeScript + Tailwind v4 3-tab app (Intake, CA Queue, GSTR-3B Dossier & Audit Log), live API wiring, 8-slide PPT & demo prep | [PROMPT-1-U6-react-shell-intake](TEAM-3-antigravity-frontend-pitch/PROMPT-1-U6-react-shell-intake.md) |

## Phase timeline (Hard Code Freeze: Dec 2, 4:00 PM IST · Wrap: Dec 2, 11:00 PM IST)

| Phase | When (IST) | TEAM-1 | TEAM-2 | TEAM-3 |
|---|---|---|---|---|
| Prework | Dec 1 · 5:30–7:00 PM | `U1` scaffold + contracts + examples + React v4 base | install, clone `main` | install, clone `main` |
| Build | Dec 1 · 7:00–11:30 PM | `U2` GST rules + 20-invoice dataset, `U3` SQLite + FastAPI | `U4` LLM client + Diagnoser, `U5` Auditor + agent pipeline | `U6` React shell + Intake tab on mocks, `U7` CA Queue + Dossier tabs on mocks |
| Integrate | Dec 2 · 9:00 AM–2:00 PM | Merge `U2`–`U7`, run `U8` pipeline wiring | `U9` live 20-invoice eval benchmark + tuning | `U10` wire React to live FastAPI `:8000` |
| Freeze + Demo + PPT | Dec 2 · 2:00–11:00 PM *(freeze 4:00 PM)* | `U11` offline/live hardening + `README.md` | freeze `latest_report.json` + support fixes | `U12` 8-slide PPT + screenshots + 2–3 min demo video |

Shared files: [CONTRACTS.md](CONTRACTS.md) (frozen interfaces, only TEAM-1 changes it), [AGENTS.md](../AGENTS.md) (rules the agents read), [.agents/rules/constraints.md](../.agents/rules/constraints.md), [.agents/rules/agent-rules.md](../.agents/rules/agent-rules.md). Anything unclear: ask Wahab.

