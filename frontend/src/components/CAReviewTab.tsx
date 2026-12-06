import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  MessageCircle,
  Quote,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  AuditorVerdict,
  CAReviewRequest,
  CloseDetailResponse,
  IMSAction,
  InvoiceCloseRecord,
  RiskBand,
  SupplierRisk,
  WhatsAppReminder,
} from '../types/api'
import {
  FINAL_STATUS_STYLES,
  formatINR,
  IMS_ACTION_STYLES,
  MATCH_BUCKET_STYLES,
} from '../utils/formatters'
import {
  getImsTableReference,
  hasAgentDisagreement,
  hasOcrLowConfidence,
  hasPosTaxSplit,
  hasRcm,
  hasRule37,
  MICRO_TAG_CLASS,
  type TagTone,
} from '../utils/gstTags'

interface CAReviewTabProps {
  closeDetail: CloseDetailResponse | null
  suppliers: SupplierRisk[]
  isMutating: boolean
  error: string | null
  onReviewInvoice: (invoiceId: string, payload: CAReviewRequest) => Promise<void>
  onGetWhatsAppReminder: (gstin: string) => Promise<WhatsAppReminder>
}

const RISK_BAND_STYLES: Record<RiskBand, { className: string }> = {
  LOW: {
    className:
      'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  MEDIUM: {
    className:
      'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300',
  },
  HIGH: {
    className:
      'border-red-300 bg-red-50 text-red-800 dark:border-red-800/80 dark:bg-red-950/60 dark:text-red-300',
  },
}

const OVERRIDE_ACTIONS: Array<Exclude<IMSAction, 'ESCALATE_TO_CA'>> = [
  'ACCEPT',
  'REJECT',
  'KEEP_PENDING',
]

const VERDICT_STYLES: Record<
  AuditorVerdict,
  { label: string; className: string }
> = {
  AGREE: {
    label: 'AGREE',
    className:
      'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  DISAGREE: {
    label: 'DISAGREE',
    className:
      'border-red-300 bg-red-50 text-red-800 dark:border-red-800/80 dark:bg-red-950/60 dark:text-red-300',
  },
  ESCALATE_TO_CA: {
    label: 'ESCALATE TO CA',
    className:
      'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300',
  },
}

const QUICK_NOTES = [
  'Verified Sec 17(5) block',
  'Confirmed fuzzy 2B match',
  'Hold pending supplier GSTR-1',
] as const

function getShortExceptionTag(record: InvoiceCloseRecord): {
  label: string
  tone: TagTone
} {
  if (record.diagnoser.blocked_itc_sec_17_5) {
    return { label: 'Sec 17(5)', tone: 'crimson' }
  }
  if (hasRule37(record)) {
    return { label: 'Rule 37 · 180d', tone: 'amber' }
  }
  if (hasRcm(record)) {
    return { label: 'RCM Sec 9(3)', tone: 'emerald' }
  }
  if (hasPosTaxSplit(record)) {
    return { label: 'PoS Tax Split', tone: 'amber' }
  }
  if (hasAgentDisagreement(record)) {
    return { label: 'AGENT DISAGREE', tone: 'crimson' }
  }
  if (
    record.rule_result.rule_flags.includes('OVER_SINGLE_INVOICE_CAP') ||
    record.rule_result.rule_flags.includes('OVER_CLOSE_UNMATCHED_ITC_CAP')
  ) {
    return { label: 'Cap Exceeded', tone: 'crimson' }
  }
  if (record.final_bucket === 'INVALID_RECORD') {
    return { label: 'Invalid GSTIN', tone: 'crimson' }
  }
  if (record.final_bucket === 'PROBABLE_FUZZY_MATCH') {
    return { label: 'Fuzzy Typo', tone: 'amber' }
  }
  if (record.final_bucket === 'AMOUNT_MISMATCH') {
    return { label: 'Amt Mismatch', tone: 'amber' }
  }
  return { label: 'Unmatched', tone: 'amber' }
}

interface ExceptionCanvasProps {
  record: InvoiceCloseRecord
  supplierRisk?: SupplierRisk
  summaryAgent1Model?: string | null
  summaryAgent2Model?: string | null
  isMutating: boolean
  onSubmitReview: (invoiceId: string, payload: CAReviewRequest) => Promise<void>
}

function ExceptionDecisionCanvas({
  record,
  supplierRisk,
  summaryAgent1Model,
  summaryAgent2Model,
  isMutating,
  onSubmitReview,
}: ExceptionCanvasProps) {
  const defaultOverride: Exclude<IMSAction, 'ESCALATE_TO_CA'> =
    record.final_ims_action === 'ESCALATE_TO_CA'
      ? 'KEEP_PENDING'
      : record.final_ims_action

  const noteInputRef = useRef<HTMLInputElement | null>(null)
  const [caNote, setCaNote] = useState(record.ca_note ?? '')
  const [overrideAction, setOverrideAction] =
    useState<Exclude<IMSAction, 'ESCALATE_TO_CA'>>(defaultOverride)
  const [cardError, setCardError] = useState<string | null>(null)
  const [submittingDecision, setSubmittingDecision] = useState<
    CAReviewRequest['decision'] | null
  >(null)

  const trimmedNote = caNote.trim()
  const isNoteValid = trimmedNote.length >= 3
  const isPending = record.final_status === 'PENDING_CA_REVIEW'

  const bucketStyle = MATCH_BUCKET_STYLES[record.final_bucket]
  const statusStyle = FINAL_STATUS_STYLES[record.final_status]
  const verdictStyle = VERDICT_STYLES[record.auditor.verdict]
  const diagnoserActionStyle =
    IMS_ACTION_STYLES[record.diagnoser.suggested_ims_action]

  const taxPaise =
    record.input.cgst_paise + record.input.sgst_paise + record.input.igst_paise
  const imsTableRef = getImsTableReference(record)
  const overruled = hasAgentDisagreement(record)
  const verdictLabel =
    record.auditor.verdict === 'DISAGREE'
      ? 'DISAGREE / OVERRULED'
      : overruled
        ? 'OVERRULED'
        : verdictStyle.label
  const showOcrLowConf = hasOcrLowConfidence(record)
  const consequenceText = record.diagnoser.blocked_itc_sec_17_5
    ? `Blocks ${formatINR(taxPaise)} ITC permanently`
    : hasRule37(record)
      ? `Holds ${formatINR(taxPaise)} ITC until payment / 180d`
      : hasRcm(record)
        ? `Self-assesses ${formatINR(taxPaise)} under reverse charge`
        : record.final_bucket === 'MISSING_IN_2B' ||
            record.final_bucket === 'PROBABLE_FUZZY_MATCH'
          ? `Holds ${formatINR(taxPaise)} ITC pending GSTR-2B reconciliation`
          : `Pauses ${formatINR(record.input.total_paise)} bill pending CA Partner sign-off`

  const primaryConfirmLabel = record.diagnoser.blocked_itc_sec_17_5
    ? 'Confirm Sec 17(5) Block'
    : hasRule37(record)
      ? 'Confirm 4(B)(2) Temp Reversal'
      : hasRcm(record)
        ? 'Confirm RCM 4(A)(3) Claim'
        : record.final_bucket === 'MISSING_IN_2B' ||
            record.final_bucket === 'PROBABLE_FUZZY_MATCH'
          ? 'Hold Pending (Keep Out of 3B)'
          : 'Confirm Policy Sign-Off'

  async function handleAction(decision: CAReviewRequest['decision']) {
    if (!isNoteValid) {
      setCardError('Enter a CA audit note (min 3 chars) or pick a quick chip below.')
      noteInputRef.current?.focus()
      return
    }
    setCardError(null)
    setSubmittingDecision(decision)
    try {
      await onSubmitReview(record.input.invoice_id, {
        decision,
        override_ims_action:
          decision === 'CA_OVERRIDDEN' ? overrideAction : null,
        ca_note: trimmedNote,
      })
    } catch (err) {
      setCardError(
        err instanceof Error ? err.message : 'Failed to submit CA decision.',
      )
    } finally {
      setSubmittingDecision(null)
    }
  }

  return (
    <div className="flex flex-1 flex-col justify-between bg-white p-5 sm:p-6 dark:bg-zinc-950">
      <div className="space-y-4">
        {/* De-Cluttered Header (MAX 2 micro-tags) */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[2px] bg-[#0F1211] px-2 py-0.5 font-mono text-xs font-semibold text-white dark:bg-zinc-800">
                {record.input.invoice_id}
              </span>
              <h3 className="text-base font-bold text-zinc-950 dark:text-zinc-50">
                {record.input.supplier_name}
              </h3>
              <span className="rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                {bucketStyle.label}
              </span>
              {supplierRisk ? (
                <span
                  className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${RISK_BAND_STYLES[supplierRisk.band].className}`}
                >
                  Risk {supplierRisk.risk_score}/100
                </span>
              ) : (
                <span
                  className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-medium ${statusStyle.className}`}
                >
                  {statusStyle.label}
                </span>
              )}
            </div>
            <p className="mt-1.5 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
              GSTIN {record.input.supplier_gstin} · Bill{' '}
              {record.input.invoice_number} · {record.input.invoice_date} ·
              HSN/SAC {record.input.hsn_sac_code}
            </p>
          </div>

          <div className="text-left lg:text-right">
            <p className="font-mono text-xl font-bold text-zinc-950 tabular-nums dark:text-zinc-50">
              {formatINR(record.input.total_paise)}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
              Taxable {formatINR(record.input.taxable_paise)} · CGST{' '}
              {formatINR(record.input.cgst_paise)} · SGST{' '}
              {formatINR(record.input.sgst_paise)} · IGST{' '}
              {formatINR(record.input.igst_paise)}
            </p>
          </div>
        </div>

        {/* Impact Callout Strip */}
        <div className="border-l-2 border-amber-600 bg-amber-50/50 px-3 py-2 text-[13px] dark:bg-amber-950/20">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-amber-900 dark:text-amber-300">
              {record.ca_review_reason
                ? `Trigger: ${record.ca_review_reason}`
                : 'Manual CA Partner sign-off required.'}
            </span>
            <span className="font-mono text-[12px] font-semibold text-zinc-950 tabular-nums dark:text-zinc-100">
              GSTR-3B Impact: {consequenceText}
            </span>
          </div>
          {(imsTableRef || showOcrLowConf) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {imsTableRef && (
                <span
                  className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${MICRO_TAG_CLASS[imsTableRef.tone]}`}
                >
                  {imsTableRef.label}
                </span>
              )}
              {showOcrLowConf && (
                <span
                  className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-medium ${MICRO_TAG_CLASS.amber}`}
                >
                  OCR Low-Conf
                </span>
              )}
            </div>
          )}
        </div>

        {/* Borderless 2-Column Agent Audit Diff */}
        <div className="grid gap-5 border-y border-zinc-200 py-4 dark:border-zinc-800 md:grid-cols-2 md:gap-0 md:divide-x md:divide-zinc-200 dark:md:divide-zinc-800">
          {/* Left Column: Agent 1 Diagnoser */}
          <div className="space-y-2.5 md:pr-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Agent 1 · Diagnoser
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                  {summaryAgent1Model ?? 'default model'}
                </span>
                <span
                  className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-medium ${diagnoserActionStyle.className}`}
                >
                  {diagnoserActionStyle.label}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-0.5 font-mono font-semibold text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                {record.diagnoser.root_cause_group}
              </span>
              <span className="text-zinc-500 dark:text-zinc-400">
                {record.diagnoser.expense_category}
              </span>
            </div>

            <blockquote className="flex items-start gap-2 rounded-[3px] border border-zinc-200 bg-[#F7F7F5] px-2.5 py-2 font-mono text-[13px] text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
              <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <span>&ldquo;{record.diagnoser.evidence_quote}&rdquo;</span>
            </blockquote>

            <p className="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
              {record.diagnoser.reasoning}
            </p>
          </div>

          {/* Right Column: Agent 2 Independent Auditor + Stark Terminal Raw Input */}
          <div className="space-y-2.5 md:pl-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Agent 2 · Independent Auditor
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                  {summaryAgent2Model ?? 'default model'}
                </span>
                <span
                  className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                    overruled
                      ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-800/80 dark:bg-red-950/60 dark:text-red-300'
                      : verdictStyle.className
                  }`}
                >
                  {verdictLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              {record.auditor.quote_verified ? (
                <span className="inline-flex items-center gap-1 font-semibold text-[#047857] dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Quote verified against raw invoice line
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C] dark:text-red-400">
                  <XCircle className="h-3.5 w-3.5" />
                  Quote check failed — inspect raw text
                </span>
              )}
            </div>

            <div className="rounded-[3px] bg-zinc-950 px-3 py-2 font-mono text-[13px] text-zinc-100">
              <span className="text-zinc-400">line_description: </span>
              &quot;{record.input.line_description}&quot;
            </div>

            <p className="text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300">
              {record.auditor.auditor_reason}
            </p>

            <p className="text-[11px] leading-relaxed text-zinc-500 italic dark:text-zinc-400">
              Verbatim check eliminates fabricated quotes; it does not guarantee
              legal interpretation — CA sign-off required.
            </p>

            {record.rule_result.rule_notes.length > 0 && (
              <ul className="space-y-0.5 font-mono text-[12px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                {record.rule_result.rule_notes.map((note, idx) => (
                  <li key={`${record.input.invoice_id}-note-${idx}`}>
                    · {note}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* High-Contrast Sign-Off Bar */}
      <div className="mt-4">
        {cardError && (
          <div className="mb-3 flex items-center gap-2 rounded-[4px] border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{cardError}</span>
          </div>
        )}

        {isPending ? (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="md:col-span-2">
                <label
                  htmlFor={`ca-note-${record.input.invoice_id}`}
                  className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300"
                >
                  CA Partner Audit Note{' '}
                  <span className="text-[#B91C1C] dark:text-red-400">*</span>
                </label>
                <input
                  ref={noteInputRef}
                  id={`ca-note-${record.input.invoice_id}`}
                  type="text"
                  value={caNote}
                  disabled={isMutating}
                  onChange={(e) => {
                    setCaNote(e.target.value)
                    if (cardError) setCardError(null)
                  }}
                  placeholder="Enter sign-off reason (min 3 chars) or click a chip below..."
                  className={`mt-1 w-full rounded-[4px] border bg-white px-3 py-2 text-[13px] text-zinc-950 placeholder:text-zinc-400 focus:outline-none dark:bg-zinc-950 dark:text-zinc-100 ${
                    cardError
                      ? 'border-red-600 ring-1 ring-red-600'
                      : 'border-zinc-300 focus:border-[#047857] dark:border-zinc-700 dark:focus:border-emerald-500'
                  }`}
                />
                {/* 1-Click Quick-Note Chips */}
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {QUICK_NOTES.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setCaNote(chip)
                        setCardError(null)
                      }}
                      className="btn-press rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-2 py-0.5 font-mono text-[12px] text-zinc-700 hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor={`override-action-${record.input.invoice_id}`}
                  className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300"
                >
                  Override IMS Action
                </label>
                <select
                  id={`override-action-${record.input.invoice_id}`}
                  value={overrideAction}
                  disabled={isMutating}
                  onChange={(e) =>
                    setOverrideAction(
                      e.target.value as Exclude<IMSAction, 'ESCALATE_TO_CA'>,
                    )
                  }
                  className="mt-1 w-full rounded-[4px] border border-zinc-300 bg-white px-2.5 py-2 text-[13px] text-zinc-900 focus:border-[#047857] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {OVERRIDE_ACTIONS.map((action) => (
                    <option key={action} value={action}>
                      {IMS_ACTION_STYLES[action].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => void handleAction('CA_APPROVED')}
                  className="btn-press inline-flex items-center gap-1.5 rounded-[4px] bg-[#047857] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submittingDecision === 'CA_APPROVED' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  {primaryConfirmLabel}
                </button>

                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => void handleAction('CA_REJECTED')}
                  className="btn-press inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-300 bg-white px-3.5 py-2 text-[13px] font-semibold text-zinc-900 hover:border-red-400 hover:bg-red-50 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-red-950/50 dark:hover:text-red-300"
                >
                  {submittingDecision === 'CA_REJECTED' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  Reject Invoice
                </button>

                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => void handleAction('CA_OVERRIDDEN')}
                  className="btn-press inline-flex items-center gap-1.5 rounded-[4px] bg-zinc-900 px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  {submittingDecision === 'CA_OVERRIDDEN' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ClipboardCheck className="h-3.5 w-3.5" />
                  )}
                  Override to {IMS_ACTION_STYLES[overrideAction].label}
                </button>

                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                  <RotateCcw className="h-3 w-3" />
                  Reversible · 1-Click SQLite Revert
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 text-xs dark:border-zinc-800">
            <div>
              <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                Resolved ({statusStyle.label})
              </span>
              {record.ca_note && (
                <span className="ml-2 text-zinc-600 dark:text-zinc-300">
                  — &ldquo;{record.ca_note}&rdquo;
                </span>
              )}
            </div>
            <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              Audit Log → Revert in Tab 3 to undo
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export function CAReviewTab({
  closeDetail,
  suppliers,
  isMutating,
  error,
  onReviewInvoice,
  onGetWhatsAppReminder,
}: CAReviewTabProps) {
  const [subView, setSubView] = useState<'exceptions' | 'suppliers'>(
    'exceptions',
  )
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(
    null,
  )
  const [showAllSuppliers, setShowAllSuppliers] = useState(false)
  const [showResolved, setShowResolved] = useState(false)
  const [openWhyGstin, setOpenWhyGstin] = useState<string | null>(null)
  const [waLoadingGstin, setWaLoadingGstin] = useState<string | null>(null)
  const [copiedWaGstin, setCopiedWaGstin] = useState<string | null>(null)
  const [waError, setWaError] = useState<string | null>(null)
  const [waCache, setWaCache] = useState<Record<string, WhatsAppReminder>>({})

  const supplierByGstin = new Map(
    suppliers.map((s) => [s.gstin.trim().toUpperCase(), s]),
  )

  const pendingRecords = useMemo(
    () =>
      (closeDetail?.invoices ?? []).filter(
        (inv) =>
          inv.needs_ca_review && inv.final_status === 'PENDING_CA_REVIEW',
      ),
    [closeDetail?.invoices],
  )
  const resolvedExceptionRecords = useMemo(
    () =>
      (closeDetail?.invoices ?? []).filter(
        (inv) =>
          inv.final_status === 'CA_APPROVED' ||
          inv.final_status === 'CA_REJECTED' ||
          inv.final_status === 'CA_OVERRIDDEN' ||
          inv.final_status === 'REVERTED',
      ),
    [closeDetail?.invoices],
  )

  const visibleRecords = useMemo(
    () =>
      showResolved
        ? [...pendingRecords, ...resolvedExceptionRecords]
        : pendingRecords,
    [showResolved, pendingRecords, resolvedExceptionRecords],
  )

  const activeRecord =
    visibleRecords.find((r) => r.input.invoice_id === selectedInvoiceId) ??
    visibleRecords[0] ??
    null

  const atRiskSuppliers = suppliers.filter(
    (s) => s.missing_bill_value_paise > 0,
  )
  const visibleSuppliers = showAllSuppliers ? suppliers : atRiskSuppliers

  useEffect(() => {
    if (subView !== 'exceptions' || visibleRecords.length === 0) return

    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      if (event.key === 'j' || event.key === 'J' || event.key === 'ArrowDown') {
        event.preventDefault()
        const idx = visibleRecords.findIndex(
          (r) => r.input.invoice_id === activeRecord?.input.invoice_id,
        )
        const nextIdx = Math.min(visibleRecords.length - 1, Math.max(0, idx) + 1)
        setSelectedInvoiceId(visibleRecords[nextIdx].input.invoice_id)
      } else if (
        event.key === 'k' ||
        event.key === 'K' ||
        event.key === 'ArrowUp'
      ) {
        event.preventDefault()
        const idx = visibleRecords.findIndex(
          (r) => r.input.invoice_id === activeRecord?.input.invoice_id,
        )
        const prevIdx = Math.max(0, idx - 1)
        setSelectedInvoiceId(visibleRecords[prevIdx].input.invoice_id)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [subView, visibleRecords, activeRecord])

  async function handleSendWhatsApp(gstin: string) {
    setWaError(null)
    setWaLoadingGstin(gstin)
    try {
      const reminder = waCache[gstin] ?? (await onGetWhatsAppReminder(gstin))
      setWaCache((prev) => ({ ...prev, [gstin]: reminder }))
      window.open(reminder.wa_link, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setWaError(
        err instanceof Error
          ? err.message
          : 'Unable to draft WhatsApp reminder.',
      )
    } finally {
      setWaLoadingGstin(null)
    }
  }

  async function handleCopyWhatsApp(gstin: string) {
    setWaError(null)
    setWaLoadingGstin(gstin)
    try {
      const reminder = waCache[gstin] ?? (await onGetWhatsAppReminder(gstin))
      setWaCache((prev) => ({ ...prev, [gstin]: reminder }))
      await navigator.clipboard.writeText(reminder.message)
      setCopiedWaGstin(gstin)
      setTimeout(() => {
        setCopiedWaGstin((prev) => (prev === gstin ? null : prev))
      }, 2000)
    } catch (err) {
      setWaError(
        err instanceof Error
          ? err.message
          : 'Unable to copy WhatsApp reminder.',
      )
    } finally {
      setWaLoadingGstin(null)
    }
  }

  return (
    <div className="space-y-4">
      {/* Compact Header Strip */}
      <section
        data-tour="ca-queue-panel"
        className="flex flex-col gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800 lg:flex-row lg:items-center lg:justify-between"
      >
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            CA Partner Exception Queue
          </h2>
          <p className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
            {pendingRecords.length} pending sign-off
            {resolvedExceptionRecords.length > 0
              ? ` · ${resolvedExceptionRecords.length} resolved`
              : ''}
            {' · '}J/K to step queue
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="CA Queue sections"
            className="inline-flex rounded-[4px] bg-[#F7F7F5] p-0.5 dark:bg-zinc-900"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'exceptions'}
              onClick={() => setSubView('exceptions')}
              className={`btn-press rounded-[3px] px-3 py-1 text-xs font-medium transition-colors ${
                subView === 'exceptions'
                  ? 'border border-zinc-200 bg-white font-semibold text-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              Exceptions ({pendingRecords.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'suppliers'}
              onClick={() => setSubView('suppliers')}
              className={`btn-press rounded-[3px] px-3 py-1 text-xs font-medium transition-colors ${
                subView === 'suppliers'
                  ? 'border border-zinc-200 bg-white font-semibold text-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              Vendor Risk ({atRiskSuppliers.length} missing / {suppliers.length})
            </button>
          </div>

          {subView === 'exceptions' && (
            <button
              type="button"
              onClick={() => setShowResolved((prev) => !prev)}
              className="btn-press inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              {showResolved ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              {showResolved ? 'Hide resolved' : 'Show resolved'} (
              {resolvedExceptionRecords.length})
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-[4px] border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400" />
          <div>
            <p className="font-semibold">CA Review Action Error</p>
            <p className="text-xs text-red-800 dark:text-red-200">{error}</p>
          </div>
        </div>
      )}

      {/* 2-Pane Split Exception Inbox */}
      {subView === 'exceptions' && (
        <>
          {visibleRecords.length === 0 || !activeRecord ? (
            <section className="rounded-[4px] border border-zinc-200 bg-zinc-50 bg-tech-grid p-10 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#047857] dark:text-emerald-400" />
              <h3 className="mt-3 text-sm font-bold text-zinc-950 dark:text-zinc-50">
                {closeDetail
                  ? 'All CA exceptions are cleared'
                  : 'No close loaded'}
              </h3>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {closeDetail
                  ? 'Proceed to Tab 3 (GSTR-3B Dossier & Audit Log) to copy supplier chase drafts or inspect the audit trail.'
                  : 'Run a monthly close from Tab 1 to inspect CA partner exceptions.'}
              </p>
            </section>
          ) : (
            <div className="flex flex-col overflow-hidden rounded-[4px] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:flex-row">
              {/* Left Queue Rail (320px) */}
              <div
                role="listbox"
                aria-label="Pending exception queue"
                className="max-h-72 w-full shrink-0 divide-y divide-zinc-100 overflow-y-auto border-b border-zinc-200 dark:divide-zinc-900 dark:border-zinc-800 lg:max-h-[calc(100vh-190px)] lg:w-[320px] lg:border-r lg:border-b-0"
              >
                {visibleRecords.map((rec) => {
                  const isActive =
                    rec.input.invoice_id === activeRecord.input.invoice_id
                  const tag = getShortExceptionTag(rec)
                  const stripeClass =
                    tag.tone === 'crimson'
                      ? 'border-l-2 border-l-red-600'
                      : tag.tone === 'emerald'
                        ? 'border-l-2 border-l-emerald-600'
                        : 'border-l-2 border-l-amber-500'
                  const activeBg = isActive
                    ? 'bg-zinc-100 dark:bg-zinc-900'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50'

                  return (
                    <button
                      key={rec.input.invoice_id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => setSelectedInvoiceId(rec.input.invoice_id)}
                      className={`w-full px-3.5 py-3 text-left transition-colors ${stripeClass} ${activeBg}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
                          {rec.input.invoice_id}
                        </span>
                        <span className="font-mono text-[13px] font-semibold tabular-nums text-zinc-900 dark:text-zinc-200">
                          {formatINR(rec.input.total_paise)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[13px] text-zinc-600 dark:text-zinc-400">
                        {rec.input.supplier_name}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span
                          className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-medium ${MICRO_TAG_CLASS[tag.tone]}`}
                        >
                          {tag.label}
                        </span>
                        {rec.final_status !== 'PENDING_CA_REVIEW' && (
                          <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                            {FINAL_STATUS_STYLES[rec.final_status].label}
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* Right Decision Canvas */}
              <ExceptionDecisionCanvas
                key={activeRecord.input.invoice_id}
                record={activeRecord}
                supplierRisk={supplierByGstin.get(
                  activeRecord.input.supplier_gstin.trim().toUpperCase(),
                )}
                summaryAgent1Model={closeDetail?.summary.agent1_model}
                summaryAgent2Model={closeDetail?.summary.agent2_model}
                isMutating={isMutating}
                onSubmitReview={onReviewInvoice}
              />
            </div>
          )}
        </>
      )}

      {/* Stark Hairline Vendor Risk Table (Default-Filtered to Missing > ₹0) */}
      {subView === 'suppliers' && (
        <section className="rounded-[4px] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-zinc-50">
                6-Month Supplier Risk Scorecard &amp; WhatsApp Follow-Up
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Default-filtered to vendors with Missing ITC &gt; ₹0.00. Human
                taps Send in WhatsApp.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAllSuppliers((prev) => !prev)}
              className="btn-press rounded-[4px] border border-zinc-200 bg-[#F7F7F5] px-2.5 py-1 font-mono text-xs font-medium text-zinc-900 hover:bg-zinc-200/70 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              {showAllSuppliers
                ? `Missing > ₹0 only (${atRiskSuppliers.length})`
                : `Show all ${suppliers.length} suppliers`}
            </button>
          </div>

          {waError && (
            <div className="mx-4 mt-3 flex items-center gap-2 rounded-[4px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{waError}</span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-left text-[13px] dark:divide-zinc-800">
              <thead className="bg-[#F7F7F5] font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
                <tr>
                  <th className="px-4 py-2.5">Risk</th>
                  <th className="px-4 py-2.5">Supplier</th>
                  <th className="px-4 py-2.5">GSTIN &amp; Phone</th>
                  <th className="px-4 py-2.5 text-right">Missing Value</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-900 dark:bg-zinc-950">
                {visibleSuppliers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="bg-zinc-50/70 bg-tech-grid px-4 py-8 text-center text-xs text-zinc-500 dark:bg-zinc-900/40 dark:text-zinc-400"
                    >
                      No suppliers have missing GSTR-2B bills in this close.
                    </td>
                  </tr>
                ) : (
                  visibleSuppliers.map((sup) => {
                    const isWhyOpen = openWhyGstin === sup.gstin
                    const isBusy = waLoadingGstin === sup.gstin
                    const isCopied = copiedWaGstin === sup.gstin
                    const hasMissing = sup.missing_bill_value_paise > 0
                    return (
                      <tr
                        key={sup.gstin}
                        className="align-top transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${RISK_BAND_STYLES[sup.band].className}`}
                          >
                            {sup.risk_score} · {sup.band}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                              {sup.name}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenWhyGstin(isWhyOpen ? null : sup.gstin)
                              }
                              aria-expanded={isWhyOpen}
                              className="inline-flex items-center gap-1 rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-700 hover:bg-zinc-200/70 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                            >
                              <HelpCircle className="h-3 w-3" />
                              Why
                            </button>
                          </div>
                          {isWhyOpen && (
                            <ul className="mt-2 space-y-0.5 border-l-2 border-zinc-300 pl-2.5 font-mono text-[11px] text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
                              {sup.factors.map((factor, idx) => (
                                <li key={`${sup.gstin}-factor-${idx}`}>
                                  · {factor}
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] text-zinc-500 tabular-nums dark:text-zinc-400">
                          <div>{sup.gstin}</div>
                          <div>{sup.phone}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold whitespace-nowrap tabular-nums text-zinc-950 dark:text-zinc-100">
                          <div>{formatINR(sup.missing_bill_value_paise)}</div>
                          <div className="text-[11px] font-normal text-zinc-500">
                            {sup.missing_bill_count} bill
                            {sup.missing_bill_count === 1 ? '' : 's'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {hasMissing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSendWhatsApp(sup.gstin)}
                                className="btn-press inline-flex items-center gap-1.5 rounded-[4px] bg-[#047857] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46] disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <MessageCircle className="h-3.5 w-3.5" />
                                )}
                                WhatsApp Chase
                                <ExternalLink className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleCopyWhatsApp(sup.gstin)}
                                className="btn-press inline-flex items-center gap-1 rounded-[4px] border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                              >
                                {isCopied ? (
                                  <Check className="h-3.5 w-3.5 text-[#047857]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                {isCopied ? 'Copied' : 'Copy'}
                              </button>
                            </div>
                          ) : (
                            <span className="font-mono text-[11px] text-zinc-400">
                              No missing bills
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
