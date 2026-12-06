import {
  ArrowRight,
  Bot,
  ChevronDown,
  Compass,
  History,
  Lock,
  Mail,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { type KeyboardEvent, useEffect, useState } from 'react'
import { API_BASE_URL } from '../api/client'
import { PipelineWorkflow } from './PipelineWorkflow'
import { SplitBrandMark } from './SplitBrandMark'
import { ThemeToggle } from './ThemeToggle'
import { WordmarkReveal } from './WordmarkReveal'

interface LandingPageProps {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onEnterDesk: (startTour: boolean) => void
}

type Tone = 'emerald' | 'amber' | 'rose' | 'sky'

interface MiniDeskCase {
  id: string
  railLabel: string
  tag: string
  tone: Tone
  invoice: string
  vendor: string
  rawLine: string
  agent1Verdict: string
  agent2Verdict: string
  disagreement: boolean
  imsAction: string
  imsRoute: string
}

interface DemoFailureCase {
  invoice_id: string
  failure_mode: string
  detail: string
  severity: string
}

interface DemoCloseSummary {
  total_invoices: number
  auto_approved_count: number
  ca_review_count: number
  sec_17_5_flagged_count: number
  missing_in_2b_count: number
  fuzzy_match_count: number
}

interface DemoEvalReport {
  total_invoices: number
  bucket_accuracy_pct: number
  sec_17_5_recall_pct: number
  cross_model_disagreements_caught: number
  avg_latency_sec: number
  total_llm_calls: number
  total_cost_inr: number
  agent1_model: string
  agent2_model: string
  mock_llm: boolean
  manual_baseline_hours: number
  manual_baseline_cost_inr: number
  generated_at_utc: string
  failure_cases: DemoFailureCase[]
}

interface DemoSummary {
  close: DemoCloseSummary
  eval_report: DemoEvalReport
}

/**
 * Canonical fallback for the 20-invoice BharatCraft Components batch.
 * The live FastAPI summary replaces this as soon as /api/demo-summary responds.
 */
const CANONICAL_DEMO_SUMMARY: DemoSummary = {
  close: {
    total_invoices: 20,
    auto_approved_count: 6,
    ca_review_count: 14,
    sec_17_5_flagged_count: 3,
    missing_in_2b_count: 2,
    fuzzy_match_count: 3,
  },
  eval_report: {
    total_invoices: 20,
    bucket_accuracy_pct: 90.0,
    sec_17_5_recall_pct: 50.0,
    cross_model_disagreements_caught: 2,
    avg_latency_sec: 7.91,
    total_llm_calls: 72,
    total_cost_inr: 0.37,
    agent1_model: 'gemini-3.5-flash',
    agent2_model: 'gemini-3.1-flash-lite',
    mock_llm: false,
    manual_baseline_hours: 5,
    manual_baseline_cost_inr: 0,
    generated_at_utc: '2026-12-05T13:17:44Z',
    failure_cases: [
      {
        invoice_id: 'HO-06',
        failure_mode: 'PARTIAL_ROUNDING_90_PAISE_OK',
        detail: 'needs_ca_review expected=False actual=True (schema fallback triggered conservative escalation)',
        severity: 'escalated',
      },
      {
        invoice_id: 'HO-13',
        failure_mode: 'OCR_MANGLED_O_VS_ZERO_FUZZY',
        detail: 'bucket expected=PROBABLE_FUZZY_MATCH actual=MISSING_IN_2B',
        severity: 'missed_fuzzy',
      },
      {
        invoice_id: 'HO-16',
        failure_mode: 'VOLUNTARY_HEALTH_INSURANCE_BLOCKED',
        detail: 'sec17_5 expected=True actual=False; voluntary family floater insurance missed without statutory mandate cue',
        severity: 'missed_block',
      },
      {
        invoice_id: 'HO-17',
        failure_mode: 'IMMOVABLE_PROPERTY_WORKS_CONTRACT_BLOCKED',
        detail: 'sec17_5 expected=True actual=False; marble flooring civil interior works not caught under Sec 17(5)(c)/(d)',
        severity: 'missed_block',
      },
    ],
  },
}

const MINI_DESK_CASES: MiniDeskCase[] = [
  {
    id: 'INV-16',
    railLabel: 'INV-16 · Sec 17(5)',
    tag: 'Blocked ITC · exact 2B match',
    tone: 'amber',
    invoice: 'DH/2026/044',
    vendor: 'Saffron Spice Hospitality LLP',
    rawLine: 'Team Diwali dinner and festive catering buffet',
    agent1Verdict: 'Sec 17(5)(b) blocked ITC',
    agent2Verdict: 'AGREE · quote verified verbatim',
    disagreement: false,
    imsAction: 'ACCEPT',
    imsRoute: 'Table 4(B)(1) Reversal',
  },
  {
    id: 'INV-06',
    railLabel: 'PoS Tax Split',
    tag: 'Inter-state vendor billed CGST+SGST',
    tone: 'rose',
    invoice: 'BE/2026/512',
    vendor: 'Bengaluru Controls & Drives Pvt Ltd',
    rawLine: 'PLC control relay modules and DIN terminal blocks (State 29 -> 27)',
    agent1Verdict: 'INVALID_RECORD · POS_TAX_SPLIT_ERROR',
    agent2Verdict: 'AGREE · Inter-state must charge IGST',
    disagreement: false,
    imsAction: 'ESCALATE_TO_CA',
    imsRoute: 'Supplier debit/credit note required',
  },
  {
    id: 'INV-05',
    railLabel: 'Rule 37 · 180d',
    tag: 'Unpaid >180d vendor bill',
    tone: 'amber',
    invoice: 'PT/2026/077 · 213 days',
    vendor: 'Pune Tooling & Dies Pvt Ltd',
    rawLine: 'Progressive stamping die spare punches (UNPAID since 2026-05-01)',
    agent1Verdict: 'RULE_37_180D_REVERSAL',
    agent2Verdict: 'AGREE · >180d unpaid at 2026-11-30',
    disagreement: false,
    imsAction: 'ACCEPT',
    imsRoute: 'Table 4(B)(2) Temporary Reversal',
  },
  {
    id: 'INV-08',
    railLabel: 'Agent Disagree',
    tag: 'Mixed supply · PPE + snacks',
    tone: 'sky',
    invoice: 'SC/2026/301 · ₹8,400',
    vendor: 'Surat Industrial Coolants Pvt Ltd',
    rawLine: 'Factory safety helmets (HSN 6506) + breakroom Diwali snacks & tea',
    agent1Verdict: 'Sec 17(5)(b) blanket block',
    agent2Verdict: 'DISAGREE · Safety gear (6506) needs line split',
    disagreement: true,
    imsAction: 'ESCALATE_TO_CA',
    imsRoute: 'PENDING_CA_REVIEW',
  },
]

const COMPARISON_ROWS = [
  {
    capability: 'GSTR-2B / IMS Reconciliation',
    clearTax: 'Automated (GSP API)',
    tally: 'Built-in 2B match',
    homingo: 'Automated (JSON import)',
    homingoPositive: true,
  },
  {
    capability: 'Sec 17(5) Line-Item Context Catch',
    clearTax: 'Keyword / manual tag',
    tally: 'Manual ledger tag',
    homingo: 'Dual-model AI + verbatim check',
    homingoPositive: true,
  },
  {
    capability: 'Rule 37 (180d) + RCM Table 4 Routing',
    clearTax: 'Enterprise tier',
    tally: 'Partial / manual',
    homingo: 'Deterministic Python routing',
    homingoPositive: true,
  },
  {
    capability: 'Direct GSTN Portal Filing (Certified GSP)',
    clearTax: 'Native GSP',
    tally: 'Connected GST',
    homingo: 'Not yet — JSON/Dossier export only',
    homingoPositive: false,
  },
  {
    capability: 'Production Scale & Multi-Year Audit History',
    clearTax: 'Proven at scale',
    tally: 'Industry standard',
    homingo: 'Unproven (hackathon prototype)',
    homingoPositive: false,
  },
]

const TONE_BAR: Record<Tone, string> = {
  emerald: 'border-l-emerald-600',
  amber: 'border-l-amber-500',
  rose: 'border-l-rose-600',
  sky: 'border-l-sky-600',
}

const TONE_TEXT: Record<Tone, string> = {
  emerald: 'text-emerald-700 dark:text-emerald-400',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-700 dark:text-rose-400',
  sky: 'text-sky-700 dark:text-sky-400',
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : {}
}

function numberFrom(
  record: Record<string, unknown>,
  keys: string[],
  fallback: number,
): number {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
  }
  return fallback
}

function stringFrom(
  record: Record<string, unknown>,
  keys: string[],
  fallback: string,
): string {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value
  }
  return fallback
}

function booleanFrom(
  record: Record<string, unknown>,
  keys: string[],
  fallback: boolean,
): boolean {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'boolean') return value
  }
  return fallback
}

function failureCasesFrom(
  value: unknown,
  fallback: DemoFailureCase[],
): DemoFailureCase[] {
  if (!Array.isArray(value)) return fallback
  const cases: DemoFailureCase[] = []
  for (const item of value) {
    const record = asRecord(item)
    const failureMode = stringFrom(
      record,
      ['failure_mode', 'failureMode', 'scenario', 'mode', 'title'],
      '',
    )
    const detail = stringFrom(
      record,
      ['detail', 'error_analysis', 'description', 'reason'],
      '',
    )
    if (!failureMode && !detail) continue
    cases.push({
      invoice_id: stringFrom(
        record,
        ['invoice_id', 'invoiceId', 'case', 'id'],
        'batch',
      ),
      failure_mode: failureMode || 'Ambiguous case',
      detail: detail || 'No detail supplied by the eval report.',
      severity: stringFrom(record, ['severity', 'tag'], 'eval'),
    })
  }
  return cases
}

function disagreementsFrom(value: unknown): number | null {
  if (!Array.isArray(value) || value.length === 0) return null
  let sawVerdict = false
  let count = 0
  for (const item of value) {
    const record = asRecord(item)
    const verdict = stringFrom(record, ['auditor_verdict', 'auditorVerdict'], '')
    if (!verdict) continue
    sawVerdict = true
    if (verdict.toUpperCase() === 'DISAGREE') count += 1
  }
  return sawVerdict ? count : null
}

function blockedItcCountFrom(value: unknown): number | null {
  if (!Array.isArray(value) || value.length === 0) return null
  let sawKey = false
  let count = 0
  for (const item of value) {
    const record = asRecord(item)
    const key = [
      'expected_blocked_itc_sec_17_5',
      'actual_blocked_itc_sec_17_5',
      'blocked_itc_sec_17_5',
    ].find((candidate) => typeof record[candidate] === 'boolean')
    if (!key) continue
    sawKey = true
    if (record[key] === true) count += 1
  }
  return sawKey ? count : null
}

function normalizeDemoSummary(raw: unknown): DemoSummary {
  const root = asRecord(raw)
  const closeSource = asRecord(root.close_summary ?? root.close ?? root)
  const breakdown = asRecord(root.exception_breakdown)
  const canonicalSource = asRecord(root.canonical_eval)
  const evalSource = asRecord(
    root.heldout_eval ?? root.eval_report ?? root.eval ?? root.canonical_eval ?? root,
  )
  const canonical = CANONICAL_DEMO_SUMMARY

  const totalInvoices = numberFrom(
    closeSource,
    ['total_bills', 'total_invoices', 'totalInvoices'],
    canonical.close.total_invoices,
  )
  const caReviewCount = numberFrom(
    closeSource,
    ['paused_for_ca', 'ca_review_count', 'pending_ca_review_count', 'caReviewCount'],
    canonical.close.ca_review_count,
  )

  const close: DemoCloseSummary = {
    total_invoices: totalInvoices,
    auto_approved_count: numberFrom(
      closeSource,
      ['auto_approved', 'auto_approved_count', 'autoApprovedCount'],
      totalInvoices - caReviewCount,
    ),
    ca_review_count: caReviewCount,
    sec_17_5_flagged_count: numberFrom(
      closeSource,
      ['sec_17_5_flagged_count', 'blocked_itc_count', 'sec175Count'],
      blockedItcCountFrom(evalSource.per_invoice_results) ??
        blockedItcCountFrom(canonicalSource.per_invoice_results) ??
        numberFrom(
          breakdown,
          ['sec_17_5_blocked', 'sec_17_5_blocked_itc_ims_accept'],
          canonical.close.sec_17_5_flagged_count,
        ),
    ),
    missing_in_2b_count: numberFrom(
      closeSource,
      ['missing_in_2b_count', 'missingCount'],
      numberFrom(
        breakdown,
        ['missing_in_2b', 'missing_in_2b_consolidated_supplier'],
        canonical.close.missing_in_2b_count,
      ),
    ),
    fuzzy_match_count: numberFrom(
      closeSource,
      ['fuzzy_match_count', 'fuzzyCount'],
      numberFrom(
        breakdown,
        ['fuzzy_match', 'fuzzy_typo_or_date_shift'],
        canonical.close.fuzzy_match_count,
      ),
    ),
  }

  const evalTotalInvoices = numberFrom(
    evalSource,
    ['dataset_size', 'total_invoices', 'totalInvoices'],
    canonical.eval_report.total_invoices,
  )
  const totalCostPaise = numberFrom(
    evalSource,
    ['total_cost_paise', 'totalCostPaise'],
    numberFrom(canonicalSource, ['total_cost_paise', 'totalCostPaise'], Number.NaN),
  )
  const manualCostPaise = numberFrom(
    evalSource,
    ['manual_baseline_cost_paise', 'manualBaselineCostPaise'],
    numberFrom(
      canonicalSource,
      ['manual_baseline_cost_paise', 'manualBaselineCostPaise'],
      Number.NaN,
    ),
  )
  const latencyMs = numberFrom(
    evalSource,
    ['avg_latency_ms', 'average_latency_ms'],
    Number.NaN,
  )
  const runtimeSec = numberFrom(
    evalSource,
    ['total_runtime_s', 'totalRuntimeS'],
    numberFrom(canonicalSource, ['total_runtime_s', 'totalRuntimeS'], Number.NaN),
  )
  const derivedLatencySec =
    Number.isFinite(latencyMs) && latencyMs > 0
      ? latencyMs / 1000
      : Number.isFinite(runtimeSec) && evalTotalInvoices > 0
        ? runtimeSec / evalTotalInvoices
        : Number.NaN
  const derivedDisagreements =
    disagreementsFrom(evalSource.per_invoice_results) ??
    disagreementsFrom(canonicalSource.per_invoice_results)
  const evalExecMode = stringFrom(evalSource, ['execution_mode'], '')

  const evalReport: DemoEvalReport = {
    total_invoices: evalTotalInvoices,
    bucket_accuracy_pct: numberFrom(
      evalSource,
      ['bucket_accuracy_pct', 'bucket_accuracy', 'bucketAccuracyPct'],
      canonical.eval_report.bucket_accuracy_pct,
    ),
    sec_17_5_recall_pct: numberFrom(
      evalSource,
      ['sec_17_5_recall_pct', 'sec17_5_recall', 'blocked_itc_recall_pct', 'sec175RecallPct'],
      canonical.eval_report.sec_17_5_recall_pct,
    ),
    cross_model_disagreements_caught: numberFrom(
      evalSource,
      [
        'disagreement_count',
        'cross_model_disagreements_caught',
        'cross_model_disagreement_count',
        'agent_disagreements',
      ],
      derivedDisagreements ?? canonical.eval_report.cross_model_disagreements_caught,
    ),
    avg_latency_sec: numberFrom(
      evalSource,
      ['avg_latency_sec', 'avg_latency_s', 'average_latency_sec'],
      Number.isFinite(derivedLatencySec)
        ? derivedLatencySec
        : canonical.eval_report.avg_latency_sec,
    ),
    total_llm_calls: numberFrom(
      evalSource,
      ['total_llm_calls', 'llm_calls', 'llm_call_count'],
      evalTotalInvoices * 2,
    ),
    total_cost_inr: numberFrom(
      evalSource,
      ['total_cost_inr', 'totalCostInr'],
      Number.isFinite(totalCostPaise)
        ? totalCostPaise / 100
        : canonical.eval_report.total_cost_inr,
    ),
    agent1_model: stringFrom(
      evalSource,
      ['agent1_model', 'agent_1_model', 'diagnoser_model'],
      canonical.eval_report.agent1_model,
    ),
    agent2_model: stringFrom(
      evalSource,
      ['agent2_model', 'agent_2_model', 'auditor_model'],
      canonical.eval_report.agent2_model,
    ),
    mock_llm: evalExecMode
      ? evalExecMode.toUpperCase() === 'OFFLINE_MOCK'
      : booleanFrom(
          evalSource,
          ['mock_llm', 'mockLlm'],
          canonical.eval_report.mock_llm,
        ),
    manual_baseline_hours: numberFrom(
      evalSource,
      ['manual_baseline_hours', 'manualBaselineHours'],
      numberFrom(
        canonicalSource,
        ['manual_baseline_hours', 'manualBaselineHours'],
        canonical.eval_report.manual_baseline_hours,
      ),
    ),
    manual_baseline_cost_inr: numberFrom(
      evalSource,
      ['manual_baseline_cost_inr', 'manualBaselineCostInr'],
      Number.isFinite(manualCostPaise)
        ? manualCostPaise / 100
        : canonical.eval_report.manual_baseline_cost_inr,
    ),
    generated_at_utc: stringFrom(
      evalSource,
      ['generated_at_utc', 'generatedAtUtc'],
      canonical.eval_report.generated_at_utc,
    ),
    failure_cases: failureCasesFrom(
      evalSource.failure_cases ??
        evalSource.failureCases ??
        canonicalSource.failure_cases ??
        canonicalSource.failureCases,
      canonical.eval_report.failure_cases,
    ),
  }

  return { close, eval_report: evalReport }
}

function formatInr(value: number, digits = 2): string {
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`
}

export function LandingPage({
  theme,
  onToggleTheme,
  onEnterDesk,
}: LandingPageProps) {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    MINI_DESK_CASES[0].id,
  )
  const [demoSummary, setDemoSummary] = useState<DemoSummary>(
    CANONICAL_DEMO_SUMMARY,
  )
  const [summarySource, setSummarySource] = useState<'canonical' | 'live'>(
    'canonical',
  )

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false
    const timer = window.setTimeout(() => controller.abort(), 3000)

    async function loadSummary() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/demo-summary`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        if (!response.ok) return
        const payload: unknown = await response.json()
        if (cancelled) return
        const source = asRecord(payload)
        setDemoSummary(normalizeDemoSummary(payload))
        setSummarySource(
          source.heldout_eval || source.canonical_eval ? 'live' : 'canonical',
        )
      } catch {
        // Canonical BharatCraft values remain the honest fallback.
      } finally {
        window.clearTimeout(timer)
      }
    }

    void loadSummary()
    return () => {
      cancelled = true
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [])

  const activeCase =
    MINI_DESK_CASES.find((item) => item.id === selectedCaseId) ??
    MINI_DESK_CASES[0]
  const { close, eval_report: evalReport } = demoSummary
  const bucketCorrect = Math.round(
    (evalReport.bucket_accuracy_pct / 100) * evalReport.total_invoices,
  )

  function handleDeskKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const currentIdx = MINI_DESK_CASES.findIndex(
      (item) => item.id === selectedCaseId,
    )
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      const next =
        MINI_DESK_CASES[(currentIdx + 1) % MINI_DESK_CASES.length]
      setSelectedCaseId(next.id)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      const previous =
        MINI_DESK_CASES[
          (currentIdx - 1 + MINI_DESK_CASES.length) % MINI_DESK_CASES.length
        ]
      setSelectedCaseId(previous.id)
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F4F2] text-zinc-950 dark:bg-[#09090B] dark:text-zinc-50">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-[#F4F4F2]/95 backdrop-blur-md dark:border-zinc-800 dark:bg-[#09090B]/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-2.5">
            <SplitBrandMark className="h-8 w-8 rounded-[4px]" />
            <div>
              <p className="text-[13px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                Homingo GST Firm
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400">
                CA Close Desk
              </p>
            </div>
          </div>

          <nav
            aria-label="Primary sections"
            className="hidden items-center gap-6 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400 md:flex"
          >
            <a
              href="#pipeline"
              className="transition-colors duration-150 hover:text-zinc-950 dark:hover:text-white"
            >
              Pipeline
            </a>
            <a
              href="#benchmark"
              className="transition-colors duration-150 hover:text-zinc-950 dark:hover:text-white"
            >
              Benchmark
            </a>
            <a
              href="#comparison"
              className="transition-colors duration-150 hover:text-zinc-950 dark:hover:text-white"
            >
              Comparison
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />

            <button
              type="button"
              onClick={() => onEnterDesk(true)}
              className="btn-press hidden items-center gap-1.5 rounded-[4px] border border-zinc-300 bg-white px-3 py-2 text-[11px] font-semibold text-zinc-950 hover:border-zinc-400 dark:border-zinc-700 dark:bg-[#101012] dark:text-zinc-100 dark:hover:border-zinc-500 sm:inline-flex"
            >
              <Compass className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              Guided Tour
            </button>

            <button
              type="button"
              onClick={() => onEnterDesk(false)}
              className="btn-press inline-flex items-center gap-1.5 rounded-[4px] bg-[#09090B] px-4 py-2 text-[11px] font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              Open Close Desk
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero — compact, above the fold, real product preview */}
      <section className="border-b border-zinc-200 bg-[#F4F4F2] bg-tech-grid-faint px-6 py-10 dark:border-zinc-800 dark:bg-[#09090B] lg:py-12">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-[2px] border border-zinc-300 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-[#101012]">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                Live demo batch
              </span>
              <span className="h-3 w-px bg-zinc-300 dark:bg-zinc-700" />
              <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                BharatCraft Components Pvt Ltd
              </span>
              <span className="rounded-[2px] bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-white dark:bg-zinc-100 dark:text-zinc-950">
                {close.total_invoices} bills
              </span>
            </div>

            <h1 className="mt-5 max-w-xl text-[38px] font-extrabold leading-[1.02] tracking-[-0.045em] text-zinc-950 dark:text-white sm:text-[50px]">
              Monthly GST close, audited before you file.
            </h1>

            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-300">
              Catch Section 17(5) traps, missing GSTR-2B credits, and policy-cap
              breaches. Every exception pauses for CA sign-off — never a silent
              auto-claim.
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => onEnterDesk(false)}
                className="btn-press inline-flex items-center justify-center gap-2 rounded-[4px] bg-[#09090B] px-5 py-3 text-[13px] font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                Open Close Desk
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onEnterDesk(true)}
                className="btn-press inline-flex items-center justify-center gap-2 rounded-[4px] border border-zinc-300 bg-white px-5 py-3 text-[13px] font-semibold text-zinc-950 hover:border-zinc-400 dark:border-zinc-700 dark:bg-[#101012] dark:text-zinc-100 dark:hover:border-zinc-500"
              >
                <Compass className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Start Guided Tour
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-zinc-300 bg-white px-2 py-1 font-medium text-zinc-700 dark:border-zinc-700 dark:bg-[#101012] dark:text-zinc-300">
                <ShieldCheck className="h-3 w-3 text-emerald-700 dark:text-emerald-400" />
                {close.auto_approved_count} auto-approved
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-zinc-300 bg-white px-2 py-1 font-medium text-zinc-700 dark:border-zinc-700 dark:bg-[#101012] dark:text-zinc-300">
                <Lock className="h-3 w-3 text-amber-700 dark:text-amber-400" />
                {close.ca_review_count} CA review
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-zinc-300 bg-white px-2 py-1 font-medium text-zinc-700 dark:border-zinc-700 dark:bg-[#101012] dark:text-zinc-300">
                <RotateCcw className="h-3 w-3 text-zinc-500" />
                Immutable audit log
              </span>
            </div>
          </div>

          {/* Interactive 2-pane CA decision desk preview */}
          <div className="lg:col-span-7">
            <div
              tabIndex={0}
              aria-label="CA decision desk preview. Use arrow keys to switch exception types."
              onKeyDown={handleDeskKeyDown}
              className="overflow-hidden rounded-[4px] border border-zinc-200 bg-white focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-[#101012] dark:focus:border-zinc-500"
            >
              <div className="flex items-center justify-between gap-3 border-b border-zinc-200 bg-[#F7F7F5] px-3 py-2 dark:border-zinc-800 dark:bg-[#0F0F11]">
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-700 dark:text-zinc-300">
                    CA Decision Desk · Live Preview
                  </span>
                </div>
                <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                  27AABCB1234F1Z5
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[170px_minmax(0,1fr)]">
                <div className="border-b border-zinc-200 bg-[#FAFAF9] dark:border-zinc-800 dark:bg-[#0D0D0F] sm:border-b-0 sm:border-r">
                  <div className="border-b border-zinc-200 px-3 py-2 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    Exception Queue · {MINI_DESK_CASES.length}
                  </div>
                  <div
                    role="tablist"
                    aria-label="Sample exception types"
                    className="flex flex-col"
                  >
                    {MINI_DESK_CASES.map((item) => {
                      const isActive = item.id === activeCase.id
                      return (
                        <button
                          key={item.id}
                          role="tab"
                          aria-selected={isActive}
                          type="button"
                          onClick={() => setSelectedCaseId(item.id)}
                          className={`btn-press border-l-2 px-3 py-2.5 text-left transition-colors ${TONE_BAR[item.tone]} ${
                            isActive
                              ? 'bg-white dark:bg-[#161618]'
                              : 'bg-transparent hover:bg-white/70 dark:hover:bg-[#141416]'
                          }`}
                        >
                          <span
                            className={`block font-mono text-[13px] font-semibold leading-tight ${
                              isActive
                                ? 'text-zinc-950 dark:text-white'
                                : 'text-zinc-600 dark:text-zinc-300'
                            }`}
                          >
                            {item.railLabel}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">
                            {item.tag}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                        {activeCase.invoice}
                      </p>
                      <p className="mt-0.5 truncate text-[14px] font-semibold text-zinc-950 dark:text-white">
                        {activeCase.vendor}
                      </p>
                    </div>
                    <span
                      className={`rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[10px] font-semibold dark:border-zinc-700 dark:bg-[#1A1A1C] ${TONE_TEXT[activeCase.tone]}`}
                    >
                      {activeCase.id}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-[2px] border border-zinc-200 bg-white px-1.5 py-1 font-mono text-[10px] dark:border-zinc-700 dark:bg-[#141416]">
                      <span className="font-semibold text-zinc-500 dark:text-zinc-400">
                        Agent 1
                      </span>
                      <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                        {evalReport.agent1_model}
                      </span>
                    </span>
                    <span className="font-mono text-[9px] text-zinc-400">vs</span>
                    <span className="inline-flex items-center gap-1 rounded-[2px] border border-zinc-200 bg-white px-1.5 py-1 font-mono text-[10px] dark:border-zinc-700 dark:bg-[#141416]">
                      <span className="font-semibold text-zinc-500 dark:text-zinc-400">
                        Agent 2
                      </span>
                      <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                        {evalReport.agent2_model}
                      </span>
                    </span>
                  </div>

                  <div className="mt-2.5 rounded-[2px] bg-[#09090B] px-3 py-2.5">
                    <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">
                      raw line_description
                    </p>
                    <p className="mt-1 font-mono text-[13px] leading-snug text-zinc-100">
                      &ldquo;{activeCase.rawLine}&rdquo;
                    </p>
                  </div>

                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-2.5 py-2 dark:border-zinc-700 dark:bg-[#141416]">
                      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                        Agent 1 · Diagnoser
                      </p>
                      <p className="mt-0.5 text-[13px] font-semibold leading-snug text-zinc-950 dark:text-zinc-100">
                        {activeCase.agent1Verdict}
                      </p>
                    </div>
                    <div
                      className={`rounded-[2px] border px-2.5 py-2 ${
                        activeCase.disagreement
                          ? 'border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40'
                          : 'border-zinc-200 bg-[#F7F7F5] dark:border-zinc-700 dark:bg-[#141416]'
                      }`}
                    >
                      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                        Agent 2 · Auditor
                      </p>
                      <p
                        className={`mt-0.5 text-[13px] font-semibold leading-snug ${
                          activeCase.disagreement
                            ? 'text-rose-700 dark:text-rose-300'
                            : 'text-zinc-950 dark:text-zinc-100'
                        }`}
                      >
                        {activeCase.agent2Verdict}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-zinc-200 bg-white px-2.5 py-2 dark:border-zinc-700 dark:bg-[#0F0F11]">
                    <p className="font-mono text-[13px] font-semibold text-zinc-950 dark:text-zinc-100">
                      <span className="text-zinc-500 dark:text-zinc-400">
                        IMS:{' '}
                      </span>
                      {activeCase.imsAction}{' '}
                      <span className="text-zinc-400">→</span>{' '}
                      {activeCase.imsRoute}
                    </p>
                    <button
                      type="button"
                      onClick={() => onEnterDesk(false)}
                      className="btn-press inline-flex items-center gap-1 rounded-[2px] bg-[#09090B] px-2.5 py-1.5 font-mono text-[10px] font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                    >
                      Inspect in Close Desk
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-2 text-right font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
              Preview mirrors the real 2-pane desk · use ←/→ to switch
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Close Workflow Studio */}
      <PipelineWorkflow
        onOpenDesk={() => onEnterDesk(false)}
        totalInvoices={close.total_invoices}
        autoApprovedCount={close.auto_approved_count}
        caReviewCount={close.ca_review_count}
        agent1Model={evalReport.agent1_model}
        agent2Model={evalReport.agent2_model}
      />

      {/* IMS Routing + Honest Eval Benchmark */}
      <section
        id="ims-routing"
        className="scroll-mt-20 border-b border-zinc-200 bg-[#F4F4F2] py-12 dark:border-zinc-800 dark:bg-[#09090B]"
      >
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
              — 2026 GST &amp; IMS
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white sm:text-3xl">
              2B match is not claimable ITC.
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
              Every exact match is still inspected for Section 17(5) blocks and
              policy caps before GSTR-3B Table 4 routing. Deemed Acceptance
              never bypasses the CA queue.
            </p>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-12">
            <div className="rounded-[4px] border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#101012] lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-amber-200 bg-amber-50 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
                  <ShieldAlert className="h-3 w-3" />
                  IMS-safe interception
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                  GSTR-3B Table 4
                </span>
              </div>

              <h3 className="mt-4 text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
                Section 17(5) routing, decided in Python.
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                Food, personal vehicles, club and travel lines are isolated
                before any agent verdict. The model explains; deterministic
                rules and the CA decide.
              </p>

              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                <div className="rounded-[2px] border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900 dark:bg-emerald-950/40">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-emerald-800 dark:text-emerald-300">
                    Table 4(A)(5) · Accept
                  </p>
                  <p className="mt-1 text-[12px] font-semibold text-zinc-950 dark:text-zinc-100">
                    Claimable business ITC
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-emerald-800/80 dark:text-emerald-200/80">
                    Exact 2B match, Mod-36 valid, within cap, zero 17(5) block.
                  </p>
                </div>
                <div className="rounded-[2px] border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900 dark:bg-amber-950/40">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-amber-800 dark:text-amber-300">
                    Table 4(B)(1) · CA
                  </p>
                  <p className="mt-1 text-[12px] font-semibold text-zinc-950 dark:text-zinc-100">
                    Ineligible 17(5) reversal
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-amber-800/80 dark:text-amber-200/80">
                    Valid bill paused for sign-off; never silently claimed.
                  </p>
                </div>
                <div className="rounded-[2px] border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-900 dark:bg-rose-950/40">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-rose-800 dark:text-rose-300">
                    Held · Keep pending
                  </p>
                  <p className="mt-1 text-[12px] font-semibold text-zinc-950 dark:text-zinc-100">
                    At-risk unmatched ITC
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-rose-800/80 dark:text-rose-200/80">
                    Grouped by GSTIN into one ranked supplier chase.
                  </p>
                </div>
              </div>
            </div>

            {/* Honest held-out eval card */}
            <aside
              id="benchmark"
              className="scroll-mt-20 rounded-[4px] border border-zinc-200 bg-[#ECECEA] bg-tech-grid p-3 dark:border-zinc-800 dark:bg-[#0F0F11] lg:col-span-5"
            >
              <div className="rounded-[4px] border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#101012]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400">
                      Evidence · not a vanity metric
                    </p>
                    <h3 className="mt-1 text-[17px] font-bold leading-tight tracking-[-0.02em] text-zinc-950 dark:text-white">
                      Held-Out Adversarial Eval (20 Unseen Bills)
                    </h3>
                  </div>
                  <span
                    className={`shrink-0 rounded-[2px] border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] ${
                      summarySource === 'live'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'border-zinc-300 bg-[#F7F7F5] text-zinc-600 dark:border-zinc-700 dark:bg-[#171719] dark:text-zinc-400'
                    }`}
                  >
                    {summarySource === 'live' ? 'Live eval' : 'Canonical sample'}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 divide-x divide-zinc-200 border-y border-zinc-200 py-2 dark:divide-zinc-800 dark:border-zinc-800">
                  <div className="pr-2">
                    <p className="font-mono text-lg font-bold tabular-nums text-zinc-950 dark:text-white">
                      {evalReport.avg_latency_sec.toFixed(2)}s
                    </p>
                    <p className="mt-0.5 text-[10px] leading-tight text-zinc-500 dark:text-zinc-400">
                      Avg LLM latency
                    </p>
                  </div>
                  <div className="px-2">
                    <p className="font-mono text-lg font-bold tabular-nums text-zinc-950 dark:text-white">
                      {evalReport.total_llm_calls}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-tight text-zinc-500 dark:text-zinc-400">
                      Total LLM calls
                    </p>
                  </div>
                  <div className="pl-2">
                    <p className="font-mono text-lg font-bold tabular-nums text-zinc-950 dark:text-white">
                      {formatInr(evalReport.total_cost_inr)}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-tight text-zinc-500 dark:text-zinc-400">
                      API cost
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex min-w-0 items-center gap-1 rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-1 font-mono text-[9px] dark:border-zinc-700 dark:bg-[#171719]">
                    <span className="font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                      Agent 1
                    </span>
                    <span className="truncate font-semibold text-zinc-950 dark:text-zinc-100">
                      {evalReport.agent1_model}
                    </span>
                  </span>
                  <span className="font-mono text-[9px] text-zinc-400">vs</span>
                  <span className="inline-flex min-w-0 items-center gap-1 rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-1 font-mono text-[9px] dark:border-zinc-700 dark:bg-[#171719]">
                    <span className="font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                      Agent 2
                    </span>
                    <span className="truncate font-semibold text-zinc-950 dark:text-zinc-100">
                      {evalReport.agent2_model}
                    </span>
                  </span>
                  <span className="ml-auto font-mono text-[9px] text-zinc-500 dark:text-zinc-400">
                    {summarySource === 'live'
                      ? evalReport.mock_llm
                        ? 'mock run · ₹0 actual'
                        : 'paid API run'
                      : 'canonical fallback'}
                  </span>
                </div>

                <dl className="mt-3 space-y-1.5 border-t border-zinc-200 pt-2.5 text-[13px] dark:border-zinc-800">
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="text-zinc-600 dark:text-zinc-300">
                      Bucket Accuracy
                    </dt>
                    <dd className="font-mono font-bold tabular-nums text-zinc-950 dark:text-white">
                      {evalReport.bucket_accuracy_pct.toFixed(1)}% ·{' '}
                      {bucketCorrect}/{evalReport.total_invoices}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="text-zinc-600 dark:text-zinc-300">
                      Sec 17(5) Recall
                    </dt>
                    <dd className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {evalReport.sec_17_5_recall_pct.toFixed(1)}% ·{' '}
                      {close.sec_17_5_flagged_count} blocked bills
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="text-zinc-600 dark:text-zinc-300">
                      Cross-Model Disagreements Caught
                    </dt>
                    <dd className="font-mono font-bold tabular-nums text-zinc-950 dark:text-white">
                      {evalReport.cross_model_disagreements_caught}
                    </dd>
                  </div>
                </dl>

                <details className="group mt-3 rounded-[2px] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#0F0F11]">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-2.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-700 marker:content-none dark:text-zinc-300">
                    <span>
                      Known Failure Modes{' '}
                      <span className="text-zinc-400">
                        ({evalReport.failure_cases.length})
                      </span>
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-open:rotate-180" />
                  </summary>
                  <ul className="divide-y divide-zinc-100 border-t border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                    {evalReport.failure_cases.map((failureCase) => (
                      <li
                        key={`${failureCase.invoice_id}-${failureCase.failure_mode}`}
                        className="px-2.5 py-2"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-[2px] bg-zinc-950 px-1 py-0.5 font-mono text-[9px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950">
                            {failureCase.invoice_id}
                          </span>
                          <span className="text-[11px] font-semibold leading-snug text-zinc-900 dark:text-zinc-100">
                            {failureCase.failure_mode}
                          </span>
                          <span className="ml-auto font-mono text-[8px] uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
                            {failureCase.severity}
                          </span>
                        </div>
                        <p className="mt-1 text-[10.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                          {failureCase.detail}
                        </p>
                      </li>
                    ))}
                  </ul>
                </details>

                <p className="mt-2.5 rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-2.5 py-2 text-[11px] leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-[#171719] dark:text-zinc-300">
                  Verbatim check eliminates fabricated quotes; it does not
                  guarantee legal interpretation — CA sign-off required.
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                  Illustrative assumption: manual CA review ~15 min/bill at
                  ₹500–₹1,000/hr; not a clinical benchmark.
                </p>
              </div>
            </aside>
          </div>

          {/* Compact safety invariants */}
          <div className="mt-6 grid divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800 md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="py-4 md:pr-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  01
                </span>
                <Bot className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              </div>
              <h3 className="mt-2 text-[13px] font-semibold text-zinc-950 dark:text-white">
                Anti-drift dual-agent audit
              </h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                Agent 2 receives raw invoice JSON plus rule results, never prose
                summaries. Unverified quotes escalate.
              </p>
            </div>
            <div className="py-4 md:px-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  02
                </span>
                <Mail className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              </div>
              <h3 className="mt-2 text-[13px] font-semibold text-zinc-950 dark:text-white">
                Consolidated supplier chasing
              </h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                Missing 2B bills are grouped by GSTIN and ranked by rupees at
                risk into one copy-ready follow-up.
              </p>
            </div>
            <div className="py-4 md:pl-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  03
                </span>
                <History className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              </div>
              <h3 className="mt-2 text-[13px] font-semibold text-zinc-950 dark:text-white">
                Append-only log, 1-click revert
              </h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                Before/after snapshots land in SQLite WAL. Reverting restores the
                prior state and appends a REVERTED event.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Real competitor comparison */}
      <section
        id="comparison"
        className="scroll-mt-20 border-b border-zinc-200 bg-white py-12 dark:border-zinc-800 dark:bg-[#0B0B0D]"
      >
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400">
                — Competitive reality
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white">
                Where Homingo wins — and where it does not.
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                No strawmen. These are the products a CA practice already
                compares against, including two rows where this prototype loses
                or is unproven.
              </p>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
              Public positioning · Dec 2026
            </span>
          </div>

          <div className="mt-6 overflow-x-auto rounded-[4px] border border-zinc-200 dark:border-zinc-800">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead className="bg-[#F7F7F5] dark:bg-[#101012]">
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className="px-4 py-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                    Capability
                  </th>
                  <th className="px-4 py-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                    ClearTax / Zoho Books
                  </th>
                  <th className="px-4 py-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                    TallyPrime 2B Recon
                  </th>
                  <th className="border-l border-zinc-200 bg-white px-4 py-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-950 dark:border-zinc-800 dark:bg-[#171719] dark:text-white">
                    Homingo (Prototype)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.capability}>
                    <td className="px-4 py-3 text-[13px] font-semibold leading-snug text-zinc-950 dark:text-zinc-100">
                      {row.capability}
                    </td>
                    <td className="px-4 py-3 text-[13px] leading-snug text-zinc-700 dark:text-zinc-300">
                      {row.clearTax}
                    </td>
                    <td className="px-4 py-3 text-[13px] leading-snug text-zinc-700 dark:text-zinc-300">
                      {row.tally}
                    </td>
                    <td
                      className={`border-l border-zinc-200 px-4 py-3 text-[13px] font-medium leading-snug dark:border-zinc-800 ${
                        row.homingoPositive
                          ? 'bg-emerald-50/40 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-300'
                          : 'bg-rose-50/50 text-rose-800 dark:bg-rose-950/25 dark:text-rose-300'
                      }`}
                    >
                      {row.homingo}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-zinc-500 dark:text-zinc-500">
            Competitor capability labels reflect public product positioning, not
            hands-on testing. Homingo rows 4 and 5 are explicit losses/unproven
            areas.
          </p>
        </div>
      </section>

      {/* Single-row integration strip */}
      <section className="border-b border-zinc-200 bg-[#ECECEA] bg-tech-grid dark:border-zinc-800 dark:bg-[#0F0F11]">
        <div className="mx-auto flex max-w-7xl flex-col gap-1.5 px-6 py-3.5 md:flex-row md:items-center md:gap-4">
          <span className="shrink-0 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400">
            Integrations
          </span>
          <p className="text-[12.5px] leading-relaxed text-zinc-700 dark:text-zinc-300">
            <span className="font-semibold text-zinc-950 dark:text-white">
              Live Integration:
            </span>{' '}
            n8n Webhook &amp; WhatsApp Chase
            <span className="mx-2 text-zinc-400 dark:text-zinc-600">·</span>
            <span className="font-semibold text-zinc-950 dark:text-white">
              Planned Roadmap:
            </span>{' '}
            TallyPrime / Zoho Books Sync &amp; Certified GSP API
          </p>
        </div>
      </section>

      {/* Bottom CTA band */}
      <footer className="bg-[#E4E4E1] bg-tech-grid py-10 dark:bg-[#08080A]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white">
              Inspect the 20-invoice monthly close.
            </h2>
            <p className="mt-1.5 text-[11.5px] text-zinc-600 dark:text-zinc-400">
              100% synthetic BharatCraft data · Integer-paise precision · Live
              FastAPI or offline mock mode.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onEnterDesk(true)}
              className="btn-press inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-300 bg-white px-4 py-2.5 text-[12px] font-semibold text-zinc-950 hover:border-zinc-400 dark:border-zinc-700 dark:bg-[#101012] dark:text-zinc-100 dark:hover:border-zinc-500"
            >
              <Compass className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              Launch with Guided Tour
            </button>
            <button
              type="button"
              onClick={() => onEnterDesk(false)}
              className="btn-press inline-flex items-center gap-1.5 rounded-[4px] bg-[#09090B] px-4 py-2.5 text-[12px] font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              Open Close Desk
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="mx-auto mt-8 max-w-7xl px-6">
          <WordmarkReveal text="HOMINGO" />
          <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-500">
            Synthetic data only · No real client PII · CA sign-off required
          </p>
        </div>
      </footer>
    </div>
  )
}
