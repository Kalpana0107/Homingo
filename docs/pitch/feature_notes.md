# USP Feature Summary Notes (For README.md — Copy by P1)

- **6-Month Vendor Risk Score:** Deterministic `0–100` (`LOW` / `MEDIUM` / `HIGH`) supplier risk scoring in pure Python from late filings, mismatch rates, missing bills, and GSTIN issues (`GET /api/closes/{close_id}/suppliers`) with a **"Why?"** factor popover in the CA Queue.
- **Single-Bill Photo Reader:** Multimodal Gemini Vision extraction (`POST /api/closes/{close_id}/bills/photo`) into flat `BillReadRawOutput` + deterministic GSTIN/arithmetic validators + independent Auditor gate (`AUTO_OK` vs. `NEEDS_CA_REVIEW` escalation, revertable via audit log).
- **One-Click WhatsApp Supplier Reminder:** Generates concise, risk-calibrated `₹` follow-up drafts (`GET /api/closes/{close_id}/suppliers/{gstin}/whatsapp`) and opens a human-triggered `wa.me` deep link (plus **Copy Message** fallback) without external auto-sending.
- **GSTR-3B Tax Risk Simulator:** Integer-paise cash-flow vs. DRC-01C/ASMT-10 legal & interest risk simulator (`POST /api/closes/{close_id}/risk-simulation`) across `all` / `safe_only` / `custom` modes with `SAFE` / `CAUTION` / `DANGER` verdicts, mandatory CA estimate disclaimer, and 1-click audit rollback.
