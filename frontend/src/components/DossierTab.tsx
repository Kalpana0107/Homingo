import {
  AlertCircle,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  History,
  Loader2,
  Mail,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import type { CloseDetailResponse, EvalReport } from '../types/api'
import {
  formatDurationMs,
  formatINR,
  formatTimestampIST,
} from '../utils/formatters'

interface DossierTabProps {
  closeDetail: CloseDetailResponse | null
  evalReport: EvalReport | null
  isMutating: boolean
  error: string | null
  onRevertAuditLog: (logId: string) => Promise<void>
}

export function DossierTab({
  closeDetail,
  evalReport,
  isMutating,
  error,
  onRevertAuditLog,
}: DossierTabProps) {
  const [copiedSupplierGstin, setCopiedSupplierGstin] = useState<string | null>(
    null,
  )
  const [revertingLogId, setRevertingLogId] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  async function handleCopyEmail(supplierGstin: string, body: string) {
    try {
      await navigator.clipboard.writeText(body)
      setCopiedSupplierGstin(supplierGstin)
      setTimeout(() => {
        setCopiedSupplierGstin((prev) =>
          prev === supplierGstin ? null : prev,
        )
      }, 2000)
    } catch {
      setLocalError('Clipboard write was blocked by the browser.')
    }
  }

  async function handleRevertClick(logId: string) {
    setLocalError(null)
    setRevertingLogId(logId)
    try {
      await onRevertAuditLog(logId)
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Failed to revert audit entry.',
      )
    } finally {
      setRevertingLogId(null)
    }
  }

  const summary = closeDetail?.summary
  const supplierGroups = [...(summary?.supplier_exposure_groups ?? [])].sort(
    (a, b) => b.at_risk_itc_paise - a.at_risk_itc_paise,
  )
  const auditLogs = closeDetail?.audit_logs ?? []
  const displayError = localError ?? error

  return (
    <div className="space-y-6">
      {displayError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-medium">Dossier Action Error</p>
            <p className="text-xs text-rose-700">{displayError}</p>
          </div>
        </div>
      )}

      {/* GSTR-3B Table 4 Summary */}
      <section data-tour="dossier-summary" className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            GSTR-3B Table 4 ITC Dossier
          </h2>
          <p className="text-xs text-slate-500">
            Authoritative ITC buckets computed by the deterministic Python rules
            engine and verified by CA review.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-emerald-700">
              <span>Eligible ITC — Claimable</span>
              <ShieldCheck className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700">
              {summary ? formatINR(summary.eligible_itc_paise) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Table 4(A)(5) All Other ITC
            </p>
          </div>

          <div className="rounded-xl border border-rose-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-rose-700">
              <span>Ineligible Sec 17(5) Blocked ITC</span>
              <ShieldAlert className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-rose-700">
              {summary ? formatINR(summary.ineligible_blocked_itc_paise) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Table 4(B)(1) Reversed / Blocked
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-amber-800">
              <span>At-Risk / Held ITC</span>
              <AlertCircle className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-amber-800">
              {summary ? formatINR(summary.at_risk_unmatched_itc_paise) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Held pending GSTR-2B reconciliation
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>AI Cost vs. CA Baseline</span>
              <Sparkles className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900">
              {summary ? formatINR(summary.llm_cost_paise) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {summary ? formatDurationMs(summary.processing_time_ms) : '—'} ·{' '}
              Baseline:{' '}
              {evalReport
                ? `${formatINR(evalReport.manual_baseline_cost_paise)} (${evalReport.manual_baseline_hours}h)`
                : '₹7,500.00 (8h)'}
            </p>
          </div>
        </div>
      </section>

      {/* Grouped Supplier Chase Emails */}
      <section
        data-tour="dossier-chase"
        className="rounded-xl border border-slate-200 bg-white shadow-xs"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-indigo-600" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Grouped Supplier Chase Emails
              </h3>
              <p className="text-xs text-slate-500">
                Consolidated by vendor GSTIN and sorted by at-risk ITC exposure.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-700">
            {supplierGroups.length} vendor
            {supplierGroups.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="p-5">
          {supplierGroups.length === 0 ? (
            <p className="text-sm text-slate-500">
              No supplier chase drafts required for this close.
            </p>
          ) : (
            <div className="space-y-4">
              {supplierGroups.map((group) => {
                const isCopied = copiedSupplierGstin === group.supplier_gstin
                return (
                  <div
                    key={group.supplier_gstin}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-semibold text-slate-900">
                            {group.supplier_name}
                          </h4>
                          <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600 ring-1 ring-slate-200">
                            {group.supplier_gstin}
                          </span>
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-800">
                            {group.root_cause}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          Invoices:{' '}
                          <span className="font-mono font-medium text-slate-800">
                            {group.invoice_ids.join(', ')}
                          </span>{' '}
                          ({group.invoice_numbers.join(', ')}) · At-Risk ITC:{' '}
                          <span className="font-mono font-semibold text-rose-700">
                            {formatINR(group.at_risk_itc_paise)}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyEmail(
                            group.supplier_gstin,
                            group.draft_email,
                          )
                        }
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span className="text-emerald-700">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-slate-500" />
                            <span>Copy Email</span>
                          </>
                        )}
                      </button>
                    </div>

                    <pre className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white p-3 font-sans text-xs leading-relaxed whitespace-pre-wrap text-slate-700">
                      {group.draft_email}
                    </pre>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* Immutable Audit Log + 1-Click Rollback */}
      <section
        data-tour="dossier-audit"
        className="rounded-xl border border-slate-200 bg-white shadow-xs"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-700" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Immutable Audit Log &amp; 1-Click Rollback
              </h3>
              <p className="text-xs text-slate-500">
                Append-only SQLite audit trail. Entries with a prior snapshot
                can be reverted safely.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-700">
            {auditLogs.length} events
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3 text-right">Rollback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {auditLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No audit log entries recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((entry) => {
                  const canRevert = entry.previous_snapshot_json !== null
                  const isRevertingThis = revertingLogId === entry.log_id
                  return (
                    <tr key={entry.log_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                        {formatTimestampIST(entry.created_at_utc)}
                      </td>
                      <td className="px-4 py-3 font-mono font-medium whitespace-nowrap text-slate-900">
                        {entry.invoice_id}
                      </td>
                      <td className="px-4 py-3 font-mono whitespace-nowrap text-slate-700">
                        {entry.actor}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${
                            entry.action === 'REVERTED'
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : entry.action.startsWith('CA_')
                                ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                                : 'border-slate-200 bg-slate-100 text-slate-700'
                          }`}
                        >
                          {entry.action}
                        </span>
                      </td>
                      <td className="max-w-md px-4 py-3 text-slate-600">
                        {entry.reason}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {canRevert ? (
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => void handleRevertClick(entry.log_id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {isRevertingThis ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3 w-3" />
                            )}
                            Revert
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Initial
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

      {/* Eval Benchmark Panel */}
      <section
        data-tour="dossier-eval"
        className="rounded-xl border border-slate-200 bg-white shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-emerald-600" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                20-Invoice Benchmark &amp; Honesty Gate Report
              </h3>
              <p className="text-xs text-slate-500">
                Automated evaluation from{' '}
                <code>backend/data/evals/latest_report.json</code>.
              </p>
            </div>
          </div>

          {evalReport && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] text-slate-700">
                {evalReport.mock_llm ? 'MOCK_LLM' : 'LIVE_LLM'}
              </span>
              <span>{formatTimestampIST(evalReport.generated_at_utc)}</span>
            </div>
          )}
        </div>

        {!evalReport ? (
          <div className="p-8 text-center">
            <Award className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-800">
              Eval benchmark has not been run yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Run <code>python backend/scripts/run_eval.py</code> to populate
              benchmark
            </p>
          </div>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-xs text-slate-500">Bucket Accuracy</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900">
                {evalReport.bucket_accuracy_pct.toFixed(1)}%
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {evalReport.total_invoices} benchmark invoices
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-xs text-slate-500">
                Fuzzy &amp; Sec 17(5) Recall
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-emerald-700">
                {evalReport.fuzzy_match_recall_pct.toFixed(0)}% /{' '}
                {evalReport.blocked_itc_recall_pct.toFixed(0)}%
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                CA Recall {evalReport.ca_escalation_recall_pct.toFixed(0)}% ·
                Precision {evalReport.ca_escalation_precision_pct.toFixed(0)}%
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-xs text-slate-500">Hard Cap Violations</p>
              <p
                className={`mt-1 font-mono text-xl font-semibold ${
                  evalReport.hard_cap_violations === 0
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {evalReport.hard_cap_violations}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-600">
                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                Supplier Grouping:{' '}
                {evalReport.supplier_grouping_passed ? 'Passed' : 'Failed'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-xs text-slate-500">Runtime &amp; Total Cost</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900">
                {formatINR(evalReport.total_cost_paise)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {evalReport.total_runtime_s.toFixed(2)}s ·{' '}
                {evalReport.total_tokens.toLocaleString('en-IN')} tokens
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

