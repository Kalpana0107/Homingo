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
    className:
      'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
  },
  PROBABLE_FUZZY_MATCH: {
    label: 'Probable Fuzzy Match',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
  AMOUNT_MISMATCH: {
    label: 'Amount Mismatch',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
  MISSING_IN_2B: {
    label: 'Missing in 2B',
    className:
      'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
  },
  MISSING_IN_BOOKS: {
    label: 'Missing in Books',
    className:
      'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700',
  },
  INVALID_RECORD: {
    label: 'Invalid Record',
    className:
      'bg-[#FFF1F2] text-[#881337] border-[#FDA4AF] dark:bg-rose-950/80 dark:text-rose-200 dark:border-rose-700',
  },
}

export const FINAL_STATUS_STYLES: Record<
  FinalInvoiceStatus,
  { label: string; className: string }
> = {
  AUTO_APPROVED: {
    label: 'Auto-Approved',
    className:
      'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
  },
  PENDING_CA_REVIEW: {
    label: 'Pending CA Review',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
  CA_APPROVED: {
    label: 'CA Approved',
    className:
      'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
  },
  CA_REJECTED: {
    label: 'CA Rejected',
    className:
      'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
  },
  CA_OVERRIDDEN: {
    label: 'CA Overridden',
    className:
      'bg-zinc-100 text-zinc-800 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700',
  },
  REVERTED: {
    label: 'Reverted',
    className:
      'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700',
  },
}

export const RULE_FLAG_STYLES: Record<
  RuleFlagCode,
  { label: string; className: string }
> = {
  INVALID_GSTIN_FORMAT: {
    label: 'Invalid GSTIN Format',
    className:
      'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
  },
  INVALID_GSTIN_CHECKSUM: {
    label: 'GSTIN Checksum Fail',
    className:
      'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
  },
  TAX_SPLIT_STATE_MISMATCH: {
    label: 'Tax Split State Mismatch',
    className:
      'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
  },
  POS_TAX_SPLIT_ERROR: {
    label: 'PoS Tax Split Error',
    className:
      'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
  },
  ARITHMETIC_MISMATCH: {
    label: 'Arithmetic Mismatch',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
  OVER_SINGLE_INVOICE_CAP: {
    label: 'Over Single Bill Cap',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
  OVER_CLOSE_UNMATCHED_ITC_CAP: {
    label: 'Over Unmatched ITC Cap',
    className:
      'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
  },
  DUPLICATE_INVOICE_ID: {
    label: 'Duplicate Invoice',
    className:
      'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
  },
  BLOCKED_ITC_SEC_17_5: {
    label: 'Sec 17(5) Blocked ITC',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
  RULE_37_180D_REVERSAL: {
    label: 'Rule 37 (180d) Reversal',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
  RCM_SEC_9_3: {
    label: 'RCM Sec 9(3)',
    className:
      'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
  },
  AGENT_AUDITOR_DISAGREEMENT: {
    label: 'Agent/Auditor Disagreement',
    className:
      'bg-red-50 text-red-800 border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/80',
  },
  AGENT_SCHEMA_FALLBACK: {
    label: 'Agent Schema Fallback',
    className:
      'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700',
  },
}

export const IMS_ACTION_STYLES: Record<
  IMSAction,
  { label: string; className: string }
> = {
  ACCEPT: {
    label: 'ACCEPT',
    className:
      'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
  },
  REJECT: {
    label: 'REJECT',
    className:
      'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
  },
  KEEP_PENDING: {
    label: 'KEEP PENDING',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
  ESCALATE_TO_CA: {
    label: 'ESCALATE TO CA',
    className:
      'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80',
  },
}

export const CLOSE_STATUS_STYLES: Record<
  CloseStatus,
  { label: string; className: string }
> = {
  INTAKE: {
    label: 'Intake',
    className:
      'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700',
  },
  RULES_DONE: {
    label: 'Rules Done',
    className:
      'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700',
  },
  AGENTS_DONE: {
    label: 'Agents Done',
    className:
      'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700',
  },
  AWAITING_CA_REVIEW: {
    label: 'Awaiting CA Review',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
  CLOSED: {
    label: 'Closed',
    className:
      'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
  },
}
