import type {
  BillReadResult,
  CloseDetailResponse,
  CloseListItem,
  EvalReport,
  HealthResponse,
  PolicyConfig,
  RiskSimulation,
  SimClaimMode,
  SupplierRisk,
  WhatsAppReminder,
} from '../types/api'

export const DEFAULT_POLICY: PolicyConfig = {
  client_name: 'BharatCraft Components Pvt Ltd',
  client_gstin: '27AABCB1234F1Z5',
  client_state_code: '27',
  filing_period: '2026-11',
  single_invoice_cap_paise: 5000000,
  unmatched_itc_cap_paise: 2500000,
  rounding_tolerance_paise: 100,
}

export const MOCK_HEALTH: HealthResponse = {
  ok: true,
  version: '0.1.0',
  mock_llm: true,
}

/**
 * Mirrors contracts/api-examples/close_detail.json verbatim for offline UI preview.
 */
export const MOCK_CLOSE_DETAIL: CloseDetailResponse = {
  close_id: 'cls_202611_a1b2c3',
  status: 'AWAITING_CA_REVIEW',
  policy: {
    client_name: 'BharatCraft Components Pvt Ltd',
    client_gstin: '27AABCB1234F1Z5',
    client_state_code: '27',
    filing_period: '2026-11',
    single_invoice_cap_paise: 5000000,
    unmatched_itc_cap_paise: 2500000,
    rounding_tolerance_paise: 100,
  },
  created_at_utc: '2026-12-01T14:00:00Z',
  updated_at_utc: '2026-12-01T14:00:18Z',
  summary: {
    total_invoices: 4,
    auto_approved_count: 1,
    pending_ca_review_count: 3,
    ca_resolved_count: 0,
    eligible_itc_paise: 180000,
    ineligible_blocked_itc_paise: 60000,
    at_risk_unmatched_itc_paise: 720000,
    llm_tokens_used: 3680,
    llm_cost_paise: 29,
    processing_time_ms: 2840,
    mock_llm: true,
    supplier_exposure_groups: [
      {
        supplier_name: 'Apex Fasteners Pvt Ltd',
        supplier_gstin: '27AADCA5555K1Z2',
        invoice_ids: ['INV-18', 'INV-19'],
        invoice_numbers: ['AF/2026/088', 'AF/2026/094'],
        at_risk_itc_paise: 720000,
        root_cause: 'SUPPLIER_LATE_FILING',
        draft_email:
          'Subject: Urgent GSTR-1 Filing Follow-Up (2 Missing Invoices - Rs 7,200.00 ITC)\n\nDear Apex Fasteners Pvt Ltd Accounts Team,\n\nDuring our November 2026 GST reconciliation for BharatCraft Components Pvt Ltd (GSTIN 27AABCB1234F1Z5), the following 2 invoices totalling Rs 7,200.00 in ITC did not reflect in GSTR-2B:\n- AF/2026/088 (2026-11-14): ITC Rs 4,500.00\n- AF/2026/094 (2026-11-21): ITC Rs 2,700.00\n\nPlease confirm GSTR-1 filing status at the earliest.\n\nRegards,\nAccounts Team, BharatCraft Components Pvt Ltd',
      },
    ],
  },
  invoices: [
    {
      input: {
        invoice_id: 'INV-01',
        invoice_number: 'RM/2026/101',
        invoice_date: '2026-11-05',
        supplier_name: 'Kalyani Precision Metals Pvt Ltd',
        supplier_gstin: '27AAACK4321M1Z8',
        hsn_sac_code: '7208',
        line_description: 'Cold rolled steel sheets for industrial housings',
        taxable_paise: 1000000,
        cgst_paise: 90000,
        sgst_paise: 90000,
        igst_paise: 0,
        total_paise: 1180000,
      },
      rule_result: {
        invoice_id: 'INV-01',
        deterministic_bucket: 'EXACT_MATCH',
        matched_gstr2b_entry_id: 'G2B-01',
        rule_flags: [],
        tax_variance_paise: 0,
        hard_escalation_required: false,
        rule_notes: [
          'Exact GSTIN, invoice number, and tax match against G2B-01 within rounding tolerance.',
        ],
      },
      diagnoser: {
        invoice_id: 'INV-01',
        expense_category: 'Raw Materials - Steel',
        suggested_bucket: 'EXACT_MATCH',
        matched_gstr2b_entry_id: 'G2B-01',
        blocked_itc_sec_17_5: false,
        root_cause_group: 'CLEAN',
        suggested_ims_action: 'ACCEPT',
        evidence_quote: 'Cold rolled steel sheets for industrial housings',
        reasoning:
          'Core manufacturing raw material matching GSTR-2B entry G2B-01 with zero variance and no Section 17(5) restriction.',
        supplier_chase_email: null,
      },
      auditor: {
        invoice_id: 'INV-01',
        verdict: 'AGREE',
        verified_ims_action: 'ACCEPT',
        quote_verified: true,
        auditor_reason:
          'Evidence quote matches line description; deterministic rules and Sec 17(5) clearance support ACCEPT.',
      },
      final_bucket: 'EXACT_MATCH',
      final_ims_action: 'ACCEPT',
      needs_ca_review: false,
      ca_review_reason: null,
      final_status: 'AUTO_APPROVED',
      ca_note: null,
    },
    {
      input: {
        invoice_id: 'INV-16',
        invoice_number: 'DH/2026/044',
        invoice_date: '2026-11-11',
        supplier_name: 'Saffron Spice Hospitality LLP',
        supplier_gstin: '27AABFS7788N1Z4',
        hsn_sac_code: '996331',
        line_description: 'Team Diwali dinner and festive catering buffet',
        taxable_paise: 1200000,
        cgst_paise: 30000,
        sgst_paise: 30000,
        igst_paise: 0,
        total_paise: 1260000,
      },
      rule_result: {
        invoice_id: 'INV-16',
        deterministic_bucket: 'EXACT_MATCH',
        matched_gstr2b_entry_id: 'G2B-02',
        rule_flags: [],
        tax_variance_paise: 0,
        hard_escalation_required: false,
        rule_notes: [
          'Exact GSTIN, invoice number, and tax match against G2B-02 within rounding tolerance.',
        ],
      },
      diagnoser: {
        invoice_id: 'INV-16',
        expense_category: 'Food & Catering (Sec 17(5) Blocked)',
        suggested_bucket: 'EXACT_MATCH',
        matched_gstr2b_entry_id: 'G2B-02',
        blocked_itc_sec_17_5: true,
        root_cause_group: 'BLOCKED_ITC_GREY_AREA',
        suggested_ims_action: 'ESCALATE_TO_CA',
        evidence_quote: 'Team Diwali dinner and festive catering buffet',
        reasoning:
          'Despite an exact GSTR-2B match, food and outdoor catering expenses are blocked under Section 17(5)(b) of the CGST Act.',
        supplier_chase_email: null,
      },
      auditor: {
        invoice_id: 'INV-16',
        verdict: 'AGREE',
        verified_ims_action: 'ESCALATE_TO_CA',
        quote_verified: true,
        auditor_reason:
          "Verified quote 'Team Diwali dinner and festive catering buffet'; escalated under Sec 17(5).",
      },
      final_bucket: 'EXACT_MATCH',
      final_ims_action: 'ESCALATE_TO_CA',
      needs_ca_review: true,
      ca_review_reason: 'Section 17(5) blocked ITC detected on exact GSTR-2B match',
      final_status: 'PENDING_CA_REVIEW',
      ca_note: null,
    },
    {
      input: {
        invoice_id: 'INV-18',
        invoice_number: 'AF/2026/088',
        invoice_date: '2026-11-14',
        supplier_name: 'Apex Fasteners Pvt Ltd',
        supplier_gstin: '27AADCA5555K1Z2',
        hsn_sac_code: '7318',
        line_description: 'High-tensile stainless hex bolts and lock washers',
        taxable_paise: 2500000,
        cgst_paise: 225000,
        sgst_paise: 225000,
        igst_paise: 0,
        total_paise: 2950000,
      },
      rule_result: {
        invoice_id: 'INV-18',
        deterministic_bucket: 'MISSING_IN_2B',
        matched_gstr2b_entry_id: null,
        rule_flags: [],
        tax_variance_paise: 450000,
        hard_escalation_required: false,
        rule_notes: [
          'No matching GSTR-2B entry found for supplier 27AADCA5555K1Z2 and invoice AF/2026/088.',
        ],
      },
      diagnoser: {
        invoice_id: 'INV-18',
        expense_category: 'Industrial Fasteners',
        suggested_bucket: 'MISSING_IN_2B',
        matched_gstr2b_entry_id: null,
        blocked_itc_sec_17_5: false,
        root_cause_group: 'SUPPLIER_LATE_FILING',
        suggested_ims_action: 'KEEP_PENDING',
        evidence_quote: 'High-tensile stainless hex bolts and lock washers',
        reasoning:
          'Invoice is absent from GSTR-2B; supplier Apex Fasteners Pvt Ltd likely has not filed GSTR-1 for November 2026.',
        supplier_chase_email:
          'Please confirm GSTR-1 filing status for invoice AF/2026/088.',
      },
      auditor: {
        invoice_id: 'INV-18',
        verdict: 'AGREE',
        verified_ims_action: 'KEEP_PENDING',
        quote_verified: true,
        auditor_reason:
          'Invoice absent from GSTR-2B; keeping pending in IMS and routing to CA partner queue.',
      },
      final_bucket: 'MISSING_IN_2B',
      final_ims_action: 'KEEP_PENDING',
      needs_ca_review: true,
      ca_review_reason:
        'Invoice missing in GSTR-2B; supplier GSTR-1 filing follow-up required',
      final_status: 'PENDING_CA_REVIEW',
      ca_note: null,
    },
    {
      input: {
        invoice_id: 'INV-19',
        invoice_number: 'AF/2026/094',
        invoice_date: '2026-11-21',
        supplier_name: 'Apex Fasteners Pvt Ltd',
        supplier_gstin: '27AADCA5555K1Z2',
        hsn_sac_code: '7318',
        line_description: 'Precision flange nuts and spring washers batch',
        taxable_paise: 1500000,
        cgst_paise: 135000,
        sgst_paise: 135000,
        igst_paise: 0,
        total_paise: 1770000,
      },
      rule_result: {
        invoice_id: 'INV-19',
        deterministic_bucket: 'MISSING_IN_2B',
        matched_gstr2b_entry_id: null,
        rule_flags: [],
        tax_variance_paise: 270000,
        hard_escalation_required: false,
        rule_notes: [
          'No matching GSTR-2B entry found for supplier 27AADCA5555K1Z2 and invoice AF/2026/094.',
        ],
      },
      diagnoser: {
        invoice_id: 'INV-19',
        expense_category: 'Industrial Fasteners',
        suggested_bucket: 'MISSING_IN_2B',
        matched_gstr2b_entry_id: null,
        blocked_itc_sec_17_5: false,
        root_cause_group: 'SUPPLIER_LATE_FILING',
        suggested_ims_action: 'KEEP_PENDING',
        evidence_quote: 'Precision flange nuts and spring washers batch',
        reasoning:
          'Second missing invoice from Apex Fasteners Pvt Ltd; grouped into consolidated supplier chase exposure.',
        supplier_chase_email:
          'Please confirm GSTR-1 filing status for invoice AF/2026/094.',
      },
      auditor: {
        invoice_id: 'INV-19',
        verdict: 'AGREE',
        verified_ims_action: 'KEEP_PENDING',
        quote_verified: true,
        auditor_reason:
          'Invoice absent from GSTR-2B; keeping pending in IMS and routing to CA partner queue.',
      },
      final_bucket: 'MISSING_IN_2B',
      final_ims_action: 'KEEP_PENDING',
      needs_ca_review: true,
      ca_review_reason:
        'Invoice missing in GSTR-2B; supplier GSTR-1 filing follow-up required',
      final_status: 'PENDING_CA_REVIEW',
      ca_note: null,
    },
  ],
  audit_logs: [
    {
      log_id: 'log_001',
      close_id: 'cls_202611_a1b2c3',
      invoice_id: 'INV-01',
      actor: 'AGENT_AUDITOR',
      action: 'AUDITED',
      previous_snapshot_json: null,
      new_snapshot_json:
        '{"final_status": "AUTO_APPROVED", "final_ims_action": "ACCEPT"}',
      reason: 'Exact GSTR-2B match with clean manufacturing input; auto-approved.',
      created_at_utc: '2026-12-01T14:00:10Z',
    },
    {
      log_id: 'log_002',
      close_id: 'cls_202611_a1b2c3',
      invoice_id: 'INV-16',
      actor: 'AGENT_AUDITOR',
      action: 'AUDITED',
      previous_snapshot_json: null,
      new_snapshot_json:
        '{"final_status": "PENDING_CA_REVIEW", "final_ims_action": "ESCALATE_TO_CA"}',
      reason:
        "Verified quote 'Team Diwali dinner and festive catering buffet'; escalated under Sec 17(5).",
      created_at_utc: '2026-12-01T14:00:12Z',
    },
    {
      log_id: 'log_003',
      close_id: 'cls_202611_a1b2c3',
      invoice_id: 'INV-18',
      actor: 'AGENT_AUDITOR',
      action: 'AUDITED',
      previous_snapshot_json: null,
      new_snapshot_json:
        '{"final_status": "PENDING_CA_REVIEW", "final_ims_action": "KEEP_PENDING"}',
      reason:
        'Missing in GSTR-2B; grouped under Apex Fasteners Pvt Ltd chase queue.',
      created_at_utc: '2026-12-01T14:00:15Z',
    },
    {
      log_id: 'log_004',
      close_id: 'cls_202611_a1b2c3',
      invoice_id: 'INV-19',
      actor: 'AGENT_AUDITOR',
      action: 'AUDITED',
      previous_snapshot_json: null,
      new_snapshot_json:
        '{"final_status": "PENDING_CA_REVIEW", "final_ims_action": "KEEP_PENDING"}',
      reason:
        'Missing in GSTR-2B; grouped under Apex Fasteners Pvt Ltd chase queue.',
      created_at_utc: '2026-12-01T14:00:18Z',
    },
  ],
}

export const MOCK_CLOSE_LIST: CloseListItem[] = [
  {
    close_id: MOCK_CLOSE_DETAIL.close_id,
    status: MOCK_CLOSE_DETAIL.status,
    filing_period: MOCK_CLOSE_DETAIL.policy.filing_period,
    client_name: MOCK_CLOSE_DETAIL.policy.client_name,
    total_invoices: MOCK_CLOSE_DETAIL.summary.total_invoices,
    pending_ca_review_count: MOCK_CLOSE_DETAIL.summary.pending_ca_review_count,
    created_at_utc: MOCK_CLOSE_DETAIL.created_at_utc,
    updated_at_utc: MOCK_CLOSE_DETAIL.updated_at_utc,
  },
]

/**
 * Mirrors contracts/api-examples/eval_report.json verbatim.
 */
export const MOCK_EVAL_REPORT: EvalReport = {
  generated_at_utc: '2026-12-02T08:30:00Z',
  mock_llm: true,
  total_invoices: 20,
  bucket_accuracy_pct: 95.0,
  fuzzy_match_recall_pct: 100.0,
  blocked_itc_recall_pct: 100.0,
  ca_escalation_recall_pct: 100.0,
  ca_escalation_precision_pct: 100.0,
  hard_cap_violations: 0,
  supplier_grouping_passed: true,
  total_runtime_s: 1.25,
  total_tokens: 18420,
  total_cost_paise: 145,
  manual_baseline_hours: 8.0,
  manual_baseline_cost_paise: 750000,
  per_invoice_results: [],
}

export const MOCK_SUPPLIERS: SupplierRisk[] = [
  {
    gstin: '27AADCA5555K1Z2',
    name: 'Apex Fasteners Pvt Ltd',
    phone: '+919000000018',
    risk_score: 80,
    band: 'HIGH',
    factors: [
      '5 late GSTR-1 filing month(s) in last 6 months',
      '65.0% historical GSTR-2B mismatch rate',
      '4 historical missing bill(s) over 6 months',
      '2 missing GSTR-2B bill(s) in current close',
    ],
    missing_bill_count: 2,
    missing_bill_value_paise: 4720000,
  },
  {
    gstin: '27AABFS7788N1Z4',
    name: 'Saffron Spice Hospitality LLP',
    phone: '+919000000016',
    risk_score: 2,
    band: 'LOW',
    factors: ['5.0% historical GSTR-2B mismatch rate'],
    missing_bill_count: 0,
    missing_bill_value_paise: 0,
  },
  {
    gstin: '27AAACK4321M1Z8',
    name: 'Kalyani Precision Metals Pvt Ltd',
    phone: '+919000000001',
    risk_score: 0,
    band: 'LOW',
    factors: ['Consistent on-time GSTR-1 filing over last 6 months'],
    missing_bill_count: 0,
    missing_bill_value_paise: 0,
  },
]

export const MOCK_BILL_READ_RESULT: BillReadResult = {
  invoice_number: 'PH/2026/001',
  supplier_gstin: '27AAACK4321M1ZJ',
  supplier_name: 'Kalyani Precision Metals Pvt Ltd',
  invoice_date: '2026-11-24',
  taxable_paise: 1000000,
  cgst_paise: 90000,
  sgst_paise: 90000,
  igst_paise: 0,
  total_paise: 1180000,
  confidence: 0.96,
  gstin_ok: true,
  arithmetic_ok: true,
  auditor_agreed: true,
  status: 'AUTO_OK',
  notes: 'Clean printed supplier tax invoice extracted via Vision.',
}

export function buildMockWhatsAppReminder(supplier: SupplierRisk): WhatsAppReminder {
  const message =
    supplier.missing_bill_count > 0
      ? `Hello ${supplier.name} Accounts Team, missing GSTR-2B invoice(s) detected (Total value: ₹47,200.00). URGENT: Please file GSTR-1 by tomorrow 5:00 PM IST.`
      : `Hello ${supplier.name} Accounts Team, kindly confirm your GSTR-1 filing status at your earliest convenience.`
  const digits = supplier.phone.replace(/\D/g, '')
  return {
    gstin: supplier.gstin,
    supplier_name: supplier.name,
    phone: supplier.phone,
    message,
    wa_link: `https://wa.me/${digits}?text=${encodeURIComponent(message)}`,
    missing_invoice_numbers:
      supplier.missing_bill_count > 0 ? ['AF/2026/088', 'AF/2026/094'] : [],
    missing_total_paise: supplier.missing_bill_value_paise,
  }
}

export const MOCK_RISK_SIMULATIONS: Record<SimClaimMode, RiskSimulation> = {
  all: {
    claim_mode: 'all',
    itc_total_paise: 960000,
    itc_safe_paise: 180000,
    itc_risky_paise: 780000,
    est_interest_paise: 11539,
    tax_saved_now_paise: 960000,
    legal_risk_paise: 1571539,
    net_benefit_paise: -611539,
    notice_trigger: true,
    trigger_reason: 'Risky ITC exceeds 10% of safe ITC (180000 paise).',
    verdict: 'DANGER',
    disclaimer:
      'Estimate only — Chartered Accountant verification required before GSTR-3B filing.',
    per_invoice_ids: ['INV-01', 'INV-16', 'INV-18', 'INV-19'],
  },
  safe_only: {
    claim_mode: 'safe_only',
    itc_total_paise: 180000,
    itc_safe_paise: 180000,
    itc_risky_paise: 0,
    est_interest_paise: 0,
    tax_saved_now_paise: 180000,
    legal_risk_paise: 0,
    net_benefit_paise: 180000,
    notice_trigger: false,
    trigger_reason: 'Zero risky or blocked ITC claimed; no notice trigger.',
    verdict: 'SAFE',
    disclaimer:
      'Estimate only — Chartered Accountant verification required before GSTR-3B filing.',
    per_invoice_ids: ['INV-01'],
  },
  custom: {
    claim_mode: 'custom',
    itc_total_paise: 240000,
    itc_safe_paise: 180000,
    itc_risky_paise: 60000,
    est_interest_paise: 887,
    tax_saved_now_paise: 240000,
    legal_risk_paise: 120887,
    net_benefit_paise: 119113,
    notice_trigger: true,
    trigger_reason: 'Risky ITC exceeds 10% of safe ITC (180000 paise).',
    verdict: 'DANGER',
    disclaimer:
      'Estimate only — Chartered Accountant verification required before GSTR-3B filing.',
    per_invoice_ids: ['INV-01', 'INV-16'],
  },
}


