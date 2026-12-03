/**
 * Strict TypeScript interfaces mirroring backend/gstfirm/contracts.py and TEAMS/CONTRACTS.md.
 * All field names preserve snake_case verbatim; all *_paise currency fields are integer paise.
 */

export type CloseStatus =
  | 'INTAKE'
  | 'RULES_DONE'
  | 'AGENTS_DONE'
  | 'AWAITING_CA_REVIEW'
  | 'CLOSED'

export type MatchBucket =
  | 'EXACT_MATCH'
  | 'PROBABLE_FUZZY_MATCH'
  | 'AMOUNT_MISMATCH'
  | 'MISSING_IN_2B'
  | 'MISSING_IN_BOOKS'
  | 'INVALID_RECORD'

export type IMSAction =
  | 'ACCEPT'
  | 'REJECT'
  | 'KEEP_PENDING'
  | 'ESCALATE_TO_CA'

export type AuditorVerdict =
  | 'AGREE'
  | 'DISAGREE'
  | 'ESCALATE_TO_CA'

export type FinalInvoiceStatus =
  | 'AUTO_APPROVED'
  | 'PENDING_CA_REVIEW'
  | 'CA_APPROVED'
  | 'CA_REJECTED'
  | 'CA_OVERRIDDEN'
  | 'REVERTED'

export type RuleFlagCode =
  | 'INVALID_GSTIN_FORMAT'
  | 'INVALID_GSTIN_CHECKSUM'
  | 'TAX_SPLIT_STATE_MISMATCH'
  | 'ARITHMETIC_MISMATCH'
  | 'OVER_SINGLE_INVOICE_CAP'
  | 'OVER_CLOSE_UNMATCHED_ITC_CAP'
  | 'DUPLICATE_INVOICE_ID'
  | 'BLOCKED_ITC_SEC_17_5'
  | 'AGENT_AUDITOR_DISAGREEMENT'
  | 'AGENT_SCHEMA_FALLBACK'

export type RootCauseGroup =
  | 'CLEAN'
  | 'SUPPLIER_LATE_FILING'
  | 'INVOICE_TYPO_FORMAT'
  | 'VALUE_OR_TAX_DISCREPANCY'
  | 'WRONG_GSTIN_OR_TAX_TYPE'
  | 'BLOCKED_ITC_GREY_AREA'
  | 'OVER_POLICY_CAP'
  | 'UNRESOLVED'

export type FilingStatus = 'FILED' | 'LATE_FILED'

export type CADecision = 'CA_APPROVED' | 'CA_REJECTED' | 'CA_OVERRIDDEN'

export interface PolicyConfig {
  client_name: string
  client_gstin: string
  client_state_code: string
  filing_period: string
  single_invoice_cap_paise: number
  unmatched_itc_cap_paise: number
  rounding_tolerance_paise: number
}

export interface PurchaseInvoiceInput {
  invoice_id: string
  invoice_number: string
  invoice_date: string
  supplier_name: string
  supplier_gstin: string
  hsn_sac_code: string
  line_description: string
  taxable_paise: number
  cgst_paise: number
  sgst_paise: number
  igst_paise: number
  total_paise: number
}

export interface GSTR2BEntryInput {
  entry_id: string
  invoice_number: string
  invoice_date: string
  supplier_name: string
  supplier_gstin: string
  taxable_paise: number
  cgst_paise: number
  sgst_paise: number
  igst_paise: number
  total_paise: number
  filing_status: FilingStatus
}

export interface DeterministicRuleResult {
  invoice_id: string
  deterministic_bucket: MatchBucket
  matched_gstr2b_entry_id: string | null
  rule_flags: RuleFlagCode[]
  tax_variance_paise: number
  hard_escalation_required: boolean
  rule_notes: string[]
}

export interface DiagnoserOutput {
  invoice_id: string
  expense_category: string
  suggested_bucket: MatchBucket
  matched_gstr2b_entry_id: string | null
  blocked_itc_sec_17_5: boolean
  root_cause_group: RootCauseGroup
  suggested_ims_action: IMSAction
  evidence_quote: string
  reasoning: string
  supplier_chase_email: string | null
}

export interface AuditorOutput {
  invoice_id: string
  verdict: AuditorVerdict
  verified_ims_action: IMSAction
  quote_verified: boolean
  auditor_reason: string
}

export interface UsageMetrics {
  llm_tokens_used: number
  llm_cost_paise: number
  processing_time_ms: number
  mock_llm: boolean
}

export interface SupplierExposureGroup {
  supplier_name: string
  supplier_gstin: string
  invoice_ids: string[]
  invoice_numbers: string[]
  at_risk_itc_paise: number
  root_cause: string
  draft_email: string
}

export interface GSTR3BSummary {
  total_invoices: number
  auto_approved_count: number
  pending_ca_review_count: number
  ca_resolved_count: number
  eligible_itc_paise: number
  ineligible_blocked_itc_paise: number
  at_risk_unmatched_itc_paise: number
  llm_tokens_used: number
  llm_cost_paise: number
  processing_time_ms: number
  mock_llm: boolean
  supplier_exposure_groups: SupplierExposureGroup[]
}

export interface InvoiceCloseRecord {
  input: PurchaseInvoiceInput
  rule_result: DeterministicRuleResult
  diagnoser: DiagnoserOutput
  auditor: AuditorOutput
  final_bucket: MatchBucket
  final_ims_action: IMSAction
  needs_ca_review: boolean
  ca_review_reason: string | null
  final_status: FinalInvoiceStatus
  ca_note: string | null
}

export interface AuditLogEntry {
  log_id: string
  close_id: string
  invoice_id: string
  actor: string
  action: string
  previous_snapshot_json: string | null
  new_snapshot_json: string
  reason: string
  created_at_utc: string
}

export interface CloseListItem {
  close_id: string
  status: CloseStatus
  filing_period: string
  client_name: string
  total_invoices: number
  pending_ca_review_count: number
  created_at_utc: string
  updated_at_utc: string
}

export interface CloseCreateRequest {
  policy?: PolicyConfig
  purchase_register: PurchaseInvoiceInput[]
  gstr2b: GSTR2BEntryInput[]
}

export interface CloseDetailResponse {
  close_id: string
  status: CloseStatus
  policy: PolicyConfig
  created_at_utc: string
  updated_at_utc: string
  summary: GSTR3BSummary
  invoices: InvoiceCloseRecord[]
  audit_logs: AuditLogEntry[]
}

export interface CAReviewRequest {
  decision: CADecision
  override_ims_action?: IMSAction | null
  ca_note: string
}

export interface EvalReport {
  generated_at_utc: string
  mock_llm: boolean
  total_invoices: number
  bucket_accuracy_pct: number
  fuzzy_match_recall_pct: number
  blocked_itc_recall_pct: number
  ca_escalation_recall_pct: number
  ca_escalation_precision_pct: number
  hard_cap_violations: number
  supplier_grouping_passed: boolean
  total_runtime_s: number
  total_tokens: number
  total_cost_paise: number
  manual_baseline_hours: number
  manual_baseline_cost_paise: number
  per_invoice_results: Array<Record<string, unknown>>
}

export interface HealthResponse {
  ok: boolean
  version: string
  mock_llm: boolean
}

export type RiskBand = 'LOW' | 'MEDIUM' | 'HIGH'

export type BillPhotoStatus = 'AUTO_OK' | 'NEEDS_CA_REVIEW'

export type SimClaimMode = 'all' | 'safe_only' | 'custom'

export type SimVerdict = 'SAFE' | 'CAUTION' | 'DANGER'

export interface SupplierRisk {
  gstin: string
  name: string
  phone: string
  risk_score: number
  band: RiskBand
  factors: string[]
  missing_bill_count: number
  missing_bill_value_paise: number
}

export interface BillReadResult {
  invoice_number: string
  supplier_gstin: string
  supplier_name: string
  invoice_date: string
  taxable_paise: number
  cgst_paise: number
  sgst_paise: number
  igst_paise: number
  total_paise: number
  confidence: number
  gstin_ok: boolean
  arithmetic_ok: boolean
  auditor_agreed: boolean
  status: BillPhotoStatus
  notes: string
}

export interface WhatsAppReminder {
  gstin: string
  supplier_name: string
  phone: string
  message: string
  wa_link: string
  missing_invoice_numbers: string[]
  missing_total_paise: number
}

export interface RiskSimulationRequest {
  claim_mode: SimClaimMode
  invoice_ids?: string[] | null
  interest_rate_pct?: number
  days_assumed?: number
  notice_threshold_pct?: number
  notice_threshold_paise?: number
}

export interface RiskSimulation {
  claim_mode: SimClaimMode
  itc_total_paise: number
  itc_safe_paise: number
  itc_risky_paise: number
  est_interest_paise: number
  tax_saved_now_paise: number
  legal_risk_paise: number
  net_benefit_paise: number
  notice_trigger: boolean
  trigger_reason: string
  verdict: SimVerdict
  disclaimer: string
  per_invoice_ids: string[]
}


