---
trigger: always_on
description: Non-negotiable architecture, GST domain, React/Tailwind v4, LLM safety, and scope constraints for the AI Accounting & GST Firm.
---

# CONSTRAINTS.md — Hard Non-Negotiable Boundaries

Any code violating a constraint below is considered a **build-breaking defect** and MUST be rejected before merge.

## 1. Strict Scope Constraints (30-Hour Hackathon Cutline)
- **IN SCOPE ONLY:**
  - 20-invoice synthetic SMB monthly close (`INV-01` through `INV-20`) with `backend/data/ground_truth.json`.
  - Pure JSON/CSV batch intake (plus one-click "Run Monthly Close (Sample 20-Invoice SMB Batch)" button), and single bill image extraction (JPEG/PNG) strictly via the existing backend LLM SDK with flat Pydantic structured output.
  - Deterministic GSTIN, state tax-split, arithmetic, exact GSTR-2B match, hard financial cap engine, 6-month supplier risk scoring, and integer-paise tax risk simulation.
  - Strictly **2 LLM agents** (`Diagnoser` -> `Auditor`) with flat Pydantic structured outputs (plus single-bill photo extraction/audit and WhatsApp reminder drafting).
  - React + Vite + TypeScript + Tailwind CSS v4 3-tab web app (Intake & Live Close, CA Partner Review Queue, Final GSTR-3B Dossier & Audit Log).
  - Immutable SQLite audit log with 1-click rollback (`REVERTED` append-only event).
  - Automated 20-invoice eval benchmark (`backend/scripts/run_eval.py` -> `backend/data/evals/latest_report.json`).
- **STRICTLY OUT OF SCOPE (FORBIDDEN TO BUILD):**
  - NO Tesseract/local OCR binaries and NO multi-page PDF pipelines. Single bill image extraction (JPEG/PNG) IS permitted strictly via the existing backend LLM SDK with flat Pydantic structured output.
  - NO user authentication, login screens, JWTs, OAuth, or multi-tenant workspaces.
  - NO live GSTN government portal integration, Tally sync, Zoho Books API, or real bank feeds.
  - NO income tax, TDS, payroll, e-way bills, or multi-currency support.
  - NO Streamlit, Gradio, Next.js, Remix, Redux, or server-side rendering.

## 2. Data Privacy & Hackathon Compliance Constraints
- **ZERO real personal data (PII):** Every vendor name, GSTIN, invoice, and email MUST be 100% synthetic. Never paste real people's names, phone numbers, PANs, or real company bills into `backend/data/` or tests.
- **ZERO hardcoded secrets:** API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`) MUST be read strictly via `os.getenv()` in backend Python code only. Never commit `.env`.
- **ZERO LLM keys in React:** The React frontend MUST NEVER call any LLM API directly or embed any API key in `VITE_*` variables. All AI execution lives behind FastAPI (`http://localhost:8000`).

## 3. Financial, Currency & GST Domain Constraints
- **INTEGER PAISE ONLY:** Every currency, taxable value, tax, total, variance, cap, and LLM cost field MUST be stored and computed as `int` in paise (`1 INR = 100 paise`; e.g., `₹50,000.00 == 5_000_000`). **Floats are strictly forbidden for money math.**
- **NO AI FOR DETERMINISTIC RULES:** All of the following MUST run in pure Python inside `backend/gstfirm/rules/` with ZERO LLM calls:
  1. 15-character GSTIN regex + state code (`01`–`38`) + Mod-36 check-digit verification.
  2. Intra-state (`supplier_state == "27"` -> `CGST == SGST`, `IGST == 0`) vs. inter-state (`supplier_state != "27"` -> `IGST >= 0`, `CGST == SGST == 0`) validation.
  3. Invoice arithmetic check (`abs((taxable + cgst + sgst + igst) - total) <= 100` paise).
  4. Duplicate `(supplier_gstin, invoice_number)` detection.
  5. Exact GSTR-2B matching within `100` paise (`₹1.00`) rounding tolerance.
  6. Hard Single-Invoice Cap (`total_paise > 5_000_000` -> `OVER_SINGLE_INVOICE_CAP`).
  7. Hard Org-Wide Unmatched ITC Cap (`sum(unmatched_tax_paise) > 2_500_000` -> `OVER_CLOSE_UNMATCHED_ITC_CAP`).
- **CRITICAL GST INVARIANT:** An `EXACT_MATCH` in GSTR-2B NEVER guarantees claimable ITC. Every exact match MUST still pass through Section 17(5) blocked-ITC inspection (food/catering, personal vehicles, club/travel) and the `₹50,000` single-invoice cap check.
- **CRITICAL FUZZY-MATCH INVARIANT:** AI-detected fuzzy matches (`PROBABLE_FUZZY_MATCH`) MUST ALWAYS pause with `needs_ca_review = True` and NEVER auto-approve silently.

## 4. Multi-Agent Reliability & Safety Constraints
- **NO AGENT FRAMEWORKS:** Do NOT install or import `langchain`, `langgraph`, `crewai`, `autogen`, or `llama-index`. Use plain Python + official LLM SDK + Pydantic v2.
- **MAX 2 LLM HOPS, ZERO LOOPS:** Pipeline is strictly linear: `Diagnoser (Agent 1)` -> `Auditor (Agent 2)` -> `Deterministic Python Tie-Breaker`. `max_hops = 1`.
- **FLAT PYDANTIC SCHEMAS ONLY:** Both `DiagnoserOutput` and `AuditorOutput` MUST be flat models (`ConfigDict(extra="forbid")`, zero nested sub-objects) with an explicit `"ESCALATE_TO_CA"` option in decision enums.
- **3-LAYER RETRY & SAFE FALLBACK:** Wrap every LLM call in `SDK/JSON parse -> Pydantic validation -> business rule check` with `max_retries = 2` (feeding exact `ValidationError` back). On attempt 3 failure or network timeout, NEVER crash and NEVER auto-approve—return fallback with `needs_ca_review = True`, `final_status = "PENDING_CA_REVIEW"`, and flag `AGENT_SCHEMA_FALLBACK`.
- **ANTI-DRIFT HANDOFF:** Agent 2 (Auditor) MUST receive the raw `PurchaseInvoiceInput` JSON + `DeterministicRuleResult` JSON + `DiagnoserOutput` JSON. Never pass only prose summaries.
- **OFFLINE TESTABILITY:** `MOCK_LLM=true` MUST run the entire pipeline deterministically with zero external network calls.

## 5. Backend, SQLite & CORS Constraints
- **SEQUENTIAL WRITES + WAL MODE:** SQLite MUST initialize with `PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;`. All SQLite writes MUST execute inside `DB_LOCK = threading.Lock()`. Process the 20 invoices sequentially to prevent `database is locked` errors.
- **APPEND-ONLY AUDIT LOG:** Never `DELETE` or `UPDATE` rows in `audit_logs`. Rollback restores `previous_snapshot_json` onto `invoices` and inserts a new `REVERTED` log entry.
- **EXACT CORS ALLOWLIST:** FastAPI `CORSMiddleware` MUST explicitly allow `["http://localhost:5173", "http://127.0.0.1:5173"]` with `allow_methods=["*"]` and `allow_headers=["*"]`.

## 6. React Frontend & Tailwind CSS v4 Constraints
- **VITE + REACT + TYPESCRIPT ONLY:** Scaffolded with `vite` (`react-ts` template) inside `frontend/`. Strictly `.ts` and `.tsx` source files (no loose `.js`/`.jsx` files inside `frontend/src/`).
- **TAILWIND CSS v4 ONLY (NO v3 LEGACY FILES):**
  - Install ONLY `tailwindcss` and `@tailwindcss/vite`.
  - Register `tailwindcss()` inside `frontend/vite.config.ts`.
  - Put `@import "tailwindcss";` in `frontend/src/index.css`.
  - **FORBIDDEN:** Do NOT run `npx tailwindcss init -p`, do NOT create `tailwind.config.js` or `postcss.config.js`, and do NOT use legacy `@tailwind base;` directives.
- **KEEP DEPENDENCIES MINIMAL:** Allowed extra frontend packages ONLY: `lucide-react` (icons). Do NOT install Material UI, Ant Design, Chakra UI, Redux, Zustand, TanStack Query, or Axios—use native React state (`useState`, `useEffect`) and native `fetch()`.
- **ZERO BUSINESS MATH IN REACT:** Frontend MUST NOT calculate GST, caps, or ITC totals. Render values directly from FastAPI JSON; format `*_paise` integers to `₹X,XXX.XX` strictly via `frontend/src/utils/formatters.ts`.
- **TYPE PARITY:** `frontend/src/types/api.ts` MUST mirror `backend/gstfirm/contracts.py` (`TEAMS/CONTRACTS.md`) field-for-field and enum-for-enum (snake_case preserved exactly as returned by FastAPI—no camelCase key renaming layer).
