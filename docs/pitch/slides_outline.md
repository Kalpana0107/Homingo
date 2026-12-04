# Homingo GST Firm — 8-Slide Pitch Deck Copy & Layout Guide

> **Constraint Check:** Every slide's on-screen copy is strictly `<= 40 words`. All benchmark metrics on Slide 7 match `backend/data/evals/latest_report.json` verbatim.

---

## Slide 1 — Title & USP

**On-Screen Copy (32 words):**
- **Title:** Homingo GST Firm
- **Track:** Agents · A2 (Full-Stack AI Accounting & GST Monthly Close)
- **USP:** Autonomous SMB monthly close & GSTR-2B/IMS reconciliation—0% silent policy violations, CA-escalated judgment, 1-click rollback.
- **GitHub:** https://github.com/Kalpana0107/Homingo

**Visual Layout Cue:** Dark slate hero slide with centered wordmark, track pill badge (`Agents · A2`), bold 1-line USP, and synthetic client chip (`BharatCraft Components Pvt Ltd · 27AABCB1234F1Z5`).

---

## Slide 2 — The Broken Status Quo

**On-Screen Copy (35 words):**
- **Headline:** SMBs Bleed ITC & Lose 6–15 Hours Monthly
- Manual Tally vs. GSTR-2B matching misses typos, tax splits, and blocked credits.
- **2026 Risk:** Mandatory GST IMS *deemed acceptance* auto-locks wrong ITC unless flagged and held in time.

**Visual Layout Cue:** Split pain-point visual: left shows messy Excel/GSTR-2B rows (`6–15 hrs/mo`, `₹7,500/mo` CA cost); right shows a red 2026 IMS Deemed Acceptance clock icon.

---

## Slide 3 — Full-Stack AI Firm > Tally Copilot

**On-Screen Copy (32 words):**
- **Headline:** Sell Finished Monthly Close, Not Another Dashboard
- **Traditional Tools (Tally / ClearTax):** Humans key, match, chase vendors, and carry compliance liability.
- **Homingo Firm:** Delivers reconciled GSTR-3B Table 4, IMS actions, vendor emails, and CA-verified audit trail.

**Visual Layout Cue:** Clean 2-column comparison card: muted grey "Copilot / Software" vs. high-contrast emerald/slate "Homingo AI Firm (Outcome-as-a-Service)" showing finished deliverables.

---

## Slide 4 — Hybrid Architecture

**On-Screen Copy (30 words):**
- **Headline:** Deterministic Math + 2-Agent Glass-Box Pipeline
- `JSON Intake` → `Pure Python GST Rules (Integer Paise)` → `Agent 1: Diagnoser` → `Agent 2: Independent Auditor` → `CA Partner Queue` / `GSTR-3B Dossier`
- Zero LLM arithmetic; SQLite WAL persistence.

**Visual Layout Cue:** Horizontal 5-node pipeline diagram; left nodes shaded Slate/Blue (`Deterministic Python`), middle nodes Indigo (`Diagnoser` → `Auditor` with Pydantic badges), right node Emerald (`CA Queue & Dossier`).

---

## Slide 5 — 4 Honesty Gates & Safety

**On-Screen Copy:**
- **Headline:** 4 Honesty Gates Prevent Silent Errors
1. **Integer Paise:** Hard `₹50,000` single-bill & `₹25,000` unmatched-ITC caps.
2. **Sec 17(5) Trap:** `2B Match != Claimable ITC`.
3. **Auditor Gate:** Disagreement pauses for CA.
4. **Append-Only Rollback:** 1-click `REVERTED` recovery.

**Visual Layout Cue:** 2x2 grid of shield cards (`HG1`–`HG4`), each with a Lucide shield/lock icon and concise guardrail badge (`int paise`, `Sec 17(5)`, `DISAGREE -> CA`, `REVERTED`).

---

## Slide 6 — Live Product Walkthrough

**On-Screen Copy (38 words):**
- **Headline:** 3-Tab CA Desk + 4 Autonomous USP Workflows
1. **Intake:** 20-invoice close + **Bill Photo Reader** (`AUTO_OK` / `NEEDS_CA_REVIEW`).
2. **CA Queue:** `INV-16`/`INV-20` + **Vendor Risk Badges** + **WhatsApp `wa.me`**.
3. **Dossier:** Table 4, **Tax Risk Simulator**, 1-click **Revert**.

**Visual Layout Cue:** 3-frame annotated UI strip pasting live React screenshots (`:5173`): Tab 1 KPI strip + filter table, Tab 2 `INV-16`/`INV-20` cards, Tab 3 Table 4 + Audit Log `Revert` button.

---

## Slide 7 — Evidence & Benchmark

**On-Screen Copy (38 words):**

| Metric (`latest_report.json`) | Result |
|---|---|
| `mock_llm` / Invoices | `true` / `20` |
| Bucket / Fuzzy / Sec 17(5) | `100.0%` / `100.0%` / `100.0%` |
| CA Recall / Precision | `100.0%` / `100.0%` |
| Hard-Cap Violations | `0` |
| Supplier Grouping | `true` |
| Runtime / Tokens / Cost | `0.007s` / `14,800` / `₹0.00` |
| Manual Baseline | `8.0 hrs` / `₹7,500.00` |

**Visual Layout Cue:** Clean data card highlighting `0` hard-cap violations and `100.0%` recall badges above the verbatim `backend/data/evals/latest_report.json` benchmark table (`generated_at_utc: 2026-12-01T19:35:20Z`).

---

## Slide 8 — Company Potential & Roadmap

**On-Screen Copy (38 words):**
- **Headline:** 5× Cheaper SMB Close, 90-Day Scale Path
- **Unit Economics:** `₹1,499/mo` flat-fee AI firm vs. `₹7,500.00` manual CA close (`80%` savings).
- **Roadmap & Partners:** `n8n` chase automation, `Bitsbee Ops` mobile CA approvals, `Keploy` API tests, and direct GSTN/IMS connectors.

**Visual Layout Cue:** Left: bold pricing comparison bar (`₹1,499/mo` vs. `₹7,500/mo`); Right: 3-step 30/60/90-day horizontal milestone timeline (`n8n + Bitsbee Ops` → `Keploy CI + GSTN/IMS` → `WhatsApp Capture`).
