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
  Workflow,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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
import { formatINR, formatTimestampIST } from '../utils/formatters'
import {
  formatEstimatedCostInr,
  formatLatency,
  isOfflineExecution,
} from '../utils/gstTags'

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
  SAFE: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300',
  CAUTION:
    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300',
  DANGER:
    'border-red-300 bg-red-50 text-red-800 dark:border-red-800/80 dark:bg-red-950/60 dark:text-red-300',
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
  const [claimMode, setClaimMode] = useState<SimClaimMode>('safe_only')
  const [selectedCustomIds, setSelectedCustomIds] = useState<string[]>([])
  const [isSimulating, setIsSimulating] = useState(false)
  const [activeSliceId, setActiveSliceId] = useState<string | null>(null)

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
        err instanceof Error ? err.message : 'Failed to revert audit log.',
      )
    } finally {
      setRevertingLogId(null)
    }
  }

  const summary = closeDetail?.summary
  const isOffline = isOfflineExecution(summary, summary?.execution_mode)
  const latencyMs = summary?.latency_ms ?? summary?.processing_time_ms
  const llmCalls = summary?.llm_calls_count
  const estimatedCostInr = summary?.estimated_cost_inr
  const costLabel = summary
    ? isOffline
      ? formatINR(0)
      : (formatEstimatedCostInr(estimatedCostInr) ??
        formatINR(summary.llm_cost_paise))
    : '—'
  const supplierGroups = [...(summary?.supplier_exposure_groups ?? [])].sort(
    (a, b) => b.at_risk_itc_paise - a.at_risk_itc_paise,
  )
  const auditLogs = closeDetail?.audit_logs ?? []
  const displayError = localError ?? error
  const latestSimLog = [...auditLogs]
    .reverse()
    .find(
      (entry) =>
        entry.action === 'RISK_SIMULATED' &&
        entry.previous_snapshot_json !== null,
    )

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

  // Pre-run the safe-only simulation on mount and whenever the active close
  // changes, so Tab 3 never opens on an empty placeholder.
  const autoSimulatedCloseRef = useRef<string | null>(null)
  useEffect(() => {
    const closeId = closeDetail?.close_id
    if (!closeId || autoSimulatedCloseRef.current === closeId) return
    autoSimulatedCloseRef.current = closeId
    // Re-opening Tab 3 should not append duplicate simulation audit logs.
    if (riskSimulation) return
    let active = true
    const runSafeOnlySimulation = async () => {
      setClaimMode('safe_only')
      setIsSimulating(true)
      try {
        await onRunRiskSimulation({ claim_mode: 'safe_only' })
      } catch (err) {
        if (!active) return
        setLocalError(
          err instanceof Error
            ? err.message
            : 'Unable to pre-run the safe-only tax simulation.',
        )
      } finally {
        if (active) setIsSimulating(false)
      }
    }
    void runSafeOnlySimulation()
    return () => {
      active = false
    }
    // Intentionally keyed only to the close id: the callback identity changes
    // on every parent render and must not re-trigger the simulation.
  }, [closeDetail?.close_id]) // eslint-disable-line react-hooks/exhaustive-deps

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

  const itcSlices = summary
    ? [
        {
          id: 'eligible',
          label: 'Table 4(A)(5) Claimable',
          note: 'All other ITC',
          paise: summary.eligible_itc_paise,
          swatchHex: '#047857',
          valueClass: 'text-[#047857] dark:text-emerald-400',
        },
        {
          id: 'rcm',
          label: 'Table 4(A)(3) RCM Eligible',
          note: 'via Table 3.1(d)',
          paise: summary.rcm_itc_paise ?? 0,
          swatchHex: '#059669',
          valueClass: 'text-[#059669] dark:text-emerald-300',
        },
        {
          id: 'blocked',
          label: 'Table 4(B)(1) Permanent Sec 17(5) Reversal',
          note: 'blocked credit',
          paise: summary.ineligible_blocked_itc_paise,
          swatchHex: '#B91C1C',
          valueClass: 'text-[#B91C1C] dark:text-red-400',
        },
        {
          id: 'rule37',
          label: 'Table 4(B)(2) Temporary Rule 37 (180d) Reversal',
          note: 'unpaid > 180 days',
          paise: summary.rule37_temp_reversal_paise ?? 0,
          swatchHex: '#B45309',
          valueClass: 'text-[#B45309] dark:text-amber-400',
        },
        {
          id: 'at-risk',
          label: 'Held / At-Risk',
          note: 'pending 2B match',
          paise: summary.at_risk_unmatched_itc_paise,
          swatchHex: '#D97706',
          valueClass: 'text-[#B45309] dark:text-amber-400',
        },
      ].filter((s) => s.paise > 0)
    : []
  const totalItcPoolPaise = itcSlices.reduce((sum, s) => sum + s.paise, 0)

  return (
    <div className="space-y-5">
      {displayError && (
        <div className="flex items-start gap-2.5 rounded-[4px] border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400" />
          <div>
            <p className="font-semibold">Dossier Action Error</p>
            <p className="text-xs text-red-800 dark:text-red-200">
              {displayError}
            </p>
          </div>
        </div>
      )}

      {/* GSTR-3B Table 4 Summary: Flat 4-Column Hairline Telemetry Strip */}
      <section data-tour="dossier-summary" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              GSTR-3B Table 4 ITC Dossier
            </h2>
            <p className="text-[13px] text-zinc-600 dark:text-zinc-300">
              Authoritative ITC buckets computed by deterministic Python rules and
              verified by CA sign-off.
            </p>
          </div>
          <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
            Compliance assistant for CA review — not statutory legal advice.
          </span>
        </div>

        <div className="grid grid-cols-1 divide-y divide-zinc-200 rounded-[4px] border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 sm:grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-y-0">
          <div className="px-4 py-3.5">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Eligible ITC · Claimable
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-[#047857] tabular-nums dark:text-emerald-400">
              {summary ? (
                <RollingNumber
                  value={summary.eligible_itc_paise}
                  format={formatINR}
                />
              ) : (
                '—'
              )}
            </p>
            <p className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              Table 4(A)(5) All Other ITC
            </p>
          </div>

          <div className="px-4 py-3.5">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Sec 17(5) Blocked ITC
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-[#B91C1C] tabular-nums dark:text-red-400">
              {summary ? (
                <RollingNumber
                  value={summary.ineligible_blocked_itc_paise}
                  format={formatINR}
                />
              ) : (
                '—'
              )}
            </p>
            <p className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              Table 4(B)(1) Reversed
            </p>
          </div>

          <div className="px-4 py-3.5">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              At-Risk / Held ITC
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-[#B45309] tabular-nums dark:text-amber-400">
              {summary ? (
                <RollingNumber
                  value={summary.at_risk_unmatched_itc_paise}
                  format={formatINR}
                />
              ) : (
                '—'
              )}
            </p>
            <p className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              Held pending GSTR-2B match
            </p>
          </div>

          <div className="px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                AI Run Cost &amp; Latency
              </p>
              {isOffline && (
                <span className="rounded-[2px] border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300">
                  Offline Mock Replay
                </span>
              )}
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold text-zinc-950 tabular-nums dark:text-zinc-50">
              {summary ? costLabel : '—'}
            </p>
            <p className="mt-1 font-mono text-[12px] text-zinc-500 tabular-nums dark:text-zinc-400">
              {summary
                ? `${formatLatency(latencyMs)} · ${
                    isOffline
                      ? 'mock replay'
                      : `${llmCalls ?? '—'} LLM calls`
                  }`
                : '—'}
            </p>
            <p className="mt-0.5 font-mono text-[12px] text-zinc-500 tabular-nums dark:text-zinc-400">
              {summary
                ? `${summary.llm_tokens_used.toLocaleString('en-IN')} tokens · ${
                    isOffline ? 'no live spend' : 'live metered run'
                  }`
                : '—'}
            </p>
          </div>
        </div>

        <p className="font-mono text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          Illustrative assumption: manual CA review ~15 min/bill at
          ₹500–₹1,000/hr; not a clinical benchmark.
        </p>

        {/* Flat GSTR-3B Table 4 Proportion Bar + Stark Inline Legend */}
        {totalItcPoolPaise > 0 && (
          <div className="rounded-[4px] border border-zinc-200 bg-white px-4 py-3.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Table 4 ITC Allocation ({formatINR(totalItcPoolPaise)})
              </span>
              <span className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                Hover or focus any bucket to inspect share
              </span>
            </div>

            <div
              onMouseLeave={() => setActiveSliceId(null)}
              className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-[2px] bg-zinc-100 dark:bg-zinc-900"
            >
              {itcSlices.map((slice) => {
                const pct = (slice.paise / totalItcPoolPaise) * 100
                const dimmed =
                  activeSliceId !== null && activeSliceId !== slice.id
                return (
                  <span
                    key={slice.id}
                    onMouseEnter={() => setActiveSliceId(slice.id)}
                    style={{
                      width: `${pct}%`,
                      backgroundColor: slice.swatchHex,
                      opacity: dimmed ? 0.3 : 1,
                    }}
                    className="h-full transition-opacity duration-150"
                  />
                )
              })}
            </div>

            <div
              onMouseLeave={() => setActiveSliceId(null)}
              className="mt-2.5 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs tabular-nums"
            >
              {itcSlices.map((slice) => {
                const pct = Math.round((slice.paise / totalItcPoolPaise) * 100)
                const dimmed =
                  activeSliceId !== null && activeSliceId !== slice.id
                return (
                  <button
                    key={slice.id}
                    type="button"
                    onMouseEnter={() => setActiveSliceId(slice.id)}
                    onFocus={() => setActiveSliceId(slice.id)}
                    onBlur={() => setActiveSliceId(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setActiveSliceId(null)
                    }}
                    style={{ opacity: dimmed ? 0.45 : 1 }}
                    className="inline-flex items-center gap-2 text-left transition-opacity"
                  >
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: slice.swatchHex }}
                      className="h-2 w-2 rounded-[1px]"
                    />
                    <span className="text-zinc-600 dark:text-zinc-400">
                      {slice.label}
                    </span>
                    {slice.note && (
                      <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                        {slice.note}
                      </span>
                    )}
                    <span className={`font-mono font-semibold ${slice.valueClass}`}>
                      {formatINR(slice.paise)}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-400">
                      ({pct}%)
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </section>

      {/* GSTR-3B Tax Risk Simulator */}
      <section className="rounded-[4px] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <Calculator className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-zinc-50">
                  GSTR-3B Tax Risk Simulator
                </h3>
                <span className="rounded-[2px] border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300">
                  Estimate only — CA verification required
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Compare immediate cash-tax saved vs. DRC-01C / ASMT-10 interest
                and penalty exposure.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Simulation claim mode"
              className="inline-flex rounded-[4px] bg-zinc-100 p-0.5 dark:bg-zinc-900"
            >
              {(['all', 'safe_only', 'custom'] as SimClaimMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={isMutating || isSimulating}
                  onClick={() => setClaimMode(mode)}
                  className={`btn-press rounded-[3px] px-3 py-1 text-xs transition-colors ${
                    claimMode === mode
                      ? 'border border-zinc-200 bg-white font-medium text-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  {mode === 'all'
                    ? 'Claim All'
                    : mode === 'safe_only'
                      ? 'Safe Only'
                      : 'Custom'}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!closeDetail || isMutating || isSimulating}
              onClick={() => void handleSimulateClick()}
              className="btn-press inline-flex items-center gap-1.5 rounded-[4px] bg-[#047857] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSimulating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Run Simulation
            </button>

            {latestSimLog && (
              <button
                type="button"
                disabled={isMutating || isSimulating}
                onClick={() => void handleRevertClick(latestSimLog.log_id)}
                className="btn-press inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Undo / Revert
              </button>
            )}
          </div>
        </div>

        <div className="space-y-4 p-4">
          {claimMode === 'custom' && closeDetail && (
            <div className="rounded-[4px] border border-zinc-200 bg-[#F7F7F5] bg-tech-grid p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="mb-2 text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                Select invoices to include in custom simulation (
                {selectedCustomIds.length} selected):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {closeDetail.invoices.map((rec) => {
                  const invId = rec.input.invoice_id
                  const checked = selectedCustomIds.includes(invId)
                  return (
                    <label
                      key={invId}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-zinc-200 bg-white px-2 py-1 font-mono text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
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
            <p className="rounded-[4px] border border-dashed border-zinc-200 bg-zinc-50 bg-tech-grid px-4 py-5 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
              Select a claim mode above and click <strong>Run Simulation</strong>{' '}
              to compare Tax Saved Now vs. Legal Risk.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-[2px] border px-2 py-0.5 font-mono text-xs font-bold ${VERDICT_CHIP_STYLES[riskSimulation.verdict]}`}
                  >
                    VERDICT: {riskSimulation.verdict}
                  </span>
                  <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                    Mode: {riskSimulation.claim_mode} ·{' '}
                    {riskSimulation.per_invoice_ids.length} invoices
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-zinc-950 tabular-nums dark:text-zinc-50">
                  Net Benefit: {formatINR(riskSimulation.net_benefit_paise)}
                </span>
              </div>

              <div className="space-y-3 rounded-[4px] border border-zinc-200 bg-[#F7F7F5] bg-tech-grid p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#047857] dark:text-emerald-400">
                      Tax Saved Now
                    </span>
                    <span className="font-mono tabular-nums text-[#047857] dark:text-emerald-400">
                      {formatINR(riskSimulation.tax_saved_now_paise)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-[2px] bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className="h-full bg-[#047857] transition-all duration-300"
                      style={{ width: `${savedBarPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#B91C1C] dark:text-red-400">
                      Legal Risk (Reversal + Interest + Notice Exposure)
                    </span>
                    <span className="font-mono tabular-nums text-[#B91C1C] dark:text-red-400">
                      {formatINR(riskSimulation.legal_risk_paise)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-[2px] bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className="h-full bg-[#B91C1C] transition-all duration-300"
                      style={{ width: `${riskBarPct}%` }}
                    />
                  </div>
                </div>

                <div className="grid gap-3 border-t border-zinc-200 pt-2.5 text-xs tabular-nums dark:border-zinc-800 sm:grid-cols-4">
                  <div>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      Safe ITC
                    </span>
                    <p className="font-mono font-semibold text-zinc-950 dark:text-zinc-50">
                      {formatINR(riskSimulation.itc_safe_paise)}
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      Risky / Blocked ITC
                    </span>
                    <p className="font-mono font-semibold text-[#B91C1C] dark:text-red-400">
                      {formatINR(riskSimulation.itc_risky_paise)}
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      Est. Interest
                    </span>
                    <p className="font-mono font-semibold text-[#B45309] dark:text-amber-400">
                      {formatINR(riskSimulation.est_interest_paise)}
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      Notice Trigger
                    </span>
                    <p className="font-mono font-semibold text-zinc-950 dark:text-zinc-50">
                      {riskSimulation.notice_trigger ? 'TRIGGERED' : 'CLEAR'}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-xs text-zinc-600 dark:text-zinc-300">
                {riskSimulation.trigger_reason} —{' '}
                <span className="font-semibold text-[#B45309] dark:text-amber-300">
                  {riskSimulation.disclaimer}
                </span>
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Grouped Supplier Chase Emails (Clean Hairline Rows) */}
      <section
        data-tour="dossier-chase"
        className="rounded-[4px] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-zinc-50">
                Grouped Supplier Chase Emails
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Consolidated by vendor GSTIN and sorted by at-risk ITC exposure.
              </p>
            </div>
          </div>
          <span className="rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-800 tabular-nums dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
            {supplierGroups.length} vendor
            {supplierGroups.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="space-y-4 p-4">
          {/* n8n Automation Webhook Bar */}
          <div className="flex flex-col gap-3 rounded-[4px] border border-zinc-200 bg-[#F7F7F5] bg-tech-grid p-3 dark:border-zinc-800 dark:bg-zinc-900 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 flex-col gap-1.5 sm:flex-row sm:items-center">
              <label
                htmlFor="n8n-webhook-url"
                className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100"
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
                className="w-full rounded-[4px] border border-zinc-200 bg-white px-3 py-1.5 font-mono text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-[#047857] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <a
              href="/n8n-gst-close-workflow.json"
              download="homingo-gst-close-n8n-workflow.json"
              className="btn-press inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[4px] border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <Download className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
              Download n8n Workflow (.json)
            </a>
          </div>

          {supplierGroups.length === 0 ? (
            <p className="rounded-[4px] border border-dashed border-zinc-200 bg-zinc-50 bg-tech-grid px-4 py-5 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
              No supplier chase drafts required for this close.
            </p>
          ) : (
            <div className="divide-y divide-zinc-200 rounded-[4px] border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {supplierGroups.map((group) => {
                const isCopied = copiedSupplierGstin === group.supplier_gstin
                const isN8nCopied = copiedN8nGstin === group.supplier_gstin
                const isSendingN8n = sendingN8nGstin === group.supplier_gstin
                const isSentN8n = sentN8nGstin === group.supplier_gstin
                const hasWebhook = Boolean(n8nWebhookUrl.trim())
                return (
                  <div key={group.supplier_gstin} className="p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                            {group.supplier_name}
                          </h4>
                          <span className="rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                            {group.supplier_gstin}
                          </span>
                          <span className="rounded-[2px] border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300">
                            {group.root_cause}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                          Invoices:{' '}
                          <span className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                            {group.invoice_ids.join(', ')}
                          </span>{' '}
                          ({group.invoice_numbers.join(', ')}) · At-Risk ITC:{' '}
                          <span className="font-mono font-bold text-[#B91C1C] dark:text-red-400">
                            {formatINR(group.at_risk_itc_paise)}
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={!hasWebhook || isSendingN8n}
                          title={
                            hasWebhook
                              ? 'Dispatch supplier chase payload to n8n webhook'
                              : 'Enter an n8n Webhook URL above to enable live dispatch'
                          }
                          onClick={() => void handleTriggerN8nWebhook(group)}
                          className="btn-press inline-flex items-center gap-1.5 rounded-[4px] bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-55 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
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
                          className="btn-press inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                        >
                          {isN8nCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
                              <span className="text-[#047857] dark:text-emerald-300">
                                n8n JSON Copied
                              </span>
                            </>
                          ) : (
                            <>
                              <Workflow className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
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
                          className="btn-press inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
                              <span className="text-[#047857] dark:text-emerald-300">
                                Copied
                              </span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                              <span>Copy Email</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <pre className="mt-3 overflow-x-auto rounded-[3px] border border-zinc-200 bg-[#F7F7F5] p-3.5 font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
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
        className="rounded-[4px] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <History className="h-4 w-4 text-zinc-950 dark:text-zinc-100" />
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-zinc-50">
                Immutable Audit Log &amp; 1-Click Rollback
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Append-only SQLite audit trail. Entries with a prior snapshot
                can be reverted safely.
              </p>
            </div>
          </div>
          <span className="rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-800 tabular-nums dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
            {auditLogs.length} events
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-left text-[13px] dark:divide-zinc-800">
            <thead className="bg-[#F7F7F5] font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Invoice</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Reason</th>
                <th className="px-4 py-2.5 text-right">Rollback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-900 dark:bg-zinc-950">
              {auditLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="bg-zinc-50/70 bg-tech-grid px-4 py-8 text-center text-xs text-zinc-500 dark:bg-zinc-900/40 dark:text-zinc-400"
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
                      className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
                    >
                      <td className="px-4 py-2.5 font-mono whitespace-nowrap text-zinc-500 tabular-nums dark:text-zinc-400">
                        {formatTimestampIST(entry.created_at_utc)}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold whitespace-nowrap text-zinc-950 tabular-nums dark:text-zinc-100">
                        {entry.invoice_id}
                      </td>
                      <td className="px-4 py-2.5 font-mono whitespace-nowrap text-zinc-800 dark:text-zinc-200">
                        {entry.actor}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                            entry.action === 'REVERTED'
                              ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300'
                              : entry.action.startsWith('CA_')
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'border-zinc-200 bg-[#F7F7F5] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                          }`}
                        >
                          {entry.action}
                        </span>
                      </td>
                      <td className="max-w-md px-4 py-2.5 text-zinc-600 dark:text-zinc-300">
                        {entry.reason}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        {canRevert ? (
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => void handleRevertClick(entry.log_id)}
                            className="btn-press inline-flex items-center gap-1 rounded-[4px] border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-900 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                          >
                            {isRevertingThis ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3 w-3" />
                            )}
                            Revert
                          </button>
                        ) : (
                          <span className="font-mono text-[11px] text-zinc-400">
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
        className="rounded-[4px] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-zinc-50">
                20-Invoice Benchmark &amp; Honesty Gate Report
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Automated evaluation from{' '}
                <code>backend/data/evals/latest_report.json</code>.
              </p>
            </div>
          </div>

          {evalReport && (
            <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
              <span className="rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-0.5 font-semibold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                {evalReport.mock_llm ? 'MOCK_LLM' : 'LIVE_LLM'}
              </span>
              <span>{formatTimestampIST(evalReport.generated_at_utc)}</span>
            </div>
          )}
        </div>

        {!evalReport ? (
          <div className="bg-zinc-50/70 bg-tech-grid p-8 text-center dark:bg-zinc-900/40">
            <Award className="mx-auto h-7 w-7 text-zinc-400" />
            <p className="mt-2 text-xs font-semibold text-zinc-950 dark:text-zinc-50">
              Eval benchmark has not been run yet
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Run <code>python backend/scripts/run_eval.py</code> to populate
              benchmark
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 divide-y divide-zinc-200 dark:divide-zinc-800 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            <div className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Bucket Accuracy
              </p>
              <p className="mt-1.5 font-mono text-xl font-bold text-zinc-950 tabular-nums dark:text-zinc-50">
                {evalReport.bucket_accuracy_pct.toFixed(1)}%
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                {evalReport.total_invoices} benchmark invoices
              </p>
            </div>

            <div className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Fuzzy &amp; Sec 17(5)
              </p>
              <p className="mt-1.5 font-mono text-xl font-bold text-[#047857] tabular-nums dark:text-emerald-400">
                {evalReport.fuzzy_match_recall_pct.toFixed(0)}% /{' '}
                {evalReport.blocked_itc_recall_pct.toFixed(0)}%
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                CA Recall {evalReport.ca_escalation_recall_pct.toFixed(0)}% ·
                Precision {evalReport.ca_escalation_precision_pct.toFixed(0)}%
              </p>
            </div>

            <div className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Hard Cap Violations
              </p>
              <p
                className={`mt-1.5 font-mono text-xl font-bold tabular-nums ${
                  evalReport.hard_cap_violations === 0
                    ? 'text-[#047857] dark:text-emerald-400'
                    : 'text-[#B91C1C] dark:text-red-400'
                }`}
              >
                {evalReport.hard_cap_violations} / {evalReport.total_invoices}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                <CheckCircle2 className="h-3 w-3 text-[#047857] dark:text-emerald-400" />
                Grouping: {evalReport.supplier_grouping_passed ? 'Passed' : 'Failed'}
              </p>
            </div>

            <div className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Runtime &amp; Token Telemetry
              </p>
              <p className="mt-1.5 font-mono text-xl font-bold text-zinc-950 tabular-nums dark:text-zinc-50">
                {evalReport.total_runtime_s.toFixed(2)}s
              </p>
              <p className="mt-0.5 font-mono text-[12px] text-zinc-500 tabular-nums dark:text-zinc-400">
                {evalReport.total_tokens.toLocaleString('en-IN')} tok ·{' '}
                {evalReport.mock_llm
                  ? 'Offline Mock'
                  : formatINR(evalReport.total_cost_paise)}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
