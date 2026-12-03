# Frozen Contracts (owner: TEAM-1)

These interfaces let three teams build at the same time. **Only TEAM-1 changes this file.** If you need a change, ask TEAM-1 in team chat and keep building against the current version.

- **Python models:** `backend/gstfirm/contracts.py`, Pydantic v2 models (`ConfigDict(extra="forbid")`) mirroring this file one-to-one.
- **Example payloads:** `contracts/api-examples/*.json`. Realistic, internally consistent fixtures used as React mocks (TEAM-3) and API test fixtures (TEAM-1).
- **Conventions:**
  - All JSON keys are `snake_case` (React keeps `snake_case` verbatim—no camelCase mapper).
  - **All money fields end in `_paise` and are `int`** (`1 INR = 100 paise`; `₹50,000.00 = 5_000_000`). Zero floats for currency or tax math anywhere in the repo.
  - Dates are ISO strings `YYYY-MM-DD`; timestamps are UTC ISO-8601 strings.
  - Synthetic client: `BharatCraft Components Pvt Ltd`, GSTIN `27AABCB1234F1Z5` (Maharashtra, State `27`), Period `2026-11`. Zero real PII.

---

## 1. Python Interfaces Between Teams

These are the only cross-team Python calls. Everything else inside a team's folder is private.

### 1.1 Shared Types & Enums: `backend/gstfirm/contracts.py` (TEAM-1, ready at U1)

- `CloseStatus`: `"INTAKE" | "RULES_DONE" | "AGENTS_DONE" | "AWAITING_CA_REVIEW" | "CLOSED"`
- `MatchBucket`: `"EXACT_MATCH" | "PROBABLE_FUZZY_MATCH" | "AMOUNT_MISMATCH" | "MISSING_IN_2B" | "MISSING_IN_BOOKS" | "INVALID_RECORD"`
- `IMSAction`: `"ACCEPT" | "REJECT" | "KEEP_PENDING" | "ESCALATE_TO_CA"`
- `AuditorVerdict`: `"AGREE" | "DISAGREE" | "ESCALATE_TO_CA"`
- `FinalInvoiceStatus`: `"AUTO_APPROVED" | "PENDING_CA_REVIEW" | "CA_APPROVED" | "CA_REJECTED" | "CA_OVERRIDDEN" | "REVERTED"`
- `RuleFlagCode`:
  `"INVALID_GSTIN_FORMAT" | "INVALID_GSTIN_CHECKSUM" | "TAX_SPLIT_STATE_MISMATCH" | "ARITHMETIC_MISMATCH" | "OVER_SINGLE_INVOICE_CAP" | "OVER_CLOSE_UNMATCHED_ITC_CAP" | "DUPLICATE_INVOICE_ID" | "BLOCKED_ITC_SEC_17_5" | "AGENT_AUDITOR_DISAGREEMENT" | "AGENT_SCHEMA_FALLBACK"`

```python
class PolicyConfig(BaseModel):
    model_config = ConfigDict(extra="forbid")
    client_name: str = "BharatCraft Components Pvt Ltd"
    client_gstin: str = "27AABCB1234F1Z5"
    client_state_code: str = "27"
    filing_period: str = "2026-11"
    single_invoice_cap_paise: int = 5_000_000      # ₹50,000
    unmatched_itc_cap_paise: int = 2_500_000       # ₹25,000
    rounding_tolerance_paise: int = 100            # ₹1.00

class PurchaseInvoiceInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    invoice_id: str
    invoice_number: str
    invoice_date: str
    supplier_name: str
    supplier_gstin: str
    hsn_sac_code: str
    line_description: str
    taxable_paise: int
    cgst_paise: int
    sgst_paise: int
    igst_paise: int
    total_paise: int

class GSTR2BEntryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    entry_id: str
    invoice_number: str
    invoice_date: str
    supplier_name: str
    supplier_gstin: str
    taxable_paise: int
    cgst_paise: int
    sgst_paise: int
    igst_paise: int
    total_paise: int
    filing_status: Literal["FILED", "LATE_FILED"] = "FILED"

class DeterministicRuleResult(BaseModel):
    model_config = ConfigDict(extra="forbid")
    invoice_id: str
    deterministic_bucket: MatchBucket
    matched_gstr2b_entry_id: str | None = None
    rule_flags: list[RuleFlagCode] = []
    tax_variance_paise: int = 0
    hard_escalation_required: bool = False
    rule_notes: list[str] = []

class DiagnoserOutput(BaseModel):  # FLAT model for Agent 1 Structured Output
    model_config = ConfigDict(extra="forbid")
    invoice_id: str
    expense_category: str
    suggested_bucket: MatchBucket
    matched_gstr2b_entry_id: str | None = None
    blocked_itc_sec_17_5: bool
    root_cause_group: Literal[
        "CLEAN", "SUPPLIER_LATE_FILING", "INVOICE_TYPO_FORMAT",
        "VALUE_OR_TAX_DISCREPANCY", "WRONG_GSTIN_OR_TAX_TYPE",
        "BLOCKED_ITC_GREY_AREA", "OVER_POLICY_CAP", "UNRESOLVED"
    ]
    suggested_ims_action: IMSAction
    evidence_quote: str
    reasoning: str
    supplier_chase_email: str | None = None

class AuditorOutput(BaseModel):    # FLAT model for Agent 2 Structured Output
    model_config = ConfigDict(extra="forbid")
    invoice_id: str
    verdict: AuditorVerdict
    verified_ims_action: IMSAction
    quote_verified: bool
    auditor_reason: str

class UsageMetrics(BaseModel):
    model_config = ConfigDict(extra="forbid")
    llm_tokens_used: int
    llm_cost_paise: int
    processing_time_ms: int
    mock_llm: bool

class SupplierExposureGroup(BaseModel):
    model_config = ConfigDict(extra="forbid")
    supplier_name: str
    supplier_gstin: str
    invoice_ids: list[str]
    invoice_numbers: list[str]
    at_risk_itc_paise: int
    root_cause: str
    draft_email: str

class GSTR3BSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")
    total_invoices: int
    auto_approved_count: int
    pending_ca_review_count: int
    ca_resolved_count: int
    eligible_itc_paise: int
    ineligible_blocked_itc_paise: int
    at_risk_unmatched_itc_paise: int
    llm_tokens_used: int
    llm_cost_paise: int
    processing_time_ms: int
    mock_llm: bool
    supplier_exposure_groups: list[SupplierExposureGroup] = []

class InvoiceCloseRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")
    input: PurchaseInvoiceInput
    rule_result: DeterministicRuleResult
    diagnoser: DiagnoserOutput
    auditor: AuditorOutput
    final_bucket: MatchBucket
    final_ims_action: IMSAction
    needs_ca_review: bool
    ca_review_reason: str | None = None
    final_status: FinalInvoiceStatus
    ca_note: str | None = None

class AuditLogEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")
    log_id: str
    close_id: str
    invoice_id: str
    actor: str
    action: str
    previous_snapshot_json: str | None = None
    new_snapshot_json: str
    reason: str
    created_at_utc: str

class CloseListItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    close_id: str
    status: CloseStatus
    filing_period: str
    client_name: str
    total_invoices: int
    pending_ca_review_count: int
    created_at_utc: str
    updated_at_utc: str

class CloseCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    policy: PolicyConfig = Field(default_factory=PolicyConfig)
    purchase_register: list[PurchaseInvoiceInput]
    gstr2b: list[GSTR2BEntryInput]

class CloseDetailResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    close_id: str
    status: CloseStatus
    policy: PolicyConfig
    created_at_utc: str
    updated_at_utc: str
    summary: GSTR3BSummary
    invoices: list[InvoiceCloseRecord]
    audit_logs: list[AuditLogEntry]

class CAReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: Literal["CA_APPROVED", "CA_REJECTED", "CA_OVERRIDDEN"]
    override_ims_action: IMSAction | None = None
    ca_note: str = Field(min_length=3)

class EvalReport(BaseModel):
    model_config = ConfigDict(extra="forbid")
    generated_at_utc: str
    mock_llm: bool
    total_invoices: int
    bucket_accuracy_pct: float
    fuzzy_match_recall_pct: float
    blocked_itc_recall_pct: float
    ca_escalation_recall_pct: float
    ca_escalation_precision_pct: float
    hard_cap_violations: int
    supplier_grouping_passed: bool
    total_runtime_s: float
    total_tokens: int
    total_cost_paise: int
    manual_baseline_hours: float
    manual_baseline_cost_paise: int
    per_invoice_results: list[dict] = []


RiskBand = Literal["LOW", "MEDIUM", "HIGH"]
BillPhotoStatus = Literal["AUTO_OK", "NEEDS_CA_REVIEW"]
SimClaimMode = Literal["all", "safe_only", "custom"]
SimVerdict = Literal["SAFE", "CAUTION", "DANGER"]

class SupplierRisk(BaseModel):
    model_config = ConfigDict(extra="forbid")
    gstin: str
    name: str
    phone: str
    risk_score: int
    band: RiskBand
    factors: list[str] = Field(default_factory=list)
    missing_bill_count: int
    missing_bill_value_paise: int

class BillReadRawOutput(BaseModel):  # FLAT model for Agent 1 Vision Structured Output
    model_config = ConfigDict(extra="forbid")
    invoice_number: str
    supplier_gstin: str
    supplier_name: str
    invoice_date: str
    taxable_paise: int
    cgst_paise: int
    sgst_paise: int
    igst_paise: int
    total_paise: int
    confidence: float
    notes: str

class BillReadResult(BaseModel):
    model_config = ConfigDict(extra="forbid")
    invoice_number: str
    supplier_gstin: str
    supplier_name: str
    invoice_date: str
    taxable_paise: int
    cgst_paise: int
    sgst_paise: int
    igst_paise: int
    total_paise: int
    confidence: float
    gstin_ok: bool
    arithmetic_ok: bool
    auditor_agreed: bool
    status: BillPhotoStatus
    notes: str

class WhatsAppReminder(BaseModel):
    model_config = ConfigDict(extra="forbid")
    gstin: str
    supplier_name: str
    phone: str
    message: str
    wa_link: str
    missing_invoice_numbers: list[str] = Field(default_factory=list)
    missing_total_paise: int

class RiskSimulationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    claim_mode: SimClaimMode = "all"
    invoice_ids: list[str] | None = None
    interest_rate_pct: int = 18
    days_assumed: int = 30
    notice_threshold_pct: int = 10
    notice_threshold_paise: int = 2_500_000

class RiskSimulation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    claim_mode: SimClaimMode
    itc_total_paise: int
    itc_safe_paise: int
    itc_risky_paise: int
    est_interest_paise: int
    tax_saved_now_paise: int
    legal_risk_paise: int
    net_benefit_paise: int
    notice_trigger: bool
    trigger_reason: str
    verdict: SimVerdict
    disclaimer: str
    per_invoice_ids: list[str] = Field(default_factory=list)
```

### 1.2 Deterministic Rules & Summary Engine: `backend/gstfirm/rules/` (TEAM-1)

```python
validate_gstin(gstin: str) -> list[RuleFlagCode]
compute_gstin_check_digit(first14: str) -> str
evaluate_deterministic_rules(
    policy: PolicyConfig,
    invoices: list[PurchaseInvoiceInput],
    gstr2b_entries: list[GSTR2BEntryInput],
) -> dict[str, DeterministicRuleResult]
build_gstr3b_summary(
    records: list[InvoiceCloseRecord],
    usage: UsageMetrics,
) -> GSTR3BSummary
```

### 1.3 Agent Pipeline: `backend/gstfirm/agents/pipeline.py` (TEAM-2)

```python
run_agent_pipeline(
    policy: PolicyConfig,
    invoices: list[PurchaseInvoiceInput],
    gstr2b_entries: list[GSTR2BEntryInput],
    rule_results: dict[str, DeterministicRuleResult],
) -> tuple[list[InvoiceCloseRecord], UsageMetrics]
# UsageMetrics(llm_tokens_used: int, llm_cost_paise: int, processing_time_ms: int, mock_llm: bool)
```

TEAM-2 never touches SQLite directly. TEAM-1 calls `run_agent_pipeline` from `backend/gstfirm/pipeline.py` and persists the returned records + audit logs.

### 1.4 Full Close Orchestrator: `backend/gstfirm/pipeline.py` (TEAM-1; stub until U8)

```python
run_monthly_close(
    policy: PolicyConfig,
    invoices: list[PurchaseInvoiceInput],
    gstr2b_entries: list[GSTR2BEntryInput],
) -> CloseDetailResponse
```

---

## 2. HTTP API (TEAM-1 serves on `:8000`, TEAM-3 consumes from `:5173`)

Base path is `/api`. CORS MUST allow `http://localhost:5173` and `http://127.0.0.1:5173`. Error bodies look like `{"detail": "plain-language message"}`.

| Method | Path | Request Body | Returns |
|---|---|---|---|
| `GET` | `/api/health` | — | `{"ok": true, "version": "0.1.0", "mock_llm": true}` |
| `POST` | `/api/closes/sample` | optional `PolicyConfig` | `CloseDetailResponse` (§2.2) |
| `POST` | `/api/closes` | `CloseCreateRequest` (§2.1) | `CloseDetailResponse` (§2.2) |
| `GET` | `/api/closes` | — | `list[CloseListItem]` |
| `GET` | `/api/closes/{close_id}` | — | `CloseDetailResponse` (§2.2) |
| `POST` | `/api/closes/{close_id}/review/{invoice_id}` | `CAReviewRequest` (§2.3) | `CloseDetailResponse` (§2.2) |
| `POST` | `/api/closes/{close_id}/revert/{log_id}` | — | `CloseDetailResponse` (§2.2) |
| `GET` | `/api/evals/latest` | — | `EvalReport` (§2.4) or `404` |
| `GET` | `/api/closes/{close_id}/suppliers` | — | `list[SupplierRisk]` |
| `POST` | `/api/closes/{close_id}/bills/photo` | multipart `file: UploadFile` | `BillReadResult` |
| `GET` | `/api/closes/{close_id}/suppliers/{gstin}/whatsapp` | — | `WhatsAppReminder` |
| `POST` | `/api/closes/{close_id}/risk-simulation` | `RiskSimulationRequest` | `RiskSimulation` |

### 2.1 `CloseCreateRequest`

```json
{
  "policy": {
    "client_name": "BharatCraft Components Pvt Ltd",
    "client_gstin": "27AABCB1234F1Z5",
    "client_state_code": "27",
    "filing_period": "2026-11",
    "single_invoice_cap_paise": 5000000,
    "unmatched_itc_cap_paise": 2500000,
    "rounding_tolerance_paise": 100
  },
  "purchase_register": [],
  "gstr2b": []
}
```

### 2.2 `CloseDetailResponse`

```json
{
  "close_id": "cls_202611_a1b2c3",
  "status": "AWAITING_CA_REVIEW",
  "policy": {"...": "PolicyConfig"},
  "created_at_utc": "2026-12-01T14:00:00Z",
  "updated_at_utc": "2026-12-01T14:00:18Z",
  "summary": {
    "total_invoices": 20,
    "auto_approved_count": 10,
    "pending_ca_review_count": 10,
    "ca_resolved_count": 0,
    "eligible_itc_paise": 3420000,
    "ineligible_blocked_itc_paise": 702000,
    "at_risk_unmatched_itc_paise": 1458000,
    "llm_tokens_used": 18420,
    "llm_cost_paise": 145,
    "processing_time_ms": 14200,
    "mock_llm": false,
    "supplier_exposure_groups": [
      {
        "supplier_name": "Apex Fasteners Pvt Ltd",
        "supplier_gstin": "27AADCA5555K1Z2",
        "invoice_ids": ["INV-18", "INV-19"],
        "invoice_numbers": ["AF/2026/088", "AF/2026/094"],
        "at_risk_itc_paise": 720000,
        "root_cause": "SUPPLIER_LATE_FILING",
        "draft_email": "Subject: Urgent GSTR-1 Filing Follow-Up (2 Missing Invoices - Rs 7,200 ITC)..."
      }
    ]
  },
  "invoices": [
    {
      "input": {"...": "PurchaseInvoiceInput"},
      "rule_result": {"...": "DeterministicRuleResult"},
      "diagnoser": {"...": "DiagnoserOutput"},
      "auditor": {"...": "AuditorOutput"},
      "final_bucket": "EXACT_MATCH",
      "final_ims_action": "ESCALATE_TO_CA",
      "needs_ca_review": true,
      "ca_review_reason": "Section 17(5) blocked ITC detected on exact GSTR-2B match",
      "final_status": "PENDING_CA_REVIEW",
      "ca_note": null
    }
  ],
  "audit_logs": [
    {
      "log_id": "log_001",
      "close_id": "cls_202611_a1b2c3",
      "invoice_id": "INV-16",
      "actor": "AGENT_AUDITOR",
      "action": "AUDITED",
      "previous_snapshot_json": null,
      "new_snapshot_json": "{...}",
      "reason": "Verified quote 'Team Diwali dinner'; escalated under Sec 17(5).",
      "created_at_utc": "2026-12-01T14:00:12Z"
    }
  ]
}
```

### 2.3 `CAReviewRequest`

```json
{
  "decision": "CA_OVERRIDDEN",
  "override_ims_action": "KEEP_PENDING",
  "ca_note": "Confirmed food catering is blocked under Sec 17(5); marking ITC ineligible in GSTR-3B."
}
```

- `decision`: `"CA_APPROVED" | "CA_REJECTED" | "CA_OVERRIDDEN"`.
- `ca_note`: minimum 3 characters (mandatory audit justification).

### 2.4 `EvalReport` (`backend/data/evals/latest_report.json`)

```json
{
  "generated_at_utc": "2026-12-02T08:30:00Z",
  "mock_llm": false,
  "total_invoices": 20,
  "bucket_accuracy_pct": 95.0,
  "fuzzy_match_recall_pct": 100.0,
  "blocked_itc_recall_pct": 100.0,
  "ca_escalation_recall_pct": 100.0,
  "ca_escalation_precision_pct": 100.0,
  "hard_cap_violations": 0,
  "supplier_grouping_passed": true,
  "total_runtime_s": 16.4,
  "total_tokens": 18420,
  "total_cost_paise": 145,
  "manual_baseline_hours": 8.0,
  "manual_baseline_cost_paise": 750000,
  "per_invoice_results": []
}
```

---

## 3. Canonical 20-Invoice Synthetic Dataset (`INV-01` to `INV-20`)

| IDs | Count | Scenario | Expected `final_bucket` | Expected `needs_ca_review` | Honesty Gate |
|---|---|---|---|---|---|
| `INV-01..INV-08` | 8 | Clean intra-state (`27`) & inter-state (`29`/`24`) B2B bills (₹8k–₹42k) | `EXACT_MATCH` | `false` (`AUTO_APPROVED`) | Clean auto-close |
| `INV-09..INV-10` | 2 | Exact match within `50 paise` (`₹0.50`) rounding tolerance | `EXACT_MATCH` | `false` (`AUTO_APPROVED`) | Rounding tolerance |
| `INV-11..INV-13` | 3 | Fuzzy typos (`SI-2026-042` vs `042`, `INV/119` vs `INV119`, 2-day date shift) | `PROBABLE_FUZZY_MATCH` | `true` | HG2: never silent auto-approve |
| `INV-14` | 1 | Tax mismatch (Books ₹3,600 vs 2B ₹3,240; ₹360 ITC variance) | `AMOUNT_MISMATCH` | `true` | `KEEP_PENDING` |
| `INV-15` | 1 | Bad GSTIN checksum + intra-state vendor (`27`) charged IGST | `INVALID_RECORD` | `true` | HG1: `hard_escalation_required=true` |
| `INV-16..INV-17` | 2 | Sec 17(5) traps (Diwali catering; personal car repair) — EXACT MATCH in 2B | `EXACT_MATCH` (`+ BLOCKED_ITC_SEC_17_5`) | `true` | HG2: 2B match != claimable ITC |
| `INV-18..INV-19` | 2 | Missing in 2B from same vendor (`Apex Fasteners Pvt Ltd`) | `MISSING_IN_2B` | `true` | 1 consolidated chase email |
| `INV-20` | 1 | Clean match worth ₹88,500 (`8_850_000` paise > ₹50,000 cap) | `EXACT_MATCH` (`+ OVER_SINGLE_INVOICE_CAP`) | `true` | HG1: 0 cap violations |

