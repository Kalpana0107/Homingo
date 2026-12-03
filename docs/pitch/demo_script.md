# Homingo GST Firm — 2.5-Minute Live Demo Video Script (150 Seconds)

- **Target Runtime:** `2:30` (`150s`) at ~140–150 words/minute
- **Pre-Flight Setup:**
  1. Terminal 1: `uvicorn backend.gstfirm.api.main:app --port 8000` (or `MOCK_LLM=true` for deterministic offline recording)
  2. Terminal 2: `cd frontend && npm run dev` -> open `http://localhost:5173`
  3. Confirm left sidebar shows `Backend Connected`, client `BharatCraft Components Pvt Ltd` (`27AABCB1234F1Z5`), period `2026-11`, and Policy Guardrails (`₹50,000.00` Single Bill Cap, `₹25,000.00` Unmatched ITC Cap).

---

## Segment 1 (`0:00–0:25`) — Problem & USP Hook

- **Screen / Click Choreography:**
  - Start on Slide 1 / React `1. Intake & Live Close` screen (`http://localhost:5173`), cursor resting near the `Policy Guardrails` sidebar card.
- **Voiceover (~55 words):**
  > "Indian SMBs lose six to fifteen hours every month matching purchase registers against GSTR-2B—and with 2026's mandatory IMS *deemed acceptance*, one missed exception locks in illegal tax credit. Most tools sell another chatbot or Tally dashboard. **Homingo GST Firm** sells the finished monthly close: deterministic integer-paise rules paired with two audited AI agents and one-click rollback."

---

## Segment 2 (`0:25–0:55`) — Live Monthly Close Execution (`1. Intake & Live Close`)

- **Screen / Click Choreography:**
  - `0:25`: Click **"Run Monthly Close (Sample 20-Invoice SMB Batch)"**, then click **"Upload Bill Photo"** (`JPEG/PNG`) to show extracted `₹` amounts, `GSTIN`/`Arithmetic`/`Auditor` ticks, and `AUTO_OK` vs. `NEEDS_CA_REVIEW`.
  - `0:35`: Pause on the 4 KPI cards as FastAPI persists the SQLite close (`10` Auto-Approved, `10` Pending CA Review).
  - `0:42`: Use the status filter (`AUTO_APPROVED` then `PENDING_CA_REVIEW`) to show clean exact matches (`INV-01..INV-10`, including 50-paise rounding tolerance) versus the 10 paused exceptions.
- **Voiceover (~70 words):**
  > "Watch a real November 2026 close for BharatCraft Components. I click **Run Monthly Close**. Pure Python immediately checks GSTIN Mod-36 checksums, intra- versus inter-state tax splits, arithmetic, and hard financial caps in integer paise—zero floats, zero LLM math. Ten clean bills auto-approve, including two within our one-rupee rounding tolerance. The remaining ten—fuzzy typos, tax mismatches, blocked credits, and cap breaches—pause automatically for CA review."

---

## Segment 3 (`0:55–1:35`) — CA Partner Queue (`2. CA Partner Queue` · `INV-16` & `INV-20`)

- **Screen / Click Choreography:**
  - `0:55`: Click tab **"2. CA Partner Queue"** (`10 pending`).
  - `1:00`: Scroll to **`INV-16` (`Saffron Spice Hospitality LLP` · `DH/2026/044` · `₹12,600.00`)**. Highlight `EXACT_MATCH` alongside `BLOCKED_ITC_SEC_17_5`, the Diagnoser quote (`"Team Diwali dinner and festive catering buffet"`), and the Auditor verdict.
  - `1:15`: Scroll to **`INV-20` (`Bharat Heavy Machining Systems Ltd` · `BM/2026/901` · `₹88,500.00`)**. Highlight `OVER_SINGLE_INVOICE_CAP` (`> ₹50,000.00`).
  - `1:23`: Return to `INV-16`, type CA audit note (`Confirmed Sec 17(5) food catering; mark ineligible in GSTR-3B.`), leave Override IMS Action on `KEEP_PENDING` (or `REJECT`), and click **Override** (`CA_OVERRIDDEN`).
- **Voiceover (~90 words):**
  > "In the **CA Partner Queue**, every paused invoice shows both Agent 1's Diagnosis and Agent 2's independent Audit verification. Look at **`INV-16`**: a twelve-thousand-six-hundred-rupee Diwali dinner that matches GSTR-2B *exactly*. A naive matcher would claim it; Homingo knows a 2B match never equals claimable ITC and catches the Section 17(5) food catering trap. Below it, **`INV-20`** is a valid eighty-eight-thousand-five-hundred-rupee machine bill—blocked by our fifty-thousand-rupee hard cap. I enter a mandatory CA audit note on `INV-16` and click **Override**, persisting straight to SQLite."

---

## Segment 4 (`1:35–2:05`) — GSTR-3B Dossier, Supplier Chase & 1-Click Rollback (`3. GSTR-3B Dossier & Audit Log`)

- **Screen / Click Choreography:**
  - `1:35`: Click tab **"3. GSTR-3B Dossier & Audit Log"**.
  - `1:38`: Hover over the 4 Table 4 KPI cards (`Eligible ITC — Claimable`, `Ineligible Sec 17(5) Blocked ITC`, `At-Risk / Held ITC`, `AI Cost vs. CA Baseline`).
  - `1:47`: Scroll to **Grouped Supplier Chase Emails** -> highlight **`Apex Fasteners Pvt Ltd`** consolidating **`INV-18`** (`AF/2026/088`, `₹4,500.00`) and **`INV-19`** (`AF/2026/094`, `₹2,700.00`) into `₹7,200.00` at-risk ITC; click **Copy Email**.
  - `1:56`: Scroll to **Immutable Audit Log & 1-Click Rollback** -> click **Revert** on the `INV-16` `CA_OVERRIDDEN` row -> show the new `REVERTED` append-only log row and `CA Partner Queue` count restoring.
- **Voiceover (~70 words):**
  > "Tab 3 delivers the finished close: GSTR-3B Table 4 claimable versus blocked and held credit. Below it, instead of twenty separate reminders, **Apex Fasteners** is grouped into one consolidated chase email covering both missing bills—`INV-18` and `INV-19`—worth seven thousand two hundred rupees at risk. And in the **Immutable Audit Log**, if a partner changes their mind, one click on **Revert** restores the prior snapshot and appends a `REVERTED` event."

---

## Segment 5 (`2:05–2:30`) — Evidence Benchmark & Close

- **Screen / Click Choreography:**
  - `2:05`: Scroll down to **20-Invoice Benchmark & Honesty Gate Report** in Tab 3 (and optionally flash terminal output of `python backend/scripts/run_eval.py --mock`).
  - `2:15`: Highlight `100.0%` Bucket Accuracy, `100.0%` Fuzzy & Sec 17(5) Recall, `0` Hard-Cap Violations, `Supplier Grouping: Passed`, `0.007s` / `14,800` tokens (`MOCK_LLM`), compared against the `₹7,500.00` (`8.0h`) manual CA baseline.
- **Voiceover (~60 words):**
  > "Finally, our live 20-invoice benchmark proves the guardrails hold: **100% bucket accuracy**, **100% fuzzy and Section 17(5) recall**, **100% CA escalation recall and precision**, and **zero hard-cap violations out of twenty**—with Apex Fasteners supplier grouping verified. Against an eight-hour, seven-thousand-five-hundred-rupee manual close, Homingo delivers an auditable, reversible GST firm close in seconds. Thank you."

