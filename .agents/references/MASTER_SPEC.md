# MASTER_SPEC.md — AI-Native Accounting & GST Firm (Homingo Track A2)

> Canonical contracts live in [TEAMS/CONTRACTS.md](../../TEAMS/CONTRACTS.md) and will be mirrored 1-to-1 in `backend/gstfirm/contracts.py`.
> Frontend uses **React + Vite + TypeScript + Tailwind CSS v4** on port `5173`.

## 1. Synthetic Client & Period
- **Client Name:** `BharatCraft Components Pvt Ltd`
- **GSTIN:** `27AABCB1234F1Z5` (Maharashtra, State `27`)
- **Filing Period:** `2026-11`
- **Hard Caps:** Single invoice cap `5_000_000` paise (`₹50,000`), org-wide unmatched ITC cap `2_500_000` paise (`₹25,000`), rounding tolerance `100` paise (`₹1.00`).

## 2. Package Architecture (`backend/gstfirm/`)
- `backend/gstfirm/contracts.py` — Frozen Pydantic v2 models (`ConfigDict(extra="forbid")`, all money fields `int` ending in `_paise`).
- `backend/gstfirm/rules/` — `gstin.py`, `matcher.py`, `summary.py` (100% deterministic Python, zero LLM calls).
- `backend/gstfirm/agents/` — `llm_client.py`, `diagnoser.py`, `auditor.py`, `pipeline.py` (strictly linear `Diagnoser -> Auditor -> Python Tie-Breaker`, zero frameworks, `MOCK_LLM=true` offline support).
- `backend/gstfirm/db/database.py` — SQLite WAL (`monthly_closes`, `invoices`, `audit_logs`) protected by `DB_LOCK = threading.Lock()` with append-only 1-click `REVERTED` rollback.
- `backend/gstfirm/api/main.py` — FastAPI on `:8000` with CORS for `http://localhost:5173` & `http://127.0.0.1:5173`, serving `/api/health`, `/api/closes/sample`, `/api/closes`, `/api/closes/{close_id}`, `/api/closes/{close_id}/review/{invoice_id}`, `/api/closes/{close_id}/revert/{log_id}`, `/api/evals/latest`.
- `backend/gstfirm/pipeline.py` — `run_monthly_close` orchestrator.

## 3. Canonical 20-Invoice Ground Truth (`INV-01`–`INV-20`)
- `INV-01..INV-08` (8): Clean intra-state (`27`) & inter-state (`29`/`24`) B2B bills (`₹8k–₹42k`) -> `EXACT_MATCH`, `AUTO_APPROVED`.
- `INV-09..INV-10` (2): Exact match within `50 paise` (`₹0.50`) rounding tolerance -> `EXACT_MATCH`, `AUTO_APPROVED`.
- `INV-11..INV-13` (3): Fuzzy typos (`SI-2026-042` vs `042`, `INV/119` vs `INV119`, 2-day date shift) -> `PROBABLE_FUZZY_MATCH`, `needs_ca_review=true`.
- `INV-14` (1): Tax mismatch (`₹3,600` vs `₹3,240`; `₹360` ITC variance) -> `AMOUNT_MISMATCH`, `needs_ca_review=true`, `KEEP_PENDING`.
- `INV-15` (1): Bad GSTIN checksum + intra-state vendor (`27`) charged IGST -> `INVALID_RECORD`, `hard_escalation_required=true`.
- `INV-16..INV-17` (2): Sec 17(5) traps (Diwali catering; personal car repair), EXACT MATCH in 2B -> `EXACT_MATCH` + `BLOCKED_ITC_SEC_17_5`, `needs_ca_review=true`.
- `INV-18..INV-19` (2): Missing in 2B from `Apex Fasteners Pvt Ltd` -> `MISSING_IN_2B`, consolidated into 1 chase email.
- `INV-20` (1): Clean match worth `₹88,500` (`8_850_000` paise > `₹50,000` cap) -> `EXACT_MATCH` + `OVER_SINGLE_INVOICE_CAP`, `hard_escalation_required=true`.

## 4. Benchmark Targets (`backend/data/evals/latest_report.json`)
- `bucket_accuracy_pct >= 90.0`
- `fuzzy_match_recall_pct == 100.0`
- `blocked_itc_recall_pct == 100.0`
- `hard_cap_violations == 0`
- `supplier_grouping_passed == true`
