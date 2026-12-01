# TEAM-3 — React Frontend (Vite + TS + Tailwind v4), Demo & 8-Slide PPT

Tool: Google Antigravity.

## Golden rules (read once)
- You never touch `main`, never open PRs, and never resolve git conflicts. Your agent commits and pushes only to `team-3/work`; Wahab merges it.
- Open a **fresh Antigravity session** for each prompt below.
- Start `U6` and `U7` tonight using `contracts/api-examples/` mocks so you are NEVER blocked waiting for backend. Only start `U10` after Wahab says **"go"** in team chat.

## Mission
Deliver a clean, executive-grade 3-tab React web app (**1. Client Intake & Live Close**, **2. CA Partner Review Queue**, **3. Final GSTR-3B Dossier, Supplier Chase & Audit Log**) wired to FastAPI on `:8000`, plus the 8-slide Homingo pitch deck outline and crisp 2–3 minute demo video script.

## Your units

| U-ID | Title | When (IST) | Depends on |
|---|---|---|---|
| `U6` | TypeScript API types, INR formatter, App shell & Tab 1 (Intake) on mocks | Build (Dec 1 · 7:00–9:30 PM) | `U1` on `main` |
| `U7` | Tab 2 (CA Partner Review Queue) & Tab 3 (GSTR-3B Dossier + Audit Rollback) on mocks | Build (Dec 1 · 9:30–11:30 PM) | `U6` |
| `U10` | Wire all 3 tabs to live FastAPI `:8000` + live Eval Benchmark panel | Integrate (Dec 2 · 11:30 AM–2:00 PM, wait for Wahab "go") | `U3`, `U7`, `U8` merged |
| `U12` | 8-slide PPT copy (`slides_outline.md`), UI screenshots & 2–3 min Demo Script | Freeze/Demo (Dec 2 · 2:00–8:00 PM) | `U9`, `U10` |

## Owned paths
- `frontend/` (`src/**`, `index.html`, `package.json`, `vite.config.ts`)
- `docs/pitch/` (`slides_outline.md`, `demo_script.md`)

## Do not touch
- `backend/`, `contracts/`, `TEAMS/`, `README.md` (TEAM-1 & TEAM-2).

## Interfaces you consume
- `TEAMS/CONTRACTS.md` §2: all 8 HTTP endpoints at `VITE_API_URL` (default `http://localhost:8000`).
- `contracts/api-examples/*.json`: read-only reference fixtures for your mocks in `U6`/`U7`.

## Setup (do once)

```powershell
git clone <REPO_URL>
cd Homingo
git checkout -b team-3/work
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in browser.

## Prompts (run in order)

| Prompt file | Unit | When to run |
|---|---|---|
| [PROMPT-1-U6-react-shell-intake.md](PROMPT-1-U6-react-shell-intake.md) | `U6` | Dec 1 · 7:00 PM (right after cloning `main`) |
| [PROMPT-2-U7-ca-review-dossier.md](PROMPT-2-U7-ca-review-dossier.md) | `U7` | Right after `U6` builds |
| [PROMPT-3-U10-live-api-wiring.md](PROMPT-3-U10-live-api-wiring.md) | `U10` | Dec 2 · Wait for Wahab "go" (`git pull origin main` first) |
| [PROMPT-4-U12-readme-ppt-demo.md](PROMPT-4-U12-readme-ppt-demo.md) | `U12` | Dec 2 · 2:00 PM (after `U9` & `U10`) |
| [PROMPT-FIX-integration.md](PROMPT-FIX-integration.md) | fix | Only if Wahab sends you an integration error |

## Pitfalls
- **Tailwind CSS v4 ONLY:** Never create `tailwind.config.js` or `postcss.config.js`, and never use `@tailwind base;`. Keep `@import "tailwindcss";` in `src/index.css`.
- **Zero tax math in React:** Never compute GST totals or caps in TypeScript. Format integer `*_paise` fields to `₹X,XXX.XX` via `src/utils/formatters.ts` only.
- **No heavy libraries:** Use native React state (`useState`/`useEffect`), native `fetch()`, and `lucide-react` icons only.
- **Snake_case parity:** Keep exact `snake_case` field names from `CONTRACTS.md` in `src/types/api.ts` so live API wiring is zero-friction.

