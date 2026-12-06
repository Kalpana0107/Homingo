# AI Accounting & GST Monthly Close Firm (Homingo Edition 01 · Track A2)

An end-to-end **AI Accounting & GST Monthly Close Firm** for Indian SMBs (Synthetic Client: `BharatCraft Components Pvt Ltd`, GSTIN `27AABCB1234F1Z5`, Filing Period `2026-11`).
website link : https://homingo-ui.onrender.com/
> **Demo Video:** `[Dhttps://youtu.be/o38sSlvjed8]`

---

## 1. Problem & Unique Selling Proposition

Indian SMBs and Chartered Accountant (CA) firms spend hours each month manually reconciling Purchase Registers against GSTR-2B before filing GSTR-3B, catching GSTIN errors, Section 17(5) blocked credits, and late-filing suppliers.

Unlike static Tally plugins or black-box LLM wrappers:
- **Deterministic Rules First (Zero AI for Math/GSTIN):** All 15-character GSTIN format + Mod-36 checksums, intra/inter-state CGST/SGST vs. IGST splits, integer-paise arithmetic, exact GSTR-2B matching (`100` paise rounding tolerance), single-invoice cap (`₹50,000`), and org-wide unmatched ITC cap (`₹25,000`) execute in pure Python using integer `*_paise` math.
- **2-Agent Linear Review (`Diagnoser -> Auditor -> Python Tie-Breaker`):** Strictly linear structured-output pipeline (`ConfigDict(extra="forbid")`, `max_retries = 2`, safe fallback to `PENDING_CA_REVIEW`) that detects fuzzy invoice/date typos, classifies Section 17(5) blocked ITC traps, and drafts consolidated per-supplier chase emails without ever auto-approving risky records.
- **Immutable Audit Log & 1-Click Rollback:** Every automated and human CA decision is persisted in SQLite WAL (`DB_LOCK`) with `previous_snapshot_json` and `new_snapshot_json`, enabling append-only `REVERTED` rollback with zero deleted history.
- **6-Month Vendor Risk Score:** Deterministic `0–100` (`LOW` / `MEDIUM` / `HIGH`) supplier risk scoring in pure Python from late filings, mismatch rates, missing bills, and GSTIN issues (`GET /api/closes/{close_id}/suppliers`) with a **"Why?"** factor popover in the CA Queue.
- **Single-Bill Photo Reader:** Multimodal Gemini Vision extraction (`POST /api/closes/{close_id}/bills/photo`) into flat `BillReadRawOutput` + deterministic GSTIN/arithmetic validators + independent Auditor gate (`AUTO_OK` vs. `NEEDS_CA_REVIEW` escalation, revertable via audit log).
- **One-Click WhatsApp Supplier Reminder:** Generates concise, risk-calibrated `₹` follow-up drafts (`GET /api/closes/{close_id}/suppliers/{gstin}/whatsapp`) and opens a human-triggered `wa.me` deep link (plus **Copy Message** fallback) without external auto-sending.
- **GSTR-3B Tax Risk Simulator:** Integer-paise cash-flow vs. DRC-01C/ASMT-10 legal & interest risk simulator (`POST /api/closes/{close_id}/risk-simulation`) across `all` / `safe_only` / `custom` modes with `SAFE` / `CAUTION` / `DANGER` verdicts, mandatory CA estimate disclaimer, and 1-click audit rollback.

---

## 2. Architecture

```mermaid
flowchart LR
    A["Purchase Register + GSTR-2B<br/>(JSON / Sample 20-Invoice Batch)"] --> B["Deterministic Python GST Engine<br/>(GSTIN Mod-36, Tax Split, Exact 2B, Hard Caps)"]
    B --> C["Agent 1: Exception Diagnoser<br/>(Fuzzy Match, Sec 17(5), Root Cause)"]
    C --> D["Agent 2: Independent Auditor<br/>(Quote Verification & Verdict)"]
    D --> E["Deterministic Python Tie-Breaker<br/>(Honesty Gates HG1-HG4)"]
    E --> F["SQLite WAL State + Append-Only Audit Log<br/>(FastAPI :8000)"]
    F --> G["React + Tailwind v4 CA Workbench<br/>(Intake, CA Review Queue, GSTR-3B Dossier :5173)"]
```

---

## 3. Exact 2-Terminal Setup & Run Commands

### Environment Setup (`.env.example`)

Copy `.env.example` to `.env` (never commit `.env`):

```env
GEMINI_API_KEY=your_key_here
MOCK_LLM=true
USE_STUB_AGENTS=false
```

- Set `MOCK_LLM=true` for deterministic offline execution (`0` external network calls).
- Set `MOCK_LLM=false` and provide `GEMINI_API_KEY` for live Gemini execution.

### Terminal 1 — FastAPI Backend (`http://localhost:8000`)

```powershell
$env:PYTHONUTF8="1"
pip install -r requirements.txt
uvicorn backend.gstfirm.api.main:app --reload --port 8000 --env-file .env
```

Interactive Swagger docs: `http://localhost:8000/docs`

### Terminal 2 — React + Vite + Tailwind v4 Frontend (`http://localhost:5173`)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 4. Benchmark Results (`backend/data/evals/latest_report.json`)

Copied verbatim from `backend/data/evals/latest_report.json` (`generated_at_utc`: `2026-12-03T07:05:38Z`, `mock_llm`: `true`):

| Metric | Value |
|---|---|
| `total_invoices` | `20` |
| `mock_llm` | `true` |
| `bucket_accuracy_pct` | `100.0%` |
| `fuzzy_match_recall_pct` | `100.0%` |
| `blocked_itc_recall_pct` | `100.0%` |
| `ca_escalation_recall_pct` | `100.0%` |
| `ca_escalation_precision_pct` | `100.0%` |
| `hard_cap_violations` | `0` |
| `supplier_grouping_passed` | `true` |
| `total_runtime_s` | `0.087` |
| `total_tokens` | `14800` |
| `total_cost_paise` | `0` |
| `manual_baseline_hours` | `8.0` |
| `manual_baseline_cost_paise` | `750000` (₹7,500.00) |

Re-run offline or live evaluation:

```powershell
python backend/scripts/run_eval.py --mock   # offline deterministic eval
python backend/scripts/run_eval.py          # live LLM eval (requires GEMINI_API_KEY & MOCK_LLM=false)
```

---

## 5. Verification Commands

```powershell
$env:MOCK_LLM="true"; pytest backend/tests -q
python backend/scripts/smoke.py
cd frontend; npm run build; cd ..
python scripts/check_repo.py --role p1
```

---

## 6. Limitations & Synthetic Data Disclosure

- **100% Synthetic Data (Zero Real PII):** All client, vendor, GSTIN, and invoice records (`BharatCraft Components Pvt Ltd`, `27AABCB1234F1Z5`, `INV-01`–`INV-20`) are synthetic and compliant with Homingo Edition 01 privacy constraints.
- **Hackathon Scope Boundaries:** No live GSTN portal submission, no Tally/Zoho/bank feed integration, no Tesseract/local OCR or multi-page PDF pipelines (single JPEG/PNG bill photo extraction uses Gemini Vision flat structured output), and no user authentication/multi-tenancy.
- **Eval Mode Note:** The committed `latest_report.json` reflects `mock_llm: true` offline evaluation; live Gemini evaluation requires `GEMINI_API_KEY` and `MOCK_LLM=false`.
