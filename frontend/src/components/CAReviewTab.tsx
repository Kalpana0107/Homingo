import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  Loader2,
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
  isMutating: boolean
  error: string | null
  onReviewInvoice: (invoiceId: string, payload: CAReviewRequest) => Promise<void>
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
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  DISAGREE: {
    label: 'DISAGREE',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  ESCALATE_TO_CA: {
    label: 'ESCALATE TO CA',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
}

interface ExceptionCardProps {
  record: InvoiceCloseRecord
  isMutating: boolean
  onSubmitReview: (invoiceId: string, payload: CAReviewRequest) => Promise<void>
}

function ExceptionReviewCard({
  record,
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
    <article className="rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Header */}
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                {record.input.invoice_id}
              </span>
              <h3 className="text-base font-semibold text-slate-900">
                {record.input.supplier_name}
              </h3>
              <span className="font-mono text-xs text-slate-500">
                {record.input.invoice_number} · {record.input.invoice_date}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              GSTIN:{' '}
              <span className="font-mono font-medium text-slate-800">
                {record.input.supplier_gstin}
              </span>{' '}
              · HSN/SAC:{' '}
              <span className="font-mono text-slate-800">
                {record.input.hsn_sac_code}
              </span>{' '}
              · {record.input.line_description}
            </p>
          </div>

          <div className="flex flex-col items-start gap-1 lg:items-end">
            <p className="font-mono text-lg font-semibold text-slate-900">
              {formatINR(record.input.total_paise)}
            </p>
            <p className="font-mono text-[11px] text-slate-500">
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
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusStyle.className}`}
          >
            {statusStyle.label}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${bucketStyle.className}`}
          >
            {bucketStyle.label}
          </span>
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${finalActionStyle.className}`}
          >
            IMS: {finalActionStyle.label}
          </span>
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
          <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-medium text-amber-900">
            Escalation Trigger: {record.ca_review_reason}
          </p>
        )}
      </div>

      {/* Side-by-Side 2-Column Agent Glass-Box */}
      <div className="grid gap-4 p-5 md:grid-cols-2">
        {/* Agent 1: Diagnoser */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-indigo-600" />
              <span className="text-xs font-semibold tracking-wide text-slate-800 uppercase">
                Agent 1 · Diagnoser
              </span>
            </div>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${diagnoserActionStyle.className}`}
            >
              {diagnoserActionStyle.label}
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded bg-white px-2 py-0.5 font-mono font-medium text-slate-700 ring-1 ring-slate-200">
              {record.diagnoser.root_cause_group}
            </span>
            <span className="text-slate-500">
              {record.diagnoser.expense_category}
            </span>
          </div>

          <blockquote className="mt-3 rounded-md border-l-4 border-indigo-400 bg-white px-3 py-2 text-xs text-slate-800 italic shadow-2xs">
            “{record.diagnoser.evidence_quote}”
          </blockquote>

          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
            {record.diagnoser.reasoning}
          </p>
        </div>

        {/* Agent 2: Auditor */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span className="text-xs font-semibold tracking-wide text-slate-800 uppercase">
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
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Evidence quote verified against raw invoice line
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                <XCircle className="h-3.5 w-3.5" />
                Quote verification failed — manual check required
              </span>
            )}
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-700">
            {record.auditor.auditor_reason}
          </p>

          {record.rule_result.rule_notes.length > 0 && (
            <div className="mt-3 border-t border-slate-200 pt-2.5">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">
                Deterministic Rule Notes
              </p>
              <ul className="mt-1 space-y-1 text-xs text-slate-600">
                {record.rule_result.rule_notes.map((note, idx) => (
                  <li key={`${record.input.invoice_id}-note-${idx}`}>• {note}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="border-t border-slate-200 bg-slate-50/50 px-5 py-4">
        {cardError && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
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
                  className="block text-xs font-medium text-slate-700"
                >
                  CA Partner Audit Note{' '}
                  <span className="text-rose-600">*</span>{' '}
                  <span className="font-normal text-slate-400">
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
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-600 focus:outline-none disabled:bg-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor={`override-action-${record.input.invoice_id}`}
                  className="block text-xs font-medium text-slate-700"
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
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-slate-600 focus:outline-none disabled:bg-slate-100"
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
              <span className="text-[11px] text-slate-500">
                {isNoteValid
                  ? 'Ready for sign-off.'
                  : `${Math.max(0, 3 - trimmedNote.length)} more character${3 - trimmedNote.length === 1 ? '' : 's'} required in CA note.`}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!isNoteValid || isMutating}
                  onClick={() => void handleAction('CA_APPROVED')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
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
              <span className="font-semibold text-slate-800">
                Resolved ({statusStyle.label})
              </span>
              {record.ca_note && (
                <span className="ml-2 text-slate-600">
                  — “{record.ca_note}”
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-500">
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
  isMutating,
  error,
  onReviewInvoice,
}: CAReviewTabProps) {
  const [showResolved, setShowResolved] = useState(false)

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
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            CA Partner Exception Review Queue
          </h2>
          <p className="mt-1 text-sm text-slate-600">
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
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
        >
          {showResolved ? (
            <EyeOff className="h-4 w-4 text-slate-500" />
          ) : (
            <Eye className="h-4 w-4 text-slate-500" />
          )}
          {showResolved ? 'Hide resolved exceptions' : 'Show resolved exceptions'}
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
            {resolvedExceptionRecords.length}
          </span>
        </button>
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-medium">CA Review Action Error</p>
            <p className="text-xs text-rose-700">{error}</p>
          </div>
        </div>
      )}

      {visibleRecords.length === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            {closeDetail
              ? 'All CA exceptions are cleared'
              : 'No close loaded'}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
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
              isMutating={isMutating}
              onSubmitReview={onReviewInvoice}
            />
          ))}
        </div>
      )}
    </div>
  )
}

