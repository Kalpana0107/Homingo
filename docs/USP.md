# USP — Why This Wins Homingo Track A2

## Positioning Statement

> **We are a governed, glass-box AI Accounting & GST Firm—not a Tally plugin—that autonomously closes an SMB's monthly books and GSTR-2B/IMS reconciliation with 0% silent policy violations, escalating only true legal/financial judgment calls to a human CA Partner with one-click rollback.**

Most hackathon teams building in finance make a chatbot wrapper ("upload a PDF, chat with your bills"). Traditional Indian accounting tools (TallyPrime, Zoho Books, ClearTax) are software tools where humans still enter, match, chase suppliers, and carry the compliance risk.

## Four Concrete Differentiators (For Demo Video & PPT)

1. **Deterministic Math + Agentic Judgment (Zero Hallucinated Tax)**
   - LLMs never do arithmetic, GSTIN checksums, or financial caps.
   - Pure Python enforces exact integer-paise math and hard caps (`₹50,000` single bill / `₹25,000` unmatched ITC).
   - AI handles only messy reasoning (fuzzy invoice typos, supplier root-cause grouping, and Section 17(5) blocked-ITC grey areas).

2. **Catches the Real GST Trap (`2B Match != Claimable ITC`)**
   - A naive matcher auto-approves anything matching GSTR-2B.
   - Our firm catches invoices that match GSTR-2B cleanly—like a team Diwali dinner or personal car repair—yet are illegally blocked under Section 17(5), pausing them for CA sign-off.

3. **2026-Ready IMS Actions + Supplier Grouping**
   - Instead of dumping a flat list of 50 red rows, our firm outputs exact Invoice Management System (IMS) actions (`ACCEPT`, `REJECT`, `KEEP_PENDING`).
   - Groups missing bills by supplier into one ready-to-send chase email ranked by rupees at risk.

4. **Disagreement-Triggered CA Queue + Reversible Ledger**
   - An independent Auditor Agent verifies every citation against raw invoice data.
   - Any mismatch or cap breach freezes the invoice in the React CA Partner Console, where every decision is logged immutably and reversible in one click.

