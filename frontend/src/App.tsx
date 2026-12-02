import {
  AlertCircle,
  ArrowLeft,
  ClipboardCheck,
  Compass,
  Database,
  FileCheck2,
  FileText,
  History,
  Layers,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  ApiError,
  checkHealth,
  getCloseDetail,
  getLatestEval,
  listCloses,
  revertAuditLog,
  runCustomClose,
  runSampleClose,
  submitCAReview,
} from './api/client'
import { CAReviewTab } from './components/CAReviewTab'
import { DossierTab } from './components/DossierTab'
import { GuidedTour, type TourStep } from './components/GuidedTour'
import { IntakeTab } from './components/IntakeTab'
import { LandingPage } from './components/LandingPage'
import {
  DEFAULT_POLICY,
  MOCK_CLOSE_DETAIL,
  MOCK_CLOSE_LIST,
} from './mocks/mockData'
import type {
  AuditLogEntry,
  CAReviewRequest,
  CloseDetailResponse,
  CloseListItem,
  EvalReport,
  FinalInvoiceStatus,
  GSTR2BEntryInput,
  HealthResponse,
  IMSAction,
  PurchaseInvoiceInput,
} from './types/api'
import {
  CLOSE_STATUS_STYLES,
  formatINR,
  formatTimestampIST,
} from './utils/formatters'

type ActiveTab = 'intake' | 'ca_queue' | 'dossier'
type ViewMode = 'landing' | 'desk'

const TOUR_STORAGE_KEY = 'homingo_gst_tour_seen_v1'

const TOUR_STEPS: TourStep[] = [
  {
    id: 'sidebar-client-status',
    tab: 'intake',
    selector: '[data-tour="sidebar-client-status"]',
    badge: 'Sidebar · Client & Backend',
    title: 'Client Desk & Live Backend Switch',
    description:
      'Monitors BharatCraft Components Pvt Ltd (27AABCB1234F1Z5) for period 2026-11 and lets you toggle between Live FastAPI (:8000) and Offline Mock Preview.',
    highlights: [
      'Shows live FastAPI health and whether MOCK_LLM or LIVE_LLM is active',
      'All monetary amounts come from backend integer-paise math',
    ],
  },
  {
    id: 'sidebar-guardrails',
    tab: 'intake',
    selector: '[data-tour="sidebar-guardrails"]',
    badge: 'Sidebar · Policy Caps',
    title: 'Deterministic Policy Guardrails',
    description:
      'Pure Python enforces hard financial caps before AI agents ever run—never allowing an LLM to override statutory or policy limits.',
    highlights: [
      'Single Bill Cap: ₹50,000.00 (flags INV-20 automatically)',
      'Unmatched ITC Cap: ₹25,000.00 & Rounding Tolerance: ₹1.00',
    ],
  },
  {
    id: 'intake-runner',
    tab: 'intake',
    selector: '[data-tour="intake-runner"]',
    badge: 'Tab 1 · Intake Runner',
    title: 'Run Monthly Close or Upload JSON',
    description:
      'Start a full 20-invoice reconciliation with one click, or upload custom Purchase Register & GSTR-2B JSON batches.',
    highlights: [
      'Runs GSTIN Mod-36 checksum, state tax-split & exact GSTR-2B rules',
      'Chains Agent 1 (Diagnoser) -> Agent 2 (Auditor) -> Tie-Breaker',
    ],
  },
  {
    id: 'intake-kpis',
    tab: 'intake',
    selector: '[data-tour="intake-kpis"]',
    badge: 'Tab 1 · KPIs & Ledger',
    title: 'Live KPIs & Reconciliation Ledger',
    description:
      'Track straight-through auto-approvals, paused CA exceptions, at-risk ITC, and exact AI token cost at a glance, then inspect each row below.',
    highlights: [
      'Search & filter by match bucket or status in the ledger table',
      'Inline Agent 1 & Agent 2 reasoning visible for every invoice',
    ],
  },
  {
    id: 'ca-queue-panel',
    tab: 'ca_queue',
    selector: '[data-tour="ca-queue-panel"]',
    badge: 'Tab 2 · CA Partner Queue',
    title: 'Disagreement & Sec 17(5) Exception Queue',
    description:
      'Every fuzzy match, cap breach, Auditor disagreement, or Section 17(5) blocked-ITC trap (even on exact 2B matches!) pauses here for CA Partner sign-off.',
    highlights: [
      'Side-by-side Diagnoser vs Auditor quote verification',
      'Approve, Reject, or Override IMS action with mandatory audit note',
    ],
  },
  {
    id: 'dossier-summary',
    tab: 'dossier',
    selector: '[data-tour="dossier-summary"]',
    badge: 'Tab 3 · GSTR-3B Dossier',
    title: 'GSTR-3B Table 4 ITC Summary',
    description:
      'Separates Table 4(A)(5) Eligible ITC from Table 4(B)(1) Section 17(5) Blocked Reversals and At-Risk ITC alongside AI cost vs traditional CA baseline.',
    highlights: [
      'IMS-safe routing keeps valid blocked bills out of claimable credit',
      'Zero client-side tax math—values update straight from SQLite',
    ],
  },
  {
    id: 'dossier-chase',
    tab: 'dossier',
    selector: '[data-tour="dossier-chase"]',
    badge: 'Tab 3 · Supplier Recovery',
    title: 'Grouped Supplier Chase Emails',
    description:
      'Missing and mismatched invoices are consolidated per supplier GSTIN, ranked by rupees at risk, with a 1-click Copy Email button.',
    highlights: [
      'Groups multiple missing bills (e.g., Apex Fasteners) into one follow-up',
      'Eliminates row-by-row manual vendor chasing',
    ],
  },
  {
    id: 'dossier-audit',
    tab: 'dossier',
    selector: '[data-tour="dossier-audit"]',
    badge: 'Tab 3 · Audit & Eval',
    title: 'Immutable Audit Log (1-Click Rollback) & Benchmark',
    description:
      'Every rule check, agent verdict, and CA decision is logged append-only with before/after snapshots—and any CA action can be reverted in 1 click.',
    highlights: [
      'Reverting restores the prior invoice state and appends a REVERTED log',
      'Scroll down to inspect the 20-invoice Honesty Gate Eval Benchmark',
    ],
  },
]

interface InvoiceSnapshot {
  final_status: FinalInvoiceStatus
  final_ims_action: IMSAction
  needs_ca_review: boolean
  ca_note: string | null
}

function summarizeMockCounts(
  detail: CloseDetailResponse,
): CloseDetailResponse {
  const pendingCount = detail.invoices.filter(
    (inv) => inv.final_status === 'PENDING_CA_REVIEW',
  ).length
  const resolvedCount = detail.invoices.filter(
    (inv) =>
      inv.final_status === 'CA_APPROVED' ||
      inv.final_status === 'CA_REJECTED' ||
      inv.final_status === 'CA_OVERRIDDEN',
  ).length

  return {
    ...detail,
    status: pendingCount === 0 ? 'CLOSED' : 'AWAITING_CA_REVIEW',
    updated_at_utc: new Date().toISOString(),
    summary: {
      ...detail.summary,
      pending_ca_review_count: pendingCount,
      ca_resolved_count: resolvedCount,
    },
  }
}

export function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('landing')
  const [useMock, setUseMock] = useState(false)
  const [activeTab, setActiveTab] = useState<ActiveTab>('intake')
  const [isTourOpen, setIsTourOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(TOUR_STORAGE_KEY) !== '1'
    } catch {
      return true
    }
  })
  const [tourStepIndex, setTourStepIndex] = useState(0)
  const [health, setHealth] = useState<HealthResponse | null>(null)

  const handleCloseTour = useCallback(() => {
    setIsTourOpen(false)
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, '1')
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [])

  const handleStartTour = useCallback(() => {
    setViewMode('desk')
    setTourStepIndex(0)
    setActiveTab('intake')
    setIsTourOpen(true)
  }, [])

  const handleEnterDesk = useCallback((startTour: boolean) => {
    setViewMode('desk')
    setActiveTab('intake')
    if (startTour) {
      setTourStepIndex(0)
      setIsTourOpen(true)
    }
  }, [])
  const [closeList, setCloseList] = useState<CloseListItem[]>([])
  const [closeDetail, setCloseDetail] = useState<CloseDetailResponse | null>(
    null,
  )
  const [evalReport, setEvalReport] = useState<EvalReport | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function syncModeState() {
      setIsLoading(true)
      setError(null)
      if (useMock) {
        setCloseList(MOCK_CLOSE_LIST)
        setCloseDetail(MOCK_CLOSE_DETAIL)
      }

      try {
        const evalPromise = getLatestEval(useMock).catch((err) => {
          if (err instanceof ApiError && err.status === 404) {
            return null
          }
          return null
        })

        const [healthRes, closesRes, evalRes] = await Promise.all([
          checkHealth(useMock),
          listCloses(useMock),
          evalPromise,
        ])
        if (cancelled) return

        setHealth(healthRes)
        setCloseList(closesRes)
        setEvalReport(evalRes)

        if (closesRes.length > 0) {
          const detail = await getCloseDetail(useMock, closesRes[0].close_id)
          if (!cancelled) {
            setCloseDetail(detail)
          }
        } else {
          setCloseDetail(null)
        }
      } catch (err) {
        if (cancelled) return
        setHealth(null)
        if (!useMock) {
          setCloseList([])
          setCloseDetail(null)
          setEvalReport(null)
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to reach FastAPI backend at http://localhost:8000.'
        setError(msg)
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void syncModeState()
    return () => {
      cancelled = true
    }
  }, [useMock])

  function syncCloseListFromDetail(detail: CloseDetailResponse) {
    setCloseList((prev) => {
      const exists = prev.some((item) => item.close_id === detail.close_id)
      const updatedItem: CloseListItem = {
        close_id: detail.close_id,
        status: detail.status,
        filing_period: detail.policy.filing_period,
        client_name: detail.policy.client_name,
        total_invoices: detail.summary.total_invoices,
        pending_ca_review_count: detail.summary.pending_ca_review_count,
        created_at_utc: detail.created_at_utc,
        updated_at_utc: detail.updated_at_utc,
      }
      if (!exists) return [updatedItem, ...prev]
      return prev.map((item) =>
        item.close_id === detail.close_id ? updatedItem : item,
      )
    })
  }

  async function refreshEvalSilently() {
    try {
      const latestEval = await getLatestEval(useMock)
      setEvalReport(latestEval)
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setEvalReport(null)
      }
    }
  }

  async function handleRunSampleClose() {
    setIsLoading(true)
    setError(null)
    try {
      const detail = await runSampleClose(
        useMock,
        closeDetail?.policy ?? DEFAULT_POLICY,
      )
      setCloseDetail(detail)
      if (useMock) {
        syncCloseListFromDetail(detail)
      } else {
        const updatedList = await listCloses(useMock)
        setCloseList(updatedList)
        await refreshEvalSilently()
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to run sample close.'
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleRunCustomClose(
    purchaseRegister: PurchaseInvoiceInput[],
    gstr2b: GSTR2BEntryInput[],
  ) {
    setIsLoading(true)
    setError(null)
    try {
      const detail = await runCustomClose(useMock, {
        policy: closeDetail?.policy ?? DEFAULT_POLICY,
        purchase_register: purchaseRegister,
        gstr2b,
      })
      setCloseDetail(detail)
      if (useMock) {
        syncCloseListFromDetail(detail)
      } else {
        const updatedList = await listCloses(useMock)
        setCloseList(updatedList)
        await refreshEvalSilently()
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to run custom close.'
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleSelectClose(closeId: string) {
    setIsLoading(true)
    setError(null)
    try {
      const detail = await getCloseDetail(useMock, closeId)
      setCloseDetail(detail)
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : `Failed to load close ${closeId}.`
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleReviewInvoice(
    invoiceId: string,
    payload: CAReviewRequest,
  ) {
    if (!closeDetail) return
    setIsLoading(true)
    setError(null)
    try {
      if (!useMock) {
        const updated = await submitCAReview(
          false,
          closeDetail.close_id,
          invoiceId,
          payload,
        )
        setCloseDetail(updated)
        const updatedList = await listCloses(false)
        setCloseList(updatedList)
        return
      }

      await submitCAReview(true, closeDetail.close_id, invoiceId, payload)
      const target = closeDetail.invoices.find(
        (inv) => inv.input.invoice_id === invoiceId,
      )
      if (!target) {
        throw new Error(`Invoice ${invoiceId} not found in current close.`)
      }

      const previousSnapshot: InvoiceSnapshot = {
        final_status: target.final_status,
        final_ims_action: target.final_ims_action,
        needs_ca_review: target.needs_ca_review,
        ca_note: target.ca_note,
      }

      const nextAction: IMSAction =
        payload.decision === 'CA_OVERRIDDEN' && payload.override_ims_action
          ? payload.override_ims_action
          : payload.decision === 'CA_APPROVED'
            ? 'ACCEPT'
            : payload.decision === 'CA_REJECTED'
              ? 'REJECT'
              : target.final_ims_action

      const nextInvoices = closeDetail.invoices.map((inv) =>
        inv.input.invoice_id === invoiceId
          ? {
              ...inv,
              final_status: payload.decision,
              final_ims_action: nextAction,
              needs_ca_review: false,
              ca_note: payload.ca_note,
            }
          : inv,
      )

      const nextLogId = `log_${String(closeDetail.audit_logs.length + 1).padStart(3, '0')}`
      const newLog: AuditLogEntry = {
        log_id: nextLogId,
        close_id: closeDetail.close_id,
        invoice_id: invoiceId,
        actor: 'HUMAN_CA',
        action: payload.decision,
        previous_snapshot_json: JSON.stringify(previousSnapshot),
        new_snapshot_json: JSON.stringify({
          final_status: payload.decision,
          final_ims_action: nextAction,
          needs_ca_review: false,
          ca_note: payload.ca_note,
        }),
        reason: payload.ca_note,
        created_at_utc: new Date().toISOString(),
      }

      const nextDetail = summarizeMockCounts({
        ...closeDetail,
        invoices: nextInvoices,
        audit_logs: [...closeDetail.audit_logs, newLog],
      })
      setCloseDetail(nextDetail)
      syncCloseListFromDetail(nextDetail)
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to submit CA review.'
      setError(msg)
      throw err
    } finally {
      setIsLoading(false)
    }
  }

  async function handleRevertAuditLog(logId: string) {
    if (!closeDetail) return
    setIsLoading(true)
    setError(null)
    try {
      if (!useMock) {
        const updated = await revertAuditLog(
          false,
          closeDetail.close_id,
          logId,
        )
        setCloseDetail(updated)
        const updatedList = await listCloses(false)
        setCloseList(updatedList)
        return
      }

      await revertAuditLog(true, closeDetail.close_id, logId)
      const targetLog = closeDetail.audit_logs.find(
        (entry) => entry.log_id === logId,
      )
      if (!targetLog || !targetLog.previous_snapshot_json) {
        throw new Error(`Audit log ${logId} cannot be reverted.`)
      }

      const restored = JSON.parse(
        targetLog.previous_snapshot_json,
      ) as Partial<InvoiceSnapshot>

      const nextInvoices = closeDetail.invoices.map((inv) =>
        inv.input.invoice_id === targetLog.invoice_id
          ? {
              ...inv,
              final_status: restored.final_status ?? 'PENDING_CA_REVIEW',
              final_ims_action:
                restored.final_ims_action ?? inv.final_ims_action,
              needs_ca_review: restored.needs_ca_review ?? true,
              ca_note: restored.ca_note ?? null,
            }
          : inv,
      )

      const nextLogId = `log_${String(closeDetail.audit_logs.length + 1).padStart(3, '0')}`
      const revertLog: AuditLogEntry = {
        log_id: nextLogId,
        close_id: closeDetail.close_id,
        invoice_id: targetLog.invoice_id,
        actor: 'HUMAN_CA',
        action: 'REVERTED',
        previous_snapshot_json: null,
        new_snapshot_json: targetLog.previous_snapshot_json,
        reason: `Reverted audit log ${targetLog.log_id}`,
        created_at_utc: new Date().toISOString(),
      }

      const nextDetail = summarizeMockCounts({
        ...closeDetail,
        invoices: nextInvoices,
        audit_logs: [...closeDetail.audit_logs, revertLog],
      })
      setCloseDetail(nextDetail)
      syncCloseListFromDetail(nextDetail)
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to revert audit entry.'
      setError(msg)
      throw err
    } finally {
      setIsLoading(false)
    }
  }

  const activePolicy = closeDetail?.policy ?? DEFAULT_POLICY
  const pendingCount = closeDetail?.summary.pending_ca_review_count ?? 0
  const totalInvoices = closeDetail?.summary.total_invoices ?? 0
  const auditCount = closeDetail?.audit_logs.length ?? 0

  if (viewMode === 'landing') {
    return <LandingPage onEnterDesk={handleEnterDesk} />
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {/* Left Sidebar */}
      <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-80 lg:border-r lg:border-b-0">
        <div className="flex h-full flex-col justify-between p-5">
          <div className="space-y-6">
            {/* Firm & Client Identity */}
            <div data-tour="sidebar-client-status" className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
                      <FileCheck2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                        Homingo GST Firm
                      </p>
                      <h1 className="text-sm font-semibold text-slate-900">
                        Monthly Close Desk
                      </h1>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode('landing')}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                    title="Back to Landing Overview"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    Home
                  </button>
                </div>

                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-semibold text-slate-900">
                    {activePolicy.client_name}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-600">
                    {activePolicy.client_gstin}
                  </p>
                  <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-[11px] text-slate-500">
                    <span>Filing Period</span>
                    <span className="font-mono font-medium text-slate-800">
                      {activePolicy.filing_period}
                    </span>
                  </div>
                </div>
              </div>

              {/* Backend Connection Status Pill & Toggle */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Backend Status
                  </span>
                  <button
                    type="button"
                    onClick={() => setUseMock((prev) => !prev)}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    {useMock ? 'Use Live :8000' : 'Offline Mock Preview'}
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                  {useMock ? (
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-amber-800">
                      <span className="h-2 w-2 rounded-full bg-amber-500" />
                      <Database className="h-3.5 w-3.5 text-amber-600" />
                      Offline Mock Preview
                    </span>
                  ) : health?.ok ? (
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                      Backend Connected
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-rose-700">
                      <span className="h-2 w-2 rounded-full bg-rose-500" />
                      <WifiOff className="h-3.5 w-3.5 text-rose-600" />
                      Backend Unreachable
                    </span>
                  )}

                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                    {useMock
                      ? 'MOCK'
                      : health?.mock_llm
                        ? 'MOCK_LLM'
                        : health?.ok
                          ? 'LIVE_LLM'
                          : ':8000'}
                  </span>
                </div>
              </div>
            </div>

            {/* Policy Caps Summary */}
            <div data-tour="sidebar-guardrails">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>Policy Guardrails</span>
              </div>
              <dl className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-white p-3 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">Single Bill Cap</dt>
                  <dd className="font-mono font-semibold text-slate-900">
                    {formatINR(activePolicy.single_invoice_cap_paise)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">Unmatched ITC Cap</dt>
                  <dd className="font-mono font-semibold text-slate-900">
                    {formatINR(activePolicy.unmatched_itc_cap_paise)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">Rounding Tolerance</dt>
                  <dd className="font-mono font-medium text-slate-700">
                    {formatINR(activePolicy.rounding_tolerance_paise)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Close History Selector */}
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <History className="h-3.5 w-3.5" />
                <span>Close History</span>
              </div>
              <div className="mt-2 space-y-2">
                {closeList.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                    No persisted closes yet. Run a monthly close to persist to
                    SQLite.
                  </p>
                ) : (
                  closeList.map((item) => {
                    const isSelected = closeDetail?.close_id === item.close_id
                    const statusStyle = CLOSE_STATUS_STYLES[item.status]
                    return (
                      <button
                        key={item.close_id}
                        type="button"
                        disabled={isLoading}
                        onClick={() => void handleSelectClose(item.close_id)}
                        className={`w-full rounded-lg border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          isSelected
                            ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-xs font-semibold text-slate-900">
                            {item.close_id}
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusStyle.className}`}
                          >
                            {statusStyle.label}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            {item.total_invoices} bills ·{' '}
                            {item.pending_ca_review_count} pending
                          </span>
                          <span>{formatTimestampIST(item.updated_at_utc)}</span>
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={handleStartTour}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
            >
              <Compass className="h-3.5 w-3.5" />
              Interactive Product Guide
            </button>
            <p className="text-[11px] text-slate-400">
              100% synthetic SMB data · Integer paise precision
            </p>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="min-w-0 flex-1">
        {/* Top 3-Tab Switcher */}
        <header className="border-b border-slate-200 bg-white px-6 py-3.5">
          <nav
            aria-label="Close workflow tabs"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              onClick={() => setActiveTab('intake')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'intake'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>1. Intake &amp; Live Close</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeTab === 'intake'
                    ? 'bg-slate-700 text-slate-100'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {totalInvoices}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ca_queue')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'ca_queue'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <ClipboardCheck className="h-4 w-4" />
              <span>2. CA Partner Queue</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeTab === 'ca_queue'
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {pendingCount} pending
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('dossier')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'dossier'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <FileText className="h-4 w-4" />
              <span>3. GSTR-3B Dossier &amp; Audit Log</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeTab === 'dossier'
                    ? 'bg-slate-700 text-slate-100'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {auditCount}
              </span>
            </button>
          </nav>
        </header>

        <main className="space-y-4 p-6">
          {!useMock && !health?.ok && error && (
            <div className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div>
                  <p className="font-medium">FastAPI Backend Unavailable</p>
                  <p className="text-xs text-rose-700">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUseMock(true)}
                className="shrink-0 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 transition hover:bg-rose-100"
              >
                Switch to Offline Mock Preview
              </button>
            </div>
          )}

          {activeTab === 'intake' && (
            <IntakeTab
              closeDetail={closeDetail}
              isLoading={isLoading}
              error={health?.ok || useMock ? error : null}
              onRunSampleClose={handleRunSampleClose}
              onRunCustomClose={handleRunCustomClose}
            />
          )}

          {activeTab === 'ca_queue' && (
            <CAReviewTab
              closeDetail={closeDetail}
              isMutating={isLoading}
              error={health?.ok || useMock ? error : null}
              onReviewInvoice={handleReviewInvoice}
            />
          )}

          {activeTab === 'dossier' && (
            <DossierTab
              closeDetail={closeDetail}
              evalReport={evalReport}
              isMutating={isLoading}
              error={health?.ok || useMock ? error : null}
              onRevertAuditLog={handleRevertAuditLog}
            />
          )}
        </main>
      </div>
      <GuidedTour
        steps={TOUR_STEPS}
        isOpen={isTourOpen}
        stepIndex={tourStepIndex}
        onStepChange={setTourStepIndex}
        onTabChange={setActiveTab}
        onClose={handleCloseTour}
      />
    </div>
  )
}

export default App
