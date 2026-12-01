# MASTER_SPEC.md — AI-Native Accounting & GST Firm (Placeholder)

> **TODO:** Paste the full `MASTER_SPEC.md` here before locking `backend/schemas.py` and starting Phase B.
> Note: The frontend section uses **React + Vite + TypeScript + Tailwind CSS v4** on port `5173` (overriding any older Streamlit notes).

## Known Locked Contracts (From `AGENTS.md`, `constraints.md`, and `agent-rules.md`)

### 1. Client & Period

- **Synthetic Client:** `BharatCraft Components Pvt Ltd`
- **GSTIN:** `27AABCB1234F1Z5`
- **Period:** `2026-11`

### 2. Pydantic Schemas (`backend/schemas.py` — TODO: paste exact definitions)

- `ConfigDict(extra="forbid")` on all models
- All money fields stored as `int` in paise (`*_paise`)
- `DiagnoserOutput` (flat model, includes `"ESCALATE_TO_CA"`)
- `AuditorOutput` (flat model, includes `"ESCALATE_TO_CA"`)
- `PurchaseInvoiceInput`, `DeterministicRuleResult`, `InvoiceCloseRecord`

### 3. SQLite DDL (`backend/db/database.py` — TODO: paste exact DDL)

- `PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;`
- `invoices` table + append-only `audit_logs` table (`REVERTED` event restores `previous_snapshot_json`)

### 4. 20-Invoice Ground Truth (`INV-01` through `INV-20` — TODO: paste exact scenarios)

- `INV-15`: invalid GSTIN Mod-36 checksum case
- Section 17(5) blocked-ITC cases (e.g., Diwali dinner / personal car repair)
- Over-cap cases (`> 5_000_000` paise single bill, `> 2_500_000` paise org-wide unmatched ITC)
- Fuzzy match cases (`PROBABLE_FUZZY_MATCH`)

### 5. HTTP Routes (`http://localhost:8000`)

- `GET /health`
- `POST /api/closes/sample`
- `POST /api/closes`
- `GET /api/closes`
- `GET /api/closes/{close_id}`
- `POST /api/closes/{close_id}/review/{invoice_id}`
- `POST /api/closes/{close_id}/revert/{log_id}`
- `GET /api/evals/latest`

### 6. Eval Formulas (`evals/run_eval.py` -> `evals/latest_report.json` — TODO: paste exact formulas)

- Target: 90%+ bucket accuracy, 100% blocked-ITC recall, 0 / 20 hard-cap violations.
