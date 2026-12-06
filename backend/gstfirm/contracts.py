"""Frozen Pydantic v2 data contracts for the AI Accounting & GST Monthly Close Firm."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

CloseStatus = Literal[
    "INTAKE",
    "RULES_DONE",
    "AGENTS_DONE",
    "AWAITING_CA_REVIEW",
    "CLOSED",
]

MatchBucket = Literal[
    "EXACT_MATCH",
    "PROBABLE_FUZZY_MATCH",
    "AMOUNT_MISMATCH",
    "MISSING_IN_2B",
    "MISSING_IN_BOOKS",
    "INVALID_RECORD",
]

IMSAction = Literal[
    "ACCEPT",
    "REJECT",
    "KEEP_PENDING",
    "ESCALATE_TO_CA",
]

AuditorVerdict = Literal[
    "AGREE",
    "DISAGREE",
    "ESCALATE_TO_CA",
]

FinalInvoiceStatus = Literal[
    "AUTO_APPROVED",
    "PENDING_CA_REVIEW",
    "CA_APPROVED",
    "CA_REJECTED",
    "CA_OVERRIDDEN",
    "REVERTED",
]

RuleFlagCode = Literal[
    "INVALID_GSTIN_FORMAT",
    "INVALID_GSTIN_CHECKSUM",
    "TAX_SPLIT_STATE_MISMATCH",
    "POS_TAX_SPLIT_ERROR",
    "ARITHMETIC_MISMATCH",
    "OVER_SINGLE_INVOICE_CAP",
    "OVER_CLOSE_UNMATCHED_ITC_CAP",
    "DUPLICATE_INVOICE_ID",
    "BLOCKED_ITC_SEC_17_5",
    "RULE_37_180D_REVERSAL",
    "RCM_SEC_9_3",
    "AGENT_AUDITOR_DISAGREEMENT",
    "AGENT_SCHEMA_FALLBACK",
]


class PolicyConfig(BaseModel):
    model_config = ConfigDict(extra="forbid")

    client_name: str = "BharatCraft Components Pvt Ltd"
    client_gstin: str = "27AABCB1234F1Z5"
    client_state_code: str = "27"
    filing_period: str = "2026-11"
    single_invoice_cap_paise: int = 5_000_000  # ₹50,000
    unmatched_itc_cap_paise: int = 2_500_000  # ₹25,000
    rounding_tolerance_paise: int = 100  # ₹1.00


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
    payment_status: Literal["PAID", "UNPAID"] = "PAID"
    is_rcm: bool = False
    place_of_supply: str | None = None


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
    rule_flags: list[RuleFlagCode] = Field(default_factory=list)
    tax_variance_paise: int = 0
    hard_escalation_required: bool = False
    rule_notes: list[str] = Field(default_factory=list)
    gstr3b_table_route: str = "Table 4(A)(5) - All Other ITC"
    non_statutory_firm_policy: bool = False
    policy_flags: list[str] = Field(default_factory=list)
    statutory_flags: list[str] = Field(default_factory=list)


class DiagnoserOutput(BaseModel):  # FLAT model for Agent 1 Structured Output
    model_config = ConfigDict(extra="forbid")

    invoice_id: str
    expense_category: str
    suggested_bucket: MatchBucket
    matched_gstr2b_entry_id: str | None = None
    blocked_itc_sec_17_5: bool
    root_cause_group: Literal[
        "CLEAN",
        "SUPPLIER_LATE_FILING",
        "INVOICE_TYPO_FORMAT",
        "VALUE_OR_TAX_DISCREPANCY",
        "WRONG_GSTIN_OR_TAX_TYPE",
        "BLOCKED_ITC_GREY_AREA",
        "OVER_POLICY_CAP",
        "UNRESOLVED",
    ]
    suggested_ims_action: IMSAction
    evidence_quote: str
    reasoning: str
    supplier_chase_email: str | None = None


class AuditorOutput(BaseModel):  # FLAT model for Agent 2 Structured Output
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
    execution_mode: Literal["LIVE_LLM", "OFFLINE_MOCK"] = "OFFLINE_MOCK"
    agent1_model: str = "mock-diagnoser"
    agent2_model: str = "mock-auditor"
    llm_calls_count: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    estimated_cost_inr: float = 0.0
    latency_ms: int = 0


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
    rule37_temp_reversal_paise: int = 0
    rcm_itc_paise: int = 0
    llm_tokens_used: int
    llm_cost_paise: int
    processing_time_ms: int
    mock_llm: bool
    execution_mode: Literal["LIVE_LLM", "OFFLINE_MOCK"] = "OFFLINE_MOCK"
    agent1_model: str = "mock-diagnoser"
    agent2_model: str = "mock-auditor"
    llm_calls_count: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    estimated_cost_inr: float = 0.0
    latency_ms: int = 0
    supplier_exposure_groups: list[SupplierExposureGroup] = Field(default_factory=list)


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
    gstr3b_routing: str | None = None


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
    per_invoice_results: list[dict] = Field(default_factory=list)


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
    low_confidence_fields: list[str] = Field(default_factory=list)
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
    low_confidence_fields: list[str] = Field(default_factory=list)
    field_confidences: dict[str, float] = Field(default_factory=dict)
    gstin_ok: bool
    arithmetic_ok: bool
    auditor_agreed: bool
    status: BillPhotoStatus
    notes: str


class DemoSummaryResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    client_name: str
    client_gstin: str
    filing_period: str
    canonical_close_id: str
    execution_mode: Literal["LIVE_LLM", "OFFLINE_MOCK"]
    total_bills: int
    auto_approved: int
    paused_for_ca: int
    exception_breakdown: dict[str, int] = Field(default_factory=dict)
    heldout_eval: dict | None = None
    canonical_eval: dict | None = None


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


