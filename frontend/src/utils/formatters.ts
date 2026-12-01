import type {
  CloseStatus,
  FinalInvoiceStatus,
  IMSAction,
  MatchBucket,
  RuleFlagCode,
} from '../types/api'

const indianIntegerFormatter = new Intl.NumberFormat('en-IN')

/**
 * Formats an integer amount in paise into Indian Rupee notation (e.g. 5000000 -> "₹50,000.00").
 * Uses integer division/modulo to avoid floating-point rounding drift.
 */
export function formatINR(paise: number): string {
  const safePaise = Number.isFinite(paise) ? Math.trunc(paise) : 0
  const isNegative = safePaise < 0
  const absPaise = Math.abs(safePaise)
  const rupees = Math.trunc(absPaise / 100)
  const remainingPaise = absPaise % 100
  const formattedRupees = indianIntegerFormatter.format(rupees)
  const formattedPaise = String(remainingPaise).padStart(2, '0')
  return `${isNegative ? '-' : ''}₹${formattedRupees}.${formattedPaise}`
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0 ms'
  if (ms < 1000) return `${Math.trunc(ms)} ms`
  return `${(ms / 1000).toFixed(2)}s`
}

export function formatTimestampIST(isoUtc: string): string {
  const date = new Date(isoUtc)
  if (Number.isNaN(date.getTime())) return isoUtc
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export const MATCH_BUCKET_STYLES: Record<
  MatchBucket,
  { label: string; className: string }
> = {
  EXACT_MATCH: {
    label: 'Exact Match',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  PROBABLE_FUZZY_MATCH: {
    label: 'Probable Fuzzy Match',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  AMOUNT_MISMATCH: {
    label: 'Amount Mismatch',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  MISSING_IN_2B: {
    label: 'Missing in 2B',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  MISSING_IN_BOOKS: {
    label: 'Missing in Books',
    className: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  INVALID_RECORD: {
    label: 'Invalid Record',
    className: 'bg-rose-50 text-rose-800 border-rose-300',
  },
}

export const FINAL_STATUS_STYLES: Record<
  FinalInvoiceStatus,
  { label: string; className: string }
> = {
  AUTO_APPROVED: {
    label: 'Auto-Approved',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  PENDING_CA_REVIEW: {
    label: 'Pending CA Review',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  CA_APPROVED: {
    label: 'CA Approved',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  CA_REJECTED: {
    label: 'CA Rejected',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  CA_OVERRIDDEN: {
    label: 'CA Overridden',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  REVERTED: {
    label: 'Reverted',
    className: 'bg-slate-100 text-slate-700 border-slate-300',
  },
}

export const RULE_FLAG_STYLES: Record<
  RuleFlagCode,
  { label: string; className: string }
> = {
  INVALID_GSTIN_FORMAT: {
    label: 'Invalid GSTIN Format',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  INVALID_GSTIN_CHECKSUM: {
    label: 'GSTIN Checksum Fail',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  TAX_SPLIT_STATE_MISMATCH: {
    label: 'Tax Split State Mismatch',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  ARITHMETIC_MISMATCH: {
    label: 'Arithmetic Mismatch',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  OVER_SINGLE_INVOICE_CAP: {
    label: 'Over Single Bill Cap',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  OVER_CLOSE_UNMATCHED_ITC_CAP: {
    label: 'Over Unmatched ITC Cap',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  DUPLICATE_INVOICE_ID: {
    label: 'Duplicate Invoice',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  BLOCKED_ITC_SEC_17_5: {
    label: 'Sec 17(5) Blocked ITC',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  AGENT_AUDITOR_DISAGREEMENT: {
    label: 'Agent/Auditor Disagreement',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  AGENT_SCHEMA_FALLBACK: {
    label: 'Agent Schema Fallback',
    className: 'bg-slate-100 text-slate-700 border-slate-300',
  },
}

export const IMS_ACTION_STYLES: Record<
  IMSAction,
  { label: string; className: string }
> = {
  ACCEPT: {
    label: 'ACCEPT',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  REJECT: {
    label: 'REJECT',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  KEEP_PENDING: {
    label: 'KEEP PENDING',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  ESCALATE_TO_CA: {
    label: 'ESCALATE TO CA',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
}

export const CLOSE_STATUS_STYLES: Record<
  CloseStatus,
  { label: string; className: string }
> = {
  INTAKE: {
    label: 'Intake',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  RULES_DONE: {
    label: 'Rules Done',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  AGENTS_DONE: {
    label: 'Agents Done',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  AWAITING_CA_REVIEW: {
    label: 'Awaiting CA Review',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  CLOSED: {
    label: 'Closed',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
}

