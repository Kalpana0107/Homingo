import type {
  ExecutionMode,
  GSTR3BSummary,
  InvoiceCloseRecord,
} from '../types/api'

export type TagTone = 'emerald' | 'amber' | 'crimson' | 'neutral'

export interface GstMicroTag {
  id: string
  label: string
  tone: TagTone
}

export const MICRO_TAG_CLASS: Record<TagTone, string> = {
  emerald:
    'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300',
  amber:
    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300',
  crimson:
    'border-red-300 bg-red-50 text-red-800 dark:border-red-800/80 dark:bg-red-950/60 dark:text-red-300',
  neutral:
    'border-zinc-200 bg-[#F7F7F5] text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300',
}

function notesText(record: InvoiceCloseRecord): string {
  return record.rule_result.rule_notes.join(' ').toLowerCase()
}

function hasNote(record: InvoiceCloseRecord, needles: string[]): boolean {
  const text = notesText(record)
  return needles.some((needle) => text.includes(needle))
}

export function hasPosTaxSplit(record: InvoiceCloseRecord): boolean {
  return Boolean(
    record.rule_result.rule_flags.includes('POS_TAX_SPLIT_ERROR') ||
      record.rule_result.rule_flags.includes('TAX_SPLIT_STATE_MISMATCH') ||
      hasNote(record, ['pos ', 'place of supply', 'tax split', 'state split']),
  )
}

export function hasRule37(record: InvoiceCloseRecord): boolean {
  return Boolean(
    record.rule_result.rule_flags.includes('RULE_37_180D_REVERSAL') ||
      hasNote(record, ['rule 37', '180 day', '180-day', '180d']),
  )
}

export function hasRcm(record: InvoiceCloseRecord): boolean {
  return Boolean(
    record.rule_result.rule_flags.includes('RCM_SEC_9_3') ||
      hasNote(record, ['rcm', 'reverse charge', 'section 9(3)', 'sec 9(3)']),
  )
}

export function hasOcrLowConfidence(record: InvoiceCloseRecord): boolean {
  const confidenceMatch = notesText(record).match(/confidence=([0-9.]+)/)
  if (confidenceMatch && Number(confidenceMatch[1]) < 0.8) return true
  return hasNote(record, ['low confidence', 'low-confidence', 'ocr confidence'])
}

export function hasAgentDisagreement(record: InvoiceCloseRecord): boolean {
  return (
    record.auditor.verdict === 'DISAGREE' ||
    record.auditor.verified_ims_action !== record.diagnoser.suggested_ims_action
  )
}

/**
 * Derives the newer GST-rule micro-tags from optional backend fields first, and
 * falls back to rule notes/flags so older backends still surface the signals.
 */
export function deriveGstMicroTags(record: InvoiceCloseRecord): GstMicroTag[] {
  const tags: GstMicroTag[] = []

  if (hasPosTaxSplit(record)) {
    tags.push({ id: 'pos', label: 'PoS Tax Split', tone: 'amber' })
  }
  if (hasRule37(record)) {
    tags.push({ id: 'rule37', label: 'Rule 37 · 180d', tone: 'amber' })
  }
  if (hasRcm(record)) {
    tags.push({ id: 'rcm', label: 'RCM Sec 9(3)', tone: 'emerald' })
  }
  if (
    record.diagnoser.blocked_itc_sec_17_5 &&
    (record.final_ims_action === 'ACCEPT' ||
      record.diagnoser.suggested_ims_action === 'ACCEPT')
  ) {
    tags.push({
      id: 'ims-4b1',
      label: 'IMS: ACCEPT → 4(B)(1)',
      tone: 'crimson',
    })
  }
  if (hasOcrLowConfidence(record)) {
    tags.push({ id: 'ocr', label: 'OCR Low-Conf', tone: 'amber' })
  }
  if (hasAgentDisagreement(record)) {
    tags.push({ id: 'disagree', label: 'Agent Disagree', tone: 'crimson' })
  }

  return tags
}

/**
 * The GSTR-3B table that a CA decision routes this invoice into. Returns null
 * for clean invoices so the canvas stays uncluttered.
 */
export function getImsTableReference(record: InvoiceCloseRecord): {
  label: string
  tone: TagTone
} | null {
  const route = record.gstr3b_routing?.trim()
  if (route) {
    const lower = route.toLowerCase()
    let tone: TagTone = 'neutral'
    if (lower.includes('4(b)(1)')) {
      tone = 'crimson'
    } else if (
      lower.includes('4(b)(2)') ||
      lower.includes('hold') ||
      lower.includes('pending')
    ) {
      tone = 'amber'
    } else if (
      lower.includes('4(a)(3)') ||
      lower.includes('4(a)(5)') ||
      lower.includes('rcm') ||
      lower.includes('claimable')
    ) {
      tone = 'emerald'
    } else if (lower.includes('excluded') || lower.includes('invalid')) {
      tone = 'crimson'
    }
    return { label: route, tone }
  }

  if (record.diagnoser.blocked_itc_sec_17_5) {
    const action =
      record.final_ims_action === 'ACCEPT' ||
      record.diagnoser.suggested_ims_action === 'ACCEPT'
        ? 'ACCEPT'
        : record.final_ims_action
    return {
      label: `IMS: ${action} → Table 4(B)(1) Reversal`,
      tone: 'crimson',
    }
  }
  if (hasRule37(record)) {
    return { label: 'Table 4(B)(2) Temp Reversal', tone: 'amber' }
  }
  if (hasRcm(record)) {
    return { label: 'Table 3.1(d) & 4(A)(3)', tone: 'emerald' }
  }
  return null
}

/**
 * Lower rank sorts first. Exceptions sit above auto-approved rows.
 */
export function getExceptionRank(record: InvoiceCloseRecord): number {
  if (record.diagnoser.blocked_itc_sec_17_5) return 0
  if (hasRule37(record)) return 1
  if (hasRcm(record)) return 2
  if (hasPosTaxSplit(record)) return 3
  if (hasAgentDisagreement(record)) return 4
  if (record.final_bucket === 'PROBABLE_FUZZY_MATCH') return 5
  if (record.final_bucket === 'MISSING_IN_2B') return 6
  if (record.final_bucket === 'MISSING_IN_BOOKS') return 7
  if (record.final_bucket === 'AMOUNT_MISMATCH') return 8
  if (record.final_bucket === 'INVALID_RECORD') return 9
  if (record.final_status === 'PENDING_CA_REVIEW') return 10
  if (record.final_status !== 'AUTO_APPROVED') return 11
  return 12
}

export function isOfflineExecution(
  summary: GSTR3BSummary | null | undefined,
  rootMode?: ExecutionMode | null,
): boolean {
  const mode = (rootMode ?? summary?.execution_mode ?? '').toUpperCase()
  if (mode === 'OFFLINE_MOCK' || mode === 'MOCK_LLM' || mode === 'OFFLINE') {
    return true
  }
  if (mode === 'LIVE_LLM') return false
  return Boolean(summary?.mock_llm)
}

export function formatLatency(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) {
    return '—'
  }
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(1)} s`
}

export function formatEstimatedCostInr(
  inr: number | null | undefined,
): string | null {
  if (inr === null || inr === undefined || !Number.isFinite(inr)) return null
  return `₹${inr.toFixed(2)}`
}
