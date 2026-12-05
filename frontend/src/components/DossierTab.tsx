import {
  AlertCircle,
  Award,
  BarChart3,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  Download,
  History,
  Loader2,
  Mail,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react'
import { useState } from 'react'
import { ITCBreakdown } from './ITCBreakdown'
import { RollingNumber } from './RollingNumber'
import type {
  CloseDetailResponse,
  EvalReport,
  RiskSimulation,
  RiskSimulationRequest,
  SimClaimMode,
  SimVerdict,
  SupplierExposureGroup,
} from '../types/api'
import {
  formatDurationMs,
  formatINR,
  formatTimestampIST,
} from '../utils/formatters'

interface DossierTabProps {
  closeDetail: CloseDetailResponse | null
  evalReport: EvalReport | null
  riskSimulation: RiskSimulation | null
  isMutating: boolean
  error: string | null
  onRevertAuditLog: (logId: string) => Promise<void>
  onRunRiskSimulation: (payload: RiskSimulationRequest) => Promise<void>
}

const VERDICT_CHIP_STYLES: Record<SimVerdict, string> = {
  SAFE: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-300',
  CAUTION:
    'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300',
  DANGER:
    'border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239] dark:border-rose-800/80 dark:bg-rose-950/70 dark:text-rose-300',
}

export function DossierTab({
  closeDetail,
  evalReport,
  riskSimulation,
  isMutating,
  error,
  onRevertAuditLog,
  onRunRiskSimulation,
}: DossierTabProps) {
  const [copiedSupplierGstin, setCopiedSupplierGstin] = useState<string | null>(
    null,
  )
  const [copiedN8nGstin, setCopiedN8nGstin] = useState<string | null>(null)
  const [n8nWebhookUrl, setN8nWebhookUrl] = useState<string>(() => {
    try {
      return window.localStorage.getItem('homingo_n8n_webhook_url') ?? ''
    } catch {
      return ''
    }
  })
  const [sendingN8nGstin, setSendingN8nGstin] = useState<string | null>(null)
  const [sentN8nGstin, setSentN8nGstin] = useState<string | null>(null)
  const [revertingLogId, setRevertingLogId] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [claimMode, setClaimMode] = useState<SimClaimMode>('all')
  const [selectedCustomIds, setSelectedCustomIds] = useState<string[]>([])
  const [isSimulating, setIsSimulating] = useState(false)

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

  function buildN8nPayload(group: SupplierExposureGroup) {
    return {
      event: 'gst_supplier_chase',
      close_id: closeDetail?.close_id ?? null,
      client_gstin: closeDetail?.policy.client_gstin ?? null,
      filing_period: closeDetail?.policy.filing_period ?? null,
      supplier_name: group.supplier_name,
      supplier_gstin: group.supplier_gstin,
      invoice_ids: group.invoice_ids,
      invoice_numbers: group.invoice_numbers,
      at_risk_itc_paise: group.at_risk_itc_paise,
      root_cause: group.root_cause,
      draft_email: group.draft_email,
    }
  }

  async function handleCopyN8nPayload(group: SupplierExposureGroup) {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(buildN8nPayload(group), null, 2),
      )
      setCopiedN8nGstin(group.supplier_gstin)
      setTimeout(() => {
        setCopiedN8nGstin((prev) =>
          prev === group.supplier_gstin ? null : prev,
        )
      }, 2000)
    } catch {
      setLocalError('Clipboard write was blocked by the browser.')
    }
  }

  function handleWebhookUrlChange(nextUrl: string) {
    setN8nWebhookUrl(nextUrl)
    try {
      window.localStorage.setItem('homingo_n8n_webhook_url', nextUrl)
    } catch {
      // Ignore storage failures
    }
  }

  async function handleTriggerN8nWebhook(group: SupplierExposureGroup) {
    const trimmed = n8nWebhookUrl.trim()
    if (!trimmed) {
      setLocalError('Enter your n8n Webhook URL above before sending.')
      return
    }
    setLocalError(null)
    setSendingN8nGstin(group.supplier_gstin)
    try {
      const response = await fetch(trimmed, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildN8nPayload(group)),
      })
      if (!response.ok) {
        throw new Error(`n8n webhook returned HTTP ${response.status}`)
      }
      setSentN8nGstin(group.supplier_gstin)
      setTimeout(() => {
        setSentN8nGstin((prev) =>
          prev === group.supplier_gstin ? null : prev,
        )
      }, 2500)
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? `n8n webhook dispatch failed: ${err.message}`
          : 'Failed to dispatch to n8n webhook.',
      )
    } finally {
      setSendingN8nGstin(null)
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
  const latestSimLog = [...auditLogs]
    .reverse()
    .find((entry) => entry.action === 'RISK_SIMULATED' && entry.previous_snapshot_json !== null)

  function toggleCustomInvoice(invoiceId: string) {
    setSelectedCustomIds((prev) =>
      prev.includes(invoiceId)
        ? prev.filter((id) => id !== invoiceId)
        : [...prev, invoiceId],
    )
  }

  async function handleSimulateClick() {
    if (!closeDetail) return
    setLocalError(null)
    setIsSimulating(true)
    try {
      await onRunRiskSimulation({
        claim_mode: claimMode,
        invoice_ids: claimMode === 'custom' ? selectedCustomIds : null,
      })
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Failed to run risk simulation.',
      )
    } finally {
      setIsSimulating(false)
    }
  }

  const maxBarPaise = riskSimulation
    ? Math.max(
        1,
        riskSimulation.tax_saved_now_paise,
        riskSimulation.legal_risk_paise,
      )
    : 1
  const savedBarPct = riskSimulation
    ? Math.round((riskSimulation.tax_saved_now_paise / maxBarPaise) * 100)
    : 0
  const riskBarPct = riskSimulation
    ? Math.round((riskSimulation.legal_risk_paise / maxBarPaise) * 100)
    : 0

  return (
    <div className="space-y-6">
      {displayError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239] dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE123C] dark:text-rose-400" />
          <div>
            <p className="font-semibold">Dossier Action Error</p>
            <p className="text-xs text-[#9F1239] dark:text-rose-200">
              {displayError}
            </p>
          </div>
        </div>
      )}

      {/* GSTR-3B Table 4 Summary */}
      <section data-tour="dossier-summary" className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-[#111827] dark:text-white">
            GSTR-3B Table 4 ITC Dossier
          </h2>
          <p className="text-xs text-[#4B5563] dark:text-slate-300">
            Authoritative ITC buckets computed by the deterministic Python rules
            engine and verified by CA review.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-[#A7F3D0] bg-white p-4 dark:border-emerald-800/80 dark:bg-[#101822]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#065F46] dark:text-emerald-300">
              <span>Eligible ITC — Claimable</span>
              <ShieldCheck className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-[#047857] tabular-nums dark:text-emerald-400">
              {summary ? (
                <RollingNumber
                  value={summary.eligible_itc_paise}
                  format={formatINR}
                />
              ) : (
                '—'
              )}
            </p>
            <p className="mt-1 text-xs text-[#4B5563] dark:text-slate-300">
              Table 4(A)(5) All Other ITC
            </p>
          </div>

          <div className="rounded-xl border border-[#FECDD3] bg-white p-4 dark:border-rose-800/80 dark:bg-[#101822]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#9F1239] dark:text-rose-300">
              <span>Ineligible Sec 17(5) Blocked ITC</span>
              <ShieldAlert className="h-4 w-4 text-[#BE123C] dark:text-rose-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-[#BE123C] tabular-nums dark:text-rose-400">
              {summary ? (
                <RollingNumber
                  value={summary.ineligible_blocked_itc_paise}
                  format={formatINR}
                />
              ) : (
                '—'
              )}
            </p>
            <p className="mt-1 text-xs text-[#4B5563] dark:text-slate-300">
              Table 4(B)(1) Reversed / Blocked
            </p>
          </div>

          <div className="rounded-xl border border-[#FDE68A] bg-white p-4 dark:border-amber-800/80 dark:bg-[#101822]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#92400E] dark:text-amber-300">
              <span>At-Risk / Held ITC</span>
              <AlertCircle className="h-4 w-4 text-[#B45309] dark:text-amber-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-[#B45309] tabular-nums dark:text-amber-400">
              {summary ? (
                <RollingNumber
                  value={summary.at_risk_unmatched_itc_paise}
                  format={formatINR}
                />
              ) : (
                '—'
              )}
            </p>
            <p className="mt-1 text-xs text-[#4B5563] dark:text-slate-300">
              Held pending GSTR-2B reconciliation
            </p>
          </div>

          <div className="rounded-xl border border-[#DDD9CE] bg-white p-4 dark:border-slate-800 dark:bg-[#101822]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#4B5563] dark:text-slate-300">
              <span>AI Cost vs. CA Baseline</span>
              <Sparkles className="h-4 w-4 text-[#1D4ED8] dark:text-sky-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-[#111827] tabular-nums dark:text-white">
              {summary ? formatINR(summary.llm_cost_paise) : '—'}
            </p>
            <p className="mt-1 text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
              {summary ? formatDurationMs(summary.processing_time_ms) : '—'} ·{' '}
              Baseline:{' '}
              {evalReport
                ? `${formatINR(evalReport.manual_baseline_cost_paise)} (${evalReport.manual_baseline_hours}h)`
                : '₹7,500.00 (8h)'}
            </p>
          </div>
        </div>

        {summary && (
          <ITCBreakdown
            slices={[
              {
                id: 'eligible',
                label: 'Table 4(A)(5) Claimable',
                paise: summary.eligible_itc_paise,
                colorClass: 'text-[#047857] dark:text-emerald-400',
                swatchHex: '#047857',
                description: 'Verified business ITC cleared for GSTR-3B claim',
              },
              {
                id: 'blocked',
                label: 'Table 4(B)(1) Sec 17(5)',
                paise: summary.ineligible_blocked_itc_paise,
                colorClass: 'text-[#BE123C] dark:text-rose-400',
                swatchHex: '#BE123C',
                description: 'Statutory Section 17(5) reversal protection',
              },
              {
                id: 'at-risk',
                label: 'Held Pending 2B Match',
                paise: summary.at_risk_unmatched_itc_paise,
                colorClass: 'text-[#B45309] dark:text-amber-400',
                swatchHex: '#B45309',
                description: 'Unmatched or supplier-delayed ITC paused safely',
              },
            ]}
          />
        )}
      </section>

      {/* Tax Risk Simulator */}
      <section className="rounded-xl border border-[#DDD9CE] bg-white dark:border-slate-800 dark:bg-[#101822]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD9CE] px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Calculator className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  GSTR-3B Tax Risk Simulator
                </h3>
                <span className="rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E] dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300">
                  Estimate only — CA verification required
                </span>
              </div>
              <p className="text-xs text-[#4B5563] dark:text-slate-300">
                Compare immediate cash-tax saved vs. DRC-01C / ASMT-10 legal &amp;
                interest exposure using backend integer-paise math.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'safe_only', 'custom'] as SimClaimMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                disabled={isMutating || isSimulating}
                onClick={() => setClaimMode(mode)}
                className={`btn-press rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  claimMode === mode
                    ? 'border-[#047857] bg-[#047857] text-white'
                    : 'border-[#D6D1C4] bg-white text-[#111827] hover:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]'
                }`}
              >
                {mode === 'all'
                  ? 'Claim All'
                  : mode === 'safe_only'
                    ? 'Safe Only'
                    : 'Custom'}
              </button>
            ))}

            <button
              type="button"
              disabled={!closeDetail || isMutating || isSimulating}
              onClick={() => void handleSimulateClick()}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSimulating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Run Simulation
            </button>

            {latestSimLog && (
              <button
                type="button"
                disabled={isMutating || isSimulating}
                onClick={() => void handleRevertClick(latestSimLog.log_id)}
                className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#D6D1C4] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#EFECE4] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Undo / Revert
              </button>
            )}
          </div>
        </div>

        <div className="space-y-4 p-5">
          {claimMode === 'custom' && closeDetail && (
            <div className="rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-3.5 dark:border-slate-800 dark:bg-[#0B1219]">
              <p className="mb-2 text-xs font-semibold text-[#111827] dark:text-white">
                Select invoices to include in custom simulation (
                {selectedCustomIds.length} selected):
              </p>
              <div className="flex flex-wrap gap-2">
                {closeDetail.invoices.map((rec) => {
                  const invId = rec.input.invoice_id
                  const checked = selectedCustomIds.includes(invId)
                  return (
                    <label
                      key={invId}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#D6D1C4] bg-white px-2.5 py-1 text-xs font-mono text-[#111827] dark:border-slate-700 dark:bg-[#101822] dark:text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCustomInvoice(invId)}
                      />
                      <span>{invId}</span>
                    </label>
                  )
                })}
              </div>
            </div>
          )}

          {!riskSimulation ? (
            <p className="text-sm text-[#4B5563] dark:text-slate-300">
              Select a claim mode above and click <strong>Run Simulation</strong>{' '}
              to compare Tax Saved Now vs. Legal Risk.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-0.5 font-mono text-xs font-bold ${VERDICT_CHIP_STYLES[riskSimulation.verdict]}`}
                  >
                    VERDICT: {riskSimulation.verdict}
                  </span>
                  <span className="font-mono text-xs text-[#4B5563] dark:text-slate-300">
                    Mode: {riskSimulation.claim_mode} ·{' '}
                    {riskSimulation.per_invoice_ids.length} invoices
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[#111827] tabular-nums dark:text-white">
                  Net Benefit: {formatINR(riskSimulation.net_benefit_paise)}
                </span>
              </div>

              {/* Tax Saved Now vs Legal Risk Comparison Bar */}
              <div className="space-y-2.5 rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-4 dark:border-slate-800 dark:bg-[#0B1219]">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#065F46] dark:text-emerald-300">
                      Tax Saved Now
                    </span>
                    <span className="font-mono tabular-nums text-[#047857] dark:text-emerald-400">
                      {formatINR(riskSimulation.tax_saved_now_paise)}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-[#EFECE4] dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#047857] transition-all duration-300"
                      style={{ width: `${savedBarPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#9F1239] dark:text-rose-300">
                      Legal Risk (Reversal + Interest + Notice Exposure)
                    </span>
                    <span className="font-mono tabular-nums text-[#BE123C] dark:text-rose-400">
                      {formatINR(riskSimulation.legal_risk_paise)}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-[#EFECE4] dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#BE123C] transition-all duration-300"
                      style={{ width: `${riskBarPct}%` }}
                    />
                  </div>
                </div>

                <div className="grid gap-2 pt-2 text-xs sm:grid-cols-4">
                  <div>
                    <span className="text-[#4B5563] dark:text-slate-400">
                      Safe ITC
                    </span>
                    <p className="font-mono font-semibold text-[#111827] tabular-nums dark:text-white">
                      {formatINR(riskSimulation.itc_safe_paise)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#4B5563] dark:text-slate-400">
                      Risky / Blocked ITC
                    </span>
                    <p className="font-mono font-semibold text-[#9F1239] tabular-nums dark:text-rose-300">
                      {formatINR(riskSimulation.itc_risky_paise)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#4B5563] dark:text-slate-400">
                      Est. Interest
                    </span>
                    <p className="font-mono font-semibold text-[#92400E] tabular-nums dark:text-amber-300">
                      {formatINR(riskSimulation.est_interest_paise)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#4B5563] dark:text-slate-400">
                      Notice Trigger
                    </span>
                    <p className="font-mono font-semibold text-[#111827] dark:text-white">
                      {riskSimulation.notice_trigger ? 'TRIGGERED' : 'CLEAR'}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#4B5563] dark:text-slate-300">
                {riskSimulation.trigger_reason} —{' '}
                <span className="font-semibold text-[#92400E] dark:text-amber-300">
                  {riskSimulation.disclaimer}
                </span>
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Grouped Supplier Chase Emails */}
      <section
        data-tour="dossier-chase"
        className="rounded-xl border border-[#DDD9CE] bg-white dark:border-slate-800 dark:bg-[#101822]"
      >
        <div className="flex items-center justify-between border-b border-[#DDD9CE] px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                Grouped Supplier Chase Emails
              </h3>
              <p className="text-xs text-[#4B5563] dark:text-slate-300">
                Consolidated by vendor GSTIN and sorted by at-risk ITC exposure.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#EFECE4] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#111827] tabular-nums dark:bg-slate-800 dark:text-slate-200">
            {supplierGroups.length} vendor
            {supplierGroups.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="p-5">
          {/* n8n Cloud Pro Automation Bar */}
          <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-3.5 dark:border-slate-800 dark:bg-[#0B1219] md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 flex-col gap-1.5 sm:flex-row sm:items-center">
              <label
                htmlFor="n8n-webhook-url"
                className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#111827] dark:text-white"
              >
                <Workflow className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
                n8n Webhook URL
              </label>
              <input
                id="n8n-webhook-url"
                type="url"
                value={n8nWebhookUrl}
                onChange={(e) => handleWebhookUrlChange(e.target.value)}
                placeholder="https://your-workspace.app.n8n.cloud/webhook/gst-supplier-chase"
                className="w-full rounded-lg border border-[#D6D1C4] bg-white px-3 py-1.5 font-mono text-xs text-[#111827] placeholder:text-[#6B7280] focus:border-[#047857] focus:outline-none dark:border-slate-700 dark:bg-[#101822] dark:text-slate-100 dark:placeholder:text-slate-400"
              />
            </div>

            <a
              href="/n8n-gst-close-workflow.json"
              download="homingo-gst-close-n8n-workflow.json"
              className="btn-press inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#D6D1C4] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]"
            >
              <Download className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
              Download n8n Workflow (.json)
            </a>
          </div>

          {supplierGroups.length === 0 ? (
            <p className="text-sm text-[#4B5563] dark:text-slate-300">
              No supplier chase drafts required for this close.
            </p>
          ) : (
            <div className="space-y-4">
              {supplierGroups.map((group) => {
                const isCopied = copiedSupplierGstin === group.supplier_gstin
                const isN8nCopied = copiedN8nGstin === group.supplier_gstin
                const isSendingN8n = sendingN8nGstin === group.supplier_gstin
                const isSentN8n = sentN8nGstin === group.supplier_gstin
                return (
                  <div
                    key={group.supplier_gstin}
                    className="rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-4 dark:border-slate-800 dark:bg-[#0B1219]"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-[#111827] dark:text-white">
                            {group.supplier_name}
                          </h4>
                          <span className="rounded border border-[#DDD9CE] bg-white px-2 py-0.5 font-mono text-[11px] text-[#111827] dark:border-slate-700 dark:bg-[#101822] dark:text-slate-200">
                            {group.supplier_gstin}
                          </span>
                          <span className="rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#92400E] dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300">
                            {group.root_cause}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
                          Invoices:{' '}
                          <span className="font-mono font-semibold text-[#111827] dark:text-white">
                            {group.invoice_ids.join(', ')}
                          </span>{' '}
                          ({group.invoice_numbers.join(', ')}) · At-Risk ITC:{' '}
                          <span className="font-mono font-bold text-[#9F1239] dark:text-rose-300">
                            {formatINR(group.at_risk_itc_paise)}
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={!n8nWebhookUrl.trim() || isSendingN8n}
                          onClick={() => void handleTriggerN8nWebhook(group)}
                          className="btn-press inline-flex items-center gap-1.5 rounded-lg bg-[#047857] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#059669]"
                        >
                          {isSendingN8n ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isSentN8n ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          <span>{isSentN8n ? 'Sent to n8n' : 'Send to n8n'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopyN8nPayload(group)}
                          className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#D6D1C4] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]"
                        >
                          {isN8nCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
                              <span className="text-[#065F46] dark:text-emerald-300">
                                n8n JSON Copied
                              </span>
                            </>
                          ) : (
                            <>
                              <Workflow className="h-3.5 w-3.5 text-[#4B5563] dark:text-slate-300" />
                              <span>Copy n8n JSON</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyEmail(
                              group.supplier_gstin,
                              group.draft_email,
                            )
                          }
                          className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#D6D1C4] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
                              <span className="text-[#065F46] dark:text-emerald-300">
                                Copied
                              </span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-[#4B5563] dark:text-slate-300" />
                              <span>Copy Email</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <pre className="mt-3 overflow-x-auto rounded-lg border border-[#DDD9CE] bg-white p-3.5 font-sans text-xs leading-relaxed whitespace-pre-wrap text-[#111827] dark:border-slate-800 dark:bg-[#101822] dark:text-slate-200">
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
        className="rounded-xl border border-[#DDD9CE] bg-white dark:border-slate-800 dark:bg-[#101822]"
      >
        <div className="flex items-center justify-between border-b border-[#DDD9CE] px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <History className="h-4 w-4 text-[#111827] dark:text-white" />
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                Immutable Audit Log &amp; 1-Click Rollback
              </h3>
              <p className="text-xs text-[#4B5563] dark:text-slate-300">
                Append-only SQLite audit trail. Entries with a prior snapshot
                can be reverted safely.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#EFECE4] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#111827] tabular-nums dark:bg-slate-800 dark:text-slate-200">
            {auditLogs.length} events
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#DDD9CE] text-left text-xs dark:divide-slate-800">
            <thead className="bg-[#EFECE4] text-[11px] font-semibold text-[#111827] dark:bg-[#141F2D] dark:text-slate-200">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3 text-right">Rollback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4] bg-white dark:divide-slate-800/80 dark:bg-[#101822]">
              {auditLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-[#4B5563] dark:text-slate-300"
                  >
                    No audit log entries recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((entry) => {
                  const canRevert = entry.previous_snapshot_json !== null
                  const isRevertingThis = revertingLogId === entry.log_id
                  return (
                    <tr
                      key={entry.log_id}
                      className="transition-colors duration-150 hover:bg-[#F7F5F0] dark:hover:bg-[#162130]"
                    >
                      <td className="px-4 py-3 whitespace-nowrap text-[#4B5563] tabular-nums dark:text-slate-300">
                        {formatTimestampIST(entry.created_at_utc)}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap text-[#111827] tabular-nums dark:text-white">
                        {entry.invoice_id}
                      </td>
                      <td className="px-4 py-3 font-mono whitespace-nowrap text-[#111827] dark:text-slate-200">
                        {entry.actor}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                            entry.action === 'REVERTED'
                              ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300'
                              : entry.action.startsWith('CA_')
                                ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF] dark:border-sky-800/80 dark:bg-sky-950/70 dark:text-sky-300'
                                : 'border-[#D6D1C4] bg-[#EFECE4] text-[#374151] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {entry.action}
                        </span>
                      </td>
                      <td className="max-w-md px-4 py-3 text-[#4B5563] dark:text-slate-300">
                        {entry.reason}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {canRevert ? (
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => void handleRevertClick(entry.log_id)}
                            className="btn-press inline-flex items-center gap-1 rounded-md border border-[#D6D1C4] bg-white px-2.5 py-1 text-xs font-semibold text-[#111827] hover:bg-[#EFECE4] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]"
                          >
                            {isRevertingThis ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3 w-3" />
                            )}
                            Revert
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-[#4B5563] dark:text-slate-400">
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
        className="rounded-xl border border-[#DDD9CE] bg-white dark:border-slate-800 dark:bg-[#101822]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD9CE] px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                20-Invoice Benchmark &amp; Honesty Gate Report
              </h3>
              <p className="text-xs text-[#4B5563] dark:text-slate-300">
                Automated evaluation from{' '}
                <code>backend/data/evals/latest_report.json</code>.
              </p>
            </div>
          </div>

          {evalReport && (
            <div className="flex items-center gap-2 text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
              <span className="rounded-full border border-[#DDD9CE] bg-[#EFECE4] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#111827] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {evalReport.mock_llm ? 'MOCK_LLM' : 'LIVE_LLM'}
              </span>
              <span>{formatTimestampIST(evalReport.generated_at_utc)}</span>
            </div>
          )}
        </div>

        {!evalReport ? (
          <div className="p-8 text-center">
            <Award className="mx-auto h-7 w-7 text-[#4B5563] dark:text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-[#111827] dark:text-white">
              Eval benchmark has not been run yet
            </p>
            <p className="mt-1 text-xs text-[#4B5563] dark:text-slate-300">
              Run <code>python backend/scripts/run_eval.py</code> to populate
              benchmark
            </p>
          </div>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-3.5 dark:border-slate-800 dark:bg-[#0B1219]">
              <p className="text-xs font-medium text-[#4B5563] dark:text-slate-300">
                Bucket Accuracy
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[#111827] tabular-nums dark:text-white">
                {evalReport.bucket_accuracy_pct.toFixed(1)}%
              </p>
              <p className="mt-0.5 text-[11px] text-[#4B5563] tabular-nums dark:text-slate-300">
                {evalReport.total_invoices} benchmark invoices
              </p>
            </div>

            <div className="rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-3.5 dark:border-slate-800 dark:bg-[#0B1219]">
              <p className="text-xs font-medium text-[#4B5563] dark:text-slate-300">
                Fuzzy &amp; Sec 17(5) Recall
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[#047857] tabular-nums dark:text-emerald-400">
                {evalReport.fuzzy_match_recall_pct.toFixed(0)}% /{' '}
                {evalReport.blocked_itc_recall_pct.toFixed(0)}%
              </p>
              <p className="mt-0.5 text-[11px] text-[#4B5563] tabular-nums dark:text-slate-300">
                CA Recall {evalReport.ca_escalation_recall_pct.toFixed(0)}% ·
                Precision {evalReport.ca_escalation_precision_pct.toFixed(0)}%
              </p>
            </div>

            <div className="rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-3.5 dark:border-slate-800 dark:bg-[#0B1219]">
              <p className="text-xs font-medium text-[#4B5563] dark:text-slate-300">
                Hard Cap Violations
              </p>
              <p
                className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                  evalReport.hard_cap_violations === 0
                    ? 'text-[#047857] dark:text-emerald-400'
                    : 'text-[#BE123C] dark:text-rose-400'
                }`}
              >
                {evalReport.hard_cap_violations}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#4B5563] dark:text-slate-300">
                <CheckCircle2 className="h-3 w-3 text-[#047857] dark:text-emerald-400" />
                Supplier Grouping:{' '}
                {evalReport.supplier_grouping_passed ? 'Passed' : 'Failed'}
              </p>
            </div>

            <div className="rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-3.5 dark:border-slate-800 dark:bg-[#0B1219]">
              <p className="text-xs font-medium text-[#4B5563] dark:text-slate-300">
                Runtime &amp; Total Cost
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[#111827] tabular-nums dark:text-white">
                {formatINR(evalReport.total_cost_paise)}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#4B5563] tabular-nums dark:text-slate-300">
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
