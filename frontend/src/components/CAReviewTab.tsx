import {
  AlertCircle,
  AlertTriangle,
  Bot,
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
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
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
  RULE_FLAG_STYLES,
} from '../utils/formatters'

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
      'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  MEDIUM: {
    className:
      'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300',
  },
  HIGH: {
    className:
      'border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239] dark:border-rose-800/80 dark:bg-rose-950/70 dark:text-rose-300',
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
      'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
  },
  DISAGREE: {
    label: 'DISAGREE',
    className:
      'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
  },
  ESCALATE_TO_CA: {
    label: 'ESCALATE TO CA',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
}

interface ExceptionCardProps {
  record: InvoiceCloseRecord
  supplierRisk?: SupplierRisk
  isMutating: boolean
  onSubmitReview: (invoiceId: string, payload: CAReviewRequest) => Promise<void>
}

function ExceptionReviewCard({
  record,
  supplierRisk,
  isMutating,
  onSubmitReview,
}: ExceptionCardProps) {
  const defaultOverride: Exclude<IMSAction, 'ESCALATE_TO_CA'> =
    record.final_ims_action === 'ESCALATE_TO_CA'
      ? 'KEEP_PENDING'
      : record.final_ims_action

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
  const finalActionStyle = IMS_ACTION_STYLES[record.final_ims_action]

  const displayFlags = [...record.rule_result.rule_flags]
  if (
    record.diagnoser.blocked_itc_sec_17_5 &&
    !displayFlags.includes('BLOCKED_ITC_SEC_17_5')
  ) {
    displayFlags.push('BLOCKED_ITC_SEC_17_5')
  }

  async function handleAction(decision: CAReviewRequest['decision']) {
    if (!isNoteValid) {
      setCardError('Enter a CA audit note of at least 3 characters.')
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
    <article className="rounded-xl border border-[#DDD9CE] bg-white dark:border-slate-800 dark:bg-[#101822]">
      {/* Header */}
      <div className="border-b border-[#DDD9CE] px-5 py-4 dark:border-slate-800">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#0B1219] px-2 py-0.5 font-mono text-xs font-semibold text-white dark:bg-[#1E293B]">
                {record.input.invoice_id}
              </span>
              <h3 className="text-base font-bold text-[#111827] dark:text-white">
                {record.input.supplier_name}
              </h3>
              <span className="font-mono text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
                {record.input.invoice_number} · {record.input.invoice_date}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[#4B5563] dark:text-slate-300">
              GSTIN:{' '}
              <span className="font-mono font-semibold text-[#111827] dark:text-white">
                {record.input.supplier_gstin}
              </span>{' '}
              · HSN/SAC:{' '}
              <span className="font-mono text-[#111827] dark:text-white">
                {record.input.hsn_sac_code}
              </span>{' '}
              · {record.input.line_description}
            </p>
          </div>

          <div className="flex flex-col items-start gap-1 lg:items-end">
            <p className="font-mono text-lg font-bold text-[#111827] tabular-nums dark:text-white">
              {formatINR(record.input.total_paise)}
            </p>
            <p className="font-mono text-[11px] text-[#4B5563] tabular-nums dark:text-slate-300">
              Taxable {formatINR(record.input.taxable_paise)} · CGST{' '}
              {formatINR(record.input.cgst_paise)} · SGST{' '}
              {formatINR(record.input.sgst_paise)} · IGST{' '}
              {formatINR(record.input.igst_paise)}
            </p>
          </div>
        </div>

        {/* Status & Flag Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusStyle.className}`}
          >
            {statusStyle.label}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${bucketStyle.className}`}
          >
            {bucketStyle.label}
          </span>
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${finalActionStyle.className}`}
          >
            IMS: {finalActionStyle.label}
          </span>
          {supplierRisk && (
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${RISK_BAND_STYLES[supplierRisk.band].className}`}
            >
              Vendor Risk {supplierRisk.risk_score}/100 ({supplierRisk.band})
            </span>
          )}
          {displayFlags.map((flag) => {
            const flagStyle = RULE_FLAG_STYLES[flag]
            return (
              <span
                key={flag}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${flagStyle.className}`}
              >
                <AlertTriangle className="h-3 w-3" />
                {flagStyle.label}
              </span>
            )
          })}
        </div>

        {record.ca_review_reason && (
          <p className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#92400E] dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300">
            Escalation Trigger: {record.ca_review_reason}
          </p>
        )}
      </div>

      {/* Side-by-Side 2-Column Agent Glass-Box */}
      <div className="grid gap-4 p-5 md:grid-cols-2">
        {/* Agent 1: Diagnoser */}
        <div className="rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-4 dark:border-slate-800 dark:bg-[#0B1219]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-[#1D4ED8] dark:text-sky-400" />
              <span className="text-xs font-bold text-[#111827] dark:text-white">
                Agent 1 · Diagnoser
              </span>
            </div>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${diagnoserActionStyle.className}`}
            >
              {diagnoserActionStyle.label}
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-md border border-[#DDD9CE] bg-white px-2 py-0.5 font-mono font-semibold text-[#111827] dark:border-slate-700 dark:bg-[#101822] dark:text-slate-200">
              {record.diagnoser.root_cause_group}
            </span>
            <span className="text-[#4B5563] dark:text-slate-300">
              {record.diagnoser.expense_category}
            </span>
          </div>

          <blockquote className="mt-3 flex items-start gap-2 rounded-lg border border-[#BFDBFE] bg-white px-3 py-2.5 text-xs text-[#111827] dark:border-sky-800/80 dark:bg-[#101822] dark:text-slate-100">
            <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-sky-400" />
            <span>“{record.diagnoser.evidence_quote}”</span>
          </blockquote>

          <p className="mt-2.5 text-xs leading-relaxed text-[#4B5563] dark:text-slate-300">
            {record.diagnoser.reasoning}
          </p>
        </div>

        {/* Agent 2: Auditor */}
        <div className="rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-4 dark:border-slate-800 dark:bg-[#0B1219]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
              <span className="text-xs font-bold text-[#111827] dark:text-white">
                Agent 2 · Independent Auditor
              </span>
            </div>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${verdictStyle.className}`}
            >
              {verdictStyle.label}
            </span>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            {record.auditor.quote_verified ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[#065F46] dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Evidence quote verified against raw invoice line
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-[#9F1239] dark:text-rose-300">
                <XCircle className="h-3.5 w-3.5" />
                Quote verification failed — manual check required
              </span>
            )}
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#111827] dark:text-slate-200">
            {record.auditor.auditor_reason}
          </p>

          {record.rule_result.rule_notes.length > 0 && (
            <div className="mt-3 border-t border-[#DDD9CE] pt-2.5 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-[#4B5563] dark:text-slate-300">
                Deterministic Rule Notes
              </p>
              <ul className="mt-1 space-y-1 text-xs text-[#4B5563] dark:text-slate-300">
                {record.rule_result.rule_notes.map((note, idx) => (
                  <li key={`${record.input.invoice_id}-note-${idx}`}>
                    • {note}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="rounded-b-xl border-t border-[#DDD9CE] bg-[#F7F5F0] px-5 py-4 dark:border-slate-800 dark:bg-[#0B1219]">
        {cardError && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#9F1239] dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-200">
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
                  className="block text-xs font-semibold text-[#111827] dark:text-white"
                >
                  CA Partner Audit Note{' '}
                  <span className="text-[#BE123C] dark:text-rose-400">*</span>{' '}
                  <span className="font-normal text-[#4B5563] dark:text-slate-300">
                    (min 3 chars, recorded in immutable audit trail)
                  </span>
                </label>
                <input
                  id={`ca-note-${record.input.invoice_id}`}
                  type="text"
                  value={caNote}
                  disabled={isMutating}
                  onChange={(e) => setCaNote(e.target.value)}
                  placeholder="e.g. Confirmed Sec 17(5) food catering; mark ineligible in GSTR-3B."
                  className="mt-1 w-full rounded-lg border border-[#D6D1C4] bg-white px-3 py-2 text-xs text-[#111827] placeholder:text-[#6B7280] focus:border-[#047857] focus:outline-none disabled:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#101822] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:disabled:bg-slate-800"
                />
              </div>

              <div>
                <label
                  htmlFor={`override-action-${record.input.invoice_id}`}
                  className="block text-xs font-semibold text-[#111827] dark:text-white"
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
                  className="mt-1 w-full rounded-lg border border-[#D6D1C4] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#047857] focus:outline-none disabled:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#101822] dark:text-slate-100 dark:focus:border-emerald-500 dark:disabled:bg-slate-800"
                >
                  {OVERRIDE_ACTIONS.map((action) => (
                    <option key={action} value={action}>
                      {IMS_ACTION_STYLES[action].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
                {isNoteValid
                  ? 'Ready for CA Partner sign-off.'
                  : `${Math.max(0, 3 - trimmedNote.length)} more character${3 - trimmedNote.length === 1 ? '' : 's'} required in CA note.`}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!isNoteValid || isMutating}
                  onClick={() => void handleAction('CA_APPROVED')}
                  className="btn-press inline-flex items-center gap-1.5 rounded-lg bg-[#047857] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#059669]"
                >
                  {submittingDecision === 'CA_APPROVED' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Approve
                </button>

                <button
                  type="button"
                  disabled={!isNoteValid || isMutating}
                  onClick={() => void handleAction('CA_REJECTED')}
                  className="btn-press inline-flex items-center gap-1.5 rounded-lg bg-[#BE123C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#9F1239] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submittingDecision === 'CA_REJECTED' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  Reject
                </button>

                <button
                  type="button"
                  disabled={!isNoteValid || isMutating}
                  onClick={() => void handleAction('CA_OVERRIDDEN')}
                  className="btn-press inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submittingDecision === 'CA_OVERRIDDEN' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ClipboardCheck className="h-3.5 w-3.5" />
                  )}
                  Override
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="font-bold text-[#111827] dark:text-white">
                Resolved ({statusStyle.label})
              </span>
              {record.ca_note && (
                <span className="ml-2 text-[#4B5563] dark:text-slate-300">
                  — “{record.ca_note}”
                </span>
              )}
            </div>
            <span className="text-[11px] font-medium text-[#4B5563] dark:text-slate-300">
              Use Audit Log → Revert in Tab 3 to roll back this decision.
            </span>
          </div>
        )}
      </div>
    </article>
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
  const [showResolved, setShowResolved] = useState(false)
  const [openWhyGstin, setOpenWhyGstin] = useState<string | null>(null)
  const [waLoadingGstin, setWaLoadingGstin] = useState<string | null>(null)
  const [copiedWaGstin, setCopiedWaGstin] = useState<string | null>(null)
  const [waError, setWaError] = useState<string | null>(null)
  const [waCache, setWaCache] = useState<Record<string, WhatsAppReminder>>({})

  const supplierByGstin = new Map(
    suppliers.map((s) => [s.gstin.trim().toUpperCase(), s]),
  )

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

  const invoices = closeDetail?.invoices ?? []
  const pendingRecords = invoices.filter(
    (inv) => inv.needs_ca_review && inv.final_status === 'PENDING_CA_REVIEW',
  )
  const resolvedExceptionRecords = invoices.filter(
    (inv) =>
      inv.final_status === 'CA_APPROVED' ||
      inv.final_status === 'CA_REJECTED' ||
      inv.final_status === 'CA_OVERRIDDEN' ||
      inv.final_status === 'REVERTED',
  )

  const visibleRecords = showResolved
    ? [...pendingRecords, ...resolvedExceptionRecords]
    : pendingRecords

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <section
        data-tour="ca-queue-panel"
        className="flex flex-col gap-3 rounded-xl border border-[#DDD9CE] bg-white p-5 dark:border-slate-800 dark:bg-[#101822] sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h2 className="text-base font-bold text-[#111827] dark:text-white">
            CA Partner Exception Review Queue
          </h2>
          <p className="mt-1 text-sm text-[#4B5563] tabular-nums dark:text-slate-300">
            {pendingRecords.length} pending exception
            {pendingRecords.length === 1 ? '' : 's'} requiring CA sign-off
            {resolvedExceptionRecords.length > 0
              ? ` · ${resolvedExceptionRecords.length} resolved`
              : ''}
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowResolved((prev) => !prev)}
          className="btn-press inline-flex items-center gap-2 rounded-lg border border-[#D6D1C4] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]"
        >
          {showResolved ? (
            <EyeOff className="h-4 w-4 text-[#4B5563] dark:text-slate-300" />
          ) : (
            <Eye className="h-4 w-4 text-[#4B5563] dark:text-slate-300" />
          )}
          {showResolved ? 'Hide resolved exceptions' : 'Show resolved exceptions'}
          <span className="rounded-full bg-[#EFECE4] px-2 py-0.5 font-mono text-[11px] text-[#111827] tabular-nums dark:bg-slate-800 dark:text-slate-200">
            {resolvedExceptionRecords.length}
          </span>
        </button>
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239] dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE123C] dark:text-rose-400" />
          <div>
            <p className="font-semibold">CA Review Action Error</p>
            <p className="text-xs text-[#9F1239] dark:text-rose-200">{error}</p>
          </div>
        </div>
      )}

      {/* Supplier Risk Scorecard + One-Click WhatsApp Reminder */}
      {suppliers.length > 0 && (
        <section className="rounded-xl border border-[#DDD9CE] bg-white dark:border-slate-800 dark:bg-[#101822]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD9CE] px-5 py-3.5 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                6-Month Supplier Risk Scorecard &amp; WhatsApp Follow-Up
              </h3>
              <p className="text-xs text-[#4B5563] dark:text-slate-300">
                Scores 0–100 from 6-month filing history. Inspect factors or
                open a pre-filled WhatsApp reminder (human taps Send).
              </p>
            </div>
            <span className="rounded-full bg-[#EFECE4] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#111827] tabular-nums dark:bg-slate-800 dark:text-slate-200">
              {suppliers.length} suppliers
            </span>
          </div>

          {waError && (
            <div className="mx-5 mt-3 flex items-center gap-2 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#9F1239] dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{waError}</span>
            </div>
          )}

          <div className="divide-y divide-[#EFECE4] dark:divide-slate-800/80">
            {suppliers.map((sup) => {
              const isWhyOpen = openWhyGstin === sup.gstin
              const isBusy = waLoadingGstin === sup.gstin
              const isCopied = copiedWaGstin === sup.gstin
              return (
                <div key={sup.gstin} className="px-5 py-3">
                  <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${RISK_BAND_STYLES[sup.band].className}`}
                      >
                        {sup.risk_score} · {sup.band}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#111827] dark:text-white">
                          {sup.name}
                        </p>
                        <p className="font-mono text-[11px] text-[#4B5563] tabular-nums dark:text-slate-300">
                          {sup.gstin} · {sup.phone} · Missing:{' '}
                          {sup.missing_bill_count} (
                          {formatINR(sup.missing_bill_value_paise)})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenWhyGstin(isWhyOpen ? null : sup.gstin)
                        }
                        aria-expanded={isWhyOpen}
                        className="btn-press inline-flex items-center gap-1 rounded-md border border-[#D6D1C4] bg-[#F7F5F0] px-2 py-1 text-[11px] font-semibold text-[#111827] hover:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]"
                      >
                        <HelpCircle className="h-3 w-3" />
                        Why?
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSendWhatsApp(sup.gstin)}
                        className="btn-press inline-flex items-center gap-1.5 rounded-lg bg-[#047857] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46] disabled:opacity-50 dark:hover:bg-[#059669]"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <MessageCircle className="h-3.5 w-3.5" />
                        )}
                        Send on WhatsApp
                        <ExternalLink className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleCopyWhatsApp(sup.gstin)}
                        className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#D6D1C4] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#EFECE4] disabled:opacity-50 dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy Message</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {isWhyOpen && (
                    <div className="animate-panel-enter mt-2.5 rounded-lg border border-[#DDD9CE] bg-[#F7F5F0] p-3 text-xs dark:border-slate-800 dark:bg-[#0B1219]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#111827] dark:text-white">
                          Risk Factors ({sup.band} · Score {sup.risk_score}/100)
                        </span>
                        <span className="font-mono font-semibold text-[#9F1239] tabular-nums dark:text-rose-300">
                          Missing Bill Value:{' '}
                          {formatINR(sup.missing_bill_value_paise)}
                        </span>
                      </div>
                      <ul className="mt-1.5 space-y-1 text-[#4B5563] dark:text-slate-300">
                        {sup.factors.map((factor, idx) => (
                          <li key={`${sup.gstin}-factor-${idx}`}>
                            • {factor}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {visibleRecords.length === 0 ? (
        <section className="rounded-xl border border-[#DDD9CE] bg-white p-10 text-center dark:border-slate-800 dark:bg-[#101822]">
          <CheckCircle2 className="mx-auto h-9 w-9 text-[#047857] dark:text-emerald-400" />
          <h3 className="mt-3 text-base font-bold text-[#111827] dark:text-white">
            {closeDetail
              ? 'All CA exceptions are cleared'
              : 'No close loaded'}
          </h3>
          <p className="mt-1 text-sm text-[#4B5563] dark:text-slate-300">
            {closeDetail
              ? 'Proceed to Tab 3 (GSTR-3B Dossier & Audit Log) to copy supplier chase drafts or inspect the audit trail.'
              : 'Run a monthly close from Tab 1 to inspect CA partner exceptions.'}
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {visibleRecords.map((record) => (
            <ExceptionReviewCard
              key={record.input.invoice_id}
              record={record}
              supplierRisk={supplierByGstin.get(
                record.input.supplier_gstin.trim().toUpperCase(),
              )}
              isMutating={isMutating}
              onSubmitReview={onReviewInvoice}
            />
          ))}
        </div>
      )}
    </div>
  )
}
