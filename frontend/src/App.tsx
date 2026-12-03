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
  Menu,
  Moon,
  ShieldAlert,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  ApiError,
  checkHealth,
  getCloseDetail,
  getLatestEval,
  getSuppliers,
  getWhatsAppReminder,
  listCloses,
  revertAuditLog,
  runCustomClose,
  runRiskSimulation,
  runSampleClose,
  submitCAReview,
  uploadBillPhoto,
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
  MOCK_SUPPLIERS,
} from './mocks/mockData'
import type {
  AuditLogEntry,
  BillReadResult,
  CAReviewRequest,
  CloseDetailResponse,
  CloseListItem,
  EvalReport,
  FinalInvoiceStatus,
  GSTR2BEntryInput,
  HealthResponse,
  IMSAction,
  PurchaseInvoiceInput,
  RiskSimulation,
  RiskSimulationRequest,
  SupplierRisk,
  WhatsAppReminder,
} from './types/api'
import {
  CLOSE_STATUS_STYLES,
  formatINR,
  formatTimestampIST,
} from './utils/formatters'

type ActiveTab = 'intake' | 'ca_queue' | 'dossier'
type ViewMode = 'landing' | 'desk'
type ThemeMode = 'light' | 'dark'

const TOUR_STORAGE_KEY = 'homingo_gst_tour_seen_v1'
const THEME_STORAGE_KEY = 'homingo_theme_v1'

function getInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') {
      return saved
    }
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark'
    }
  } catch {
    // Ignore storage or matchMedia failures
  }
  return 'light'
}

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
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)
  const [viewMode, setViewMode] = useState<ViewMode>('landing')
  const [useMock, setUseMock] = useState(false)
  const [activeTab, setActiveTab] = useState<ActiveTab>('intake')
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [isTourOpen, setIsTourOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(TOUR_STORAGE_KEY) !== '1'
    } catch {
      return true
    }
  })
  const [tourStepIndex, setTourStepIndex] = useState(0)
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [suppliers, setSuppliers] = useState<SupplierRisk[]>([])
  const [lastBillPhotoResult, setLastBillPhotoResult] =
    useState<BillReadResult | null>(null)
  const [riskSimulation, setRiskSimulation] = useState<RiskSimulation | null>(
    null,
  )

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage errors
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'dark' ? '#0B1219' : '#F7F5F0',
      )
    }
  }, [theme])

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }, [])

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
    setIsMobileSidebarOpen(false)
    setTourStepIndex(0)
    setActiveTab('intake')
    setIsTourOpen(true)
  }, [])

  const handleEnterDesk = useCallback((startTour: boolean) => {
    setViewMode('desk')
    setIsMobileSidebarOpen(false)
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

  const refreshSuppliers = useCallback(
    async (closeId: string, mockMode: boolean) => {
      try {
        const list = await getSuppliers(mockMode, closeId)
        setSuppliers(list)
      } catch {
        setSuppliers(mockMode ? MOCK_SUPPLIERS : [])
      }
    },
    [],
  )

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
            setLastBillPhotoResult(null)
            setRiskSimulation(null)
            await refreshSuppliers(detail.close_id, useMock)
          }
        } else {
          setCloseDetail(null)
          setSuppliers([])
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
      setLastBillPhotoResult(null)
      setRiskSimulation(null)
      await refreshSuppliers(detail.close_id, useMock)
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
      setLastBillPhotoResult(null)
      setRiskSimulation(null)
      await refreshSuppliers(detail.close_id, useMock)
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
    setIsMobileSidebarOpen(false)
    try {
      const detail = await getCloseDetail(useMock, closeId)
      setCloseDetail(detail)
      setLastBillPhotoResult(null)
      setRiskSimulation(null)
      await refreshSuppliers(detail.close_id, useMock)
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
        await refreshSuppliers(updated.close_id, false)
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

      const nextLogId = `log_${String(closeDetail.audit_logs.length + 1).padStart(3, '0')}`
      if (targetLog.action === 'RISK_SIMULATED') {
        setRiskSimulation(null)
        const revertLog: AuditLogEntry = {
          log_id: nextLogId,
          close_id: closeDetail.close_id,
          invoice_id: targetLog.invoice_id,
          actor: 'HUMAN_CA',
          action: 'REVERTED',
          previous_snapshot_json: targetLog.new_snapshot_json,
          new_snapshot_json: targetLog.previous_snapshot_json,
          reason: `Reverted audit log ${targetLog.log_id}`,
          created_at_utc: new Date().toISOString(),
        }
        setCloseDetail({
          ...closeDetail,
          audit_logs: [...closeDetail.audit_logs, revertLog],
        })
        return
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

  async function handleUploadBillPhoto(file: File) {
    if (!closeDetail) return
    setIsLoading(true)
    setError(null)
    try {
      const result = await uploadBillPhoto(useMock, closeDetail.close_id, file)
      setLastBillPhotoResult(result)
      if (!useMock) {
        const refreshed = await getCloseDetail(false, closeDetail.close_id)
        setCloseDetail(refreshed)
        await refreshSuppliers(refreshed.close_id, false)
        const updatedList = await listCloses(false)
        setCloseList(updatedList)
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to upload bill photo.'
      setError(msg)
      throw err
    } finally {
      setIsLoading(false)
    }
  }

  async function handleGetWhatsAppReminder(
    gstin: string,
  ): Promise<WhatsAppReminder> {
    if (!closeDetail) {
      throw new Error('No active close loaded.')
    }
    return getWhatsAppReminder(useMock, closeDetail.close_id, gstin)
  }

  async function handleRunRiskSimulation(payload: RiskSimulationRequest) {
    if (!closeDetail) return
    setIsLoading(true)
    setError(null)
    try {
      const sim = await runRiskSimulation(useMock, closeDetail.close_id, payload)
      setRiskSimulation(sim)
      if (!useMock) {
        const refreshed = await getCloseDetail(false, closeDetail.close_id)
        setCloseDetail(refreshed)
      } else {
        const nextLogId = `log_${String(closeDetail.audit_logs.length + 1).padStart(3, '0')}`
        const simLog: AuditLogEntry = {
          log_id: nextLogId,
          close_id: closeDetail.close_id,
          invoice_id: 'CLOSE_WIDE',
          actor: 'HUMAN_CA',
          action: 'RISK_SIMULATED',
          previous_snapshot_json: JSON.stringify(closeDetail.summary),
          new_snapshot_json: JSON.stringify(sim),
          reason: `Risk simulation (${sim.claim_mode}): verdict=${sim.verdict}, net_benefit_paise=${sim.net_benefit_paise}`,
          created_at_utc: new Date().toISOString(),
        }
        setCloseDetail({
          ...closeDetail,
          audit_logs: [...closeDetail.audit_logs, simLog],
        })
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to run risk simulation.'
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
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onEnterDesk={handleEnterDesk}
      />
    )
  }

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#111827] dark:bg-[#0B1219] dark:text-slate-100 lg:flex">
      {/* Mobile / Tablet Compact Top Bar */}
      <div className="flex items-center justify-between border-b border-[#DDD9CE] bg-[#EFECE4] px-4 py-3 dark:border-slate-800 dark:bg-[#080E15] lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] dark:border-emerald-500/30 dark:bg-[#101B26] dark:text-emerald-400">
            <FileCheck2 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#111827] dark:text-white">
              Homingo GST Firm
            </p>
            <p className="font-mono text-[11px] text-[#4B5563] dark:text-slate-300">
              {activePolicy.filing_period} · {activePolicy.client_gstin}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            aria-pressed={theme === 'dark'}
            className="btn-press inline-flex items-center justify-center rounded-lg border border-[#D6D1C4] bg-white p-2 text-[#111827] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-[#4B5563]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen((prev) => !prev)}
            aria-expanded={isMobileSidebarOpen}
            aria-label="Toggle client and policy sidebar"
            className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#D6D1C4] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200"
          >
            {isMobileSidebarOpen ? (
              <>
                <X className="h-4 w-4" />
                Close
              </>
            ) : (
              <>
                <Menu className="h-4 w-4" />
                Desk Info
              </>
            )}
          </button>
        </div>
      </div>

      {/* Left Sidebar (Ledger Stone in Light Mode / Deep Obsidian in Dark Mode) */}
      <aside
        className={`${
          isMobileSidebarOpen ? 'block' : 'hidden'
        } w-full shrink-0 border-b border-[#DDD9CE] bg-[#EFECE4] text-[#111827] dark:border-slate-800 dark:bg-[#080E15] dark:text-slate-100 lg:block lg:w-80 lg:border-r lg:border-b-0`}
      >
        <div className="flex h-full flex-col justify-between p-5">
          <div className="space-y-6">
            {/* Firm & Client Identity */}
            <div data-tour="sidebar-client-status" className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] dark:border-emerald-500/30 dark:bg-[#101B26] dark:text-emerald-400">
                      <FileCheck2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-[#4B5563] dark:text-slate-400">
                        Homingo GST Firm
                      </p>
                      <h1 className="text-sm font-bold text-[#111827] dark:text-white">
                        Monthly Close Desk
                      </h1>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode('landing')}
                    className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#D6D1C4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111827] hover:bg-[#F7F5F0] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-[#1C2A3B]"
                    title="Back to Landing Overview"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    Home
                  </button>
                </div>

                <div className="mt-4 rounded-xl border border-[#DDD9CE] bg-white p-3.5 dark:border-slate-800 dark:bg-[#101822]">
                  <p className="text-xs font-bold text-[#111827] dark:text-white">
                    {activePolicy.client_name}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[#4B5563] dark:text-slate-300">
                    {activePolicy.client_gstin}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between border-t border-[#EFECE4] pt-2 text-[11px] text-[#4B5563] dark:border-slate-800 dark:text-slate-300">
                    <span>Filing Period</span>
                    <span className="font-mono font-bold text-[#047857] tabular-nums dark:text-emerald-400">
                      {activePolicy.filing_period}
                    </span>
                  </div>
                </div>
              </div>

              {/* Backend Connection Status Pill & Toggle */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111827] dark:text-slate-300">
                    Backend Status
                  </span>
                  <button
                    type="button"
                    onClick={() => setUseMock((prev) => !prev)}
                    className="btn-press text-xs font-semibold text-[#047857] hover:text-[#065F46] dark:text-emerald-400 dark:hover:text-emerald-300"
                  >
                    {useMock ? 'Switch to Live :8000' : 'Use Offline Mock'}
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between rounded-xl border border-[#DDD9CE] bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-[#101822]">
                  {useMock ? (
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#92400E] dark:text-amber-300">
                      <span className="h-2 w-2 rounded-full bg-[#B45309] dark:bg-amber-400" />
                      <Database className="h-3.5 w-3.5 text-[#B45309] dark:text-amber-400" />
                      Offline Mock Preview
                    </span>
                  ) : health?.ok ? (
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#065F46] dark:text-emerald-300">
                      <span className="h-2 w-2 rounded-full bg-[#047857] dark:bg-emerald-400" />
                      <Wifi className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
                      Backend Connected
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#9F1239] dark:text-rose-300">
                      <span className="h-2 w-2 rounded-full bg-[#BE123C] dark:bg-rose-400" />
                      <WifiOff className="h-3.5 w-3.5 text-[#BE123C] dark:text-rose-400" />
                      Backend Unreachable
                    </span>
                  )}

                  <span className="rounded border border-[#DDD9CE] bg-[#F7F5F0] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#111827] dark:border-slate-700 dark:bg-[#0B1219] dark:text-slate-300">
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
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#111827] dark:text-slate-300">
                <ShieldAlert className="h-3.5 w-3.5 text-[#B45309] dark:text-amber-400" />
                <span>Policy Guardrails</span>
              </div>
              <dl className="mt-2 space-y-2 rounded-xl border border-[#DDD9CE] bg-white p-3.5 text-xs tabular-nums dark:border-slate-800 dark:bg-[#101822]">
                <div className="flex items-center justify-between">
                  <dt className="text-[#4B5563] dark:text-slate-300">
                    Single Bill Cap
                  </dt>
                  <dd className="font-mono font-bold text-[#111827] dark:text-white">
                    {formatINR(activePolicy.single_invoice_cap_paise)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#4B5563] dark:text-slate-300">
                    Unmatched ITC Cap
                  </dt>
                  <dd className="font-mono font-bold text-[#111827] dark:text-white">
                    {formatINR(activePolicy.unmatched_itc_cap_paise)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#4B5563] dark:text-slate-300">
                    Rounding Tolerance
                  </dt>
                  <dd className="font-mono font-semibold text-[#111827] dark:text-slate-200">
                    {formatINR(activePolicy.rounding_tolerance_paise)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Close History Selector */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#111827] dark:text-slate-300">
                <History className="h-3.5 w-3.5 text-[#4B5563] dark:text-slate-400" />
                <span>Close History</span>
              </div>
              <div className="mt-2 space-y-2">
                {closeList.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#C7C1B2] bg-white p-3 text-xs text-[#4B5563] dark:border-slate-700 dark:bg-[#101822] dark:text-slate-300">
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
                        className={`btn-press w-full rounded-xl border p-3 text-left disabled:cursor-not-allowed disabled:opacity-60 ${
                          isSelected
                            ? 'border-[#047857] bg-white ring-1 ring-[#047857] dark:border-emerald-500 dark:bg-[#142230] dark:ring-emerald-500'
                            : 'border-[#DDD9CE] bg-white hover:border-[#9CA3AF] dark:border-slate-800 dark:bg-[#101822] dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-xs font-bold text-[#111827] dark:text-white">
                            {item.close_id}
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusStyle.className}`}
                          >
                            {statusStyle.label}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#4B5563] tabular-nums dark:text-slate-300">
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

          <div className="mt-6 space-y-3 border-t border-[#DDD9CE] pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={handleStartTour}
              className="btn-press inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs font-semibold text-[#065F46] hover:bg-[#D1FAE5] dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
            >
              <Compass className="h-3.5 w-3.5" />
              Interactive Product Guide
            </button>
            <p className="text-[11px] text-[#4B5563] dark:text-slate-400">
              100% synthetic SMB data · Integer paise precision
            </p>
          </div>
        </div>
      </aside>

      {/* Main Ledger Workspace */}
      <div className="min-w-0 flex-1">
        {/* Top 3-Tab Switcher + Theme Switch */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD9CE] bg-white px-6 py-3.5 dark:border-slate-800 dark:bg-[#101822]">
          <nav
            role="tablist"
            aria-label="Close workflow tabs"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              role="tab"
              aria-selected={activeTab === 'intake'}
              type="button"
              onClick={() => setActiveTab('intake')}
              className={`btn-press inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold ${
                activeTab === 'intake'
                  ? 'bg-[#047857] text-white'
                  : 'text-[#4B5563] hover:bg-[#EFECE4] hover:text-[#111827] dark:text-slate-300 dark:hover:bg-[#162130] dark:hover:text-white'
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>1. Intake &amp; Live Close</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-xs tabular-nums ${
                  activeTab === 'intake'
                    ? 'bg-emerald-900/40 text-white'
                    : 'bg-[#EFECE4] text-[#111827] dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {totalInvoices}
              </span>
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'ca_queue'}
              type="button"
              onClick={() => setActiveTab('ca_queue')}
              className={`btn-press inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold ${
                activeTab === 'ca_queue'
                  ? 'bg-[#047857] text-white'
                  : 'text-[#4B5563] hover:bg-[#EFECE4] hover:text-[#111827] dark:text-slate-300 dark:hover:bg-[#162130] dark:hover:text-white'
              }`}
            >
              <ClipboardCheck className="h-4 w-4" />
              <span>2. CA Partner Queue</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-xs tabular-nums ${
                  activeTab === 'ca_queue'
                    ? 'bg-emerald-900/40 text-white'
                    : 'border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300'
                }`}
              >
                {pendingCount} pending
              </span>
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'dossier'}
              type="button"
              onClick={() => setActiveTab('dossier')}
              className={`btn-press inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold ${
                activeTab === 'dossier'
                  ? 'bg-[#047857] text-white'
                  : 'text-[#4B5563] hover:bg-[#EFECE4] hover:text-[#111827] dark:text-slate-300 dark:hover:bg-[#162130] dark:hover:text-white'
              }`}
            >
              <FileText className="h-4 w-4" />
              <span>3. GSTR-3B Dossier &amp; Audit Log</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-xs tabular-nums ${
                  activeTab === 'dossier'
                    ? 'bg-emerald-900/40 text-white'
                    : 'bg-[#EFECE4] text-[#111827] dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {auditCount}
              </span>
            </button>
          </nav>

          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            aria-pressed={theme === 'dark'}
            className="btn-press hidden items-center gap-1.5 rounded-lg border border-[#D6D1C4] bg-[#F7F5F0] px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-[#1C2A3B] lg:inline-flex"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span>Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-[#4B5563]" />
                <span>Dark Mode</span>
              </>
            )}
          </button>
        </header>

        <main className="space-y-4 p-6">
          {!useMock && !health?.ok && error && (
            <div className="flex flex-col gap-3 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239] dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-200 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE123C] dark:text-rose-400" />
                <div>
                  <p className="font-semibold">FastAPI Backend Unavailable</p>
                  <p className="text-xs text-[#9F1239] dark:text-rose-200">
                    {error}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUseMock(true)}
                className="btn-press shrink-0 rounded-lg border border-[#FDA4AF] bg-white px-3 py-1.5 text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2] dark:border-rose-700 dark:bg-[#101822] dark:text-rose-200 dark:hover:bg-rose-950"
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
              lastBillPhotoResult={lastBillPhotoResult}
              onRunSampleClose={handleRunSampleClose}
              onRunCustomClose={handleRunCustomClose}
              onUploadBillPhoto={handleUploadBillPhoto}
            />
          )}

          {activeTab === 'ca_queue' && (
            <CAReviewTab
              closeDetail={closeDetail}
              suppliers={suppliers}
              isMutating={isLoading}
              error={health?.ok || useMock ? error : null}
              onReviewInvoice={handleReviewInvoice}
              onGetWhatsAppReminder={handleGetWhatsAppReminder}
            />
          )}

          {activeTab === 'dossier' && (
            <DossierTab
              closeDetail={closeDetail}
              evalReport={evalReport}
              riskSimulation={riskSimulation}
              isMutating={isLoading}
              error={health?.ok || useMock ? error : null}
              onRevertAuditLog={handleRevertAuditLog}
              onRunRiskSimulation={handleRunRiskSimulation}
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
