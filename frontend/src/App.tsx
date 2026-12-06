import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Database,
  FileText,
  History,
  Layers,
  Menu,
  RotateCcw,
  ShieldAlert,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { ThemeToggle } from './components/ThemeToggle'
import { SplitBrandMark } from './components/SplitBrandMark'
import {
  ApiError,
  checkHealth,
  getCloseDetail,
  getLatestEval,
  getSuppliers,
  getWhatsAppReminder,
  listCloses,
  resetDemo,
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
    badge: 'Sidebar · Firm Thresholds',
    title: 'CA Firm Thresholds (Non-Statutory)',
    description:
      'Pure Python enforces configurable firm review caps before AI agents ever run. These ₹ limits are firm policy, deliberately separate from CGST statute.',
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
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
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
  const [isResettingDemo, setIsResettingDemo] = useState(false)
  const [resetNotice, setResetNotice] = useState<string | null>(null)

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
        theme === 'dark' ? '#0F1211' : '#FFFFFF',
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
  }, [useMock, refreshSuppliers])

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

  async function handleResetDemo() {
    setIsResettingDemo(true)
    setResetNotice(null)
    try {
      await resetDemo(useMock)
      if (useMock) {
        setCloseList(MOCK_CLOSE_LIST)
        setCloseDetail(MOCK_CLOSE_DETAIL)
        setSuppliers(MOCK_SUPPLIERS)
        setRiskSimulation(null)
        setLastBillPhotoResult(null)
        setResetNotice('Offline demo replay reset.')
        return
      }

      const refreshedList = await listCloses(false)
      setCloseList(refreshedList)
      setRiskSimulation(null)
      setLastBillPhotoResult(null)
      if (refreshedList.length > 0) {
        const detail = await getCloseDetail(false, refreshedList[0].close_id)
        setCloseDetail(detail)
        await refreshSuppliers(detail.close_id, false)
      } else {
        setCloseDetail(null)
        setSuppliers([])
      }
      setResetNotice('Demo database reset.')
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setResetNotice('Reset endpoint not available on this backend build.')
      } else {
        setResetNotice(
          err instanceof Error ? err.message : 'Unable to reset demo data.',
        )
      }
    } finally {
      setIsResettingDemo(false)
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
  const firmSingleBillCap = activePolicy.single_invoice_cap_paise
  const firmUnmatchedItcCap = activePolicy.unmatched_itc_cap_paise
  const firmRoundingTolerance = activePolicy.rounding_tolerance_paise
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
    <div className="min-h-screen bg-white text-zinc-950 dark:bg-zinc-950 dark:text-zinc-100 lg:flex">
      {/* Mobile / Tablet Compact Top Bar */}
      <div className="flex items-center justify-between border-b border-[#232A27] bg-[#0F1211] px-4 py-2.5 text-[#F4F4F5] lg:hidden">
        <div className="flex items-center gap-2.5">
          <SplitBrandMark className="h-8 w-8 rounded-[4px]" />
          <div>
            <p className="whitespace-nowrap text-xs font-semibold text-zinc-100">
              Homingo GST
            </p>
            <p className="font-mono text-[11px] tabular-nums text-[#8B9490]">
              {activePolicy.filing_period} · {activePolicy.client_gstin}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle theme={theme} onToggle={handleToggleTheme} compact />
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen((prev) => !prev)}
            aria-expanded={isMobileSidebarOpen}
            aria-label="Toggle client and policy sidebar"
            className="btn-press inline-flex items-center gap-1.5 rounded-[4px] border border-[#232A27] bg-[#161B19] px-3 py-1.5 text-xs font-semibold text-zinc-100"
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

      {/* Left Sidebar: Matte Obsidian Navigation Rail (264px expanded / 56px collapsed) */}
      <aside
        className={`${
          isMobileSidebarOpen ? 'block' : 'hidden'
        } w-full shrink-0 border-b border-[#232A27] bg-[#0F1211] text-[#F4F4F5] transition-[width] duration-200 lg:block ${
          isSidebarCollapsed ? 'lg:w-14' : 'lg:w-[264px]'
        } lg:border-r lg:border-b-0`}
      >
        {isSidebarCollapsed ? (
          <div className="hidden h-full flex-col items-center justify-between py-3 lg:flex">
            <div className="flex flex-col items-center gap-3.5">
              <button
                type="button"
                onClick={() => setIsSidebarCollapsed(false)}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="btn-press rounded-[4px] border border-[#232A27] bg-[#161B19] p-1.5 text-zinc-200 hover:border-zinc-600 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <SplitBrandMark className="h-8 w-8 rounded-[4px]" />
              <span
                title={
                  useMock
                    ? 'Offline Mock Preview'
                    : health?.ok
                      ? 'Backend Connected'
                      : 'Backend Unreachable'
                }
                className={`h-2 w-2 rounded-full ${
                  useMock
                    ? 'bg-amber-400'
                    : health?.ok
                      ? 'bg-emerald-500'
                      : 'bg-red-500'
                }`}
              />
            </div>
            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={handleStartTour}
                aria-label="Interactive Product Guide"
                title="Interactive Product Guide"
                className="btn-press rounded-[4px] border border-[#232A27] bg-[#161B19] p-1.5 text-emerald-400 hover:border-emerald-600"
              >
                <Compass className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('landing')}
                aria-label="Back to landing page"
                title="Back to Landing Overview"
                className="btn-press rounded-[4px] border border-[#232A27] bg-[#161B19] p-1.5 text-zinc-200 hover:border-zinc-600"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col justify-between">
            <div>
              {/* Rail Brand Row (Single-Line Fix) */}
              <div
                data-tour="sidebar-client-status"
                className="border-b border-[#232A27] px-4 py-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <SplitBrandMark className="h-7 w-7 shrink-0 rounded-[4px]" />
                    <span className="truncate whitespace-nowrap text-sm font-semibold tracking-tight text-zinc-100">
                      Homingo GST
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewMode('landing')}
                      title="Back to Landing Overview"
                      aria-label="Back to Landing Overview"
                      className="btn-press inline-flex items-center gap-1 rounded-[4px] border border-[#232A27] bg-[#161B19] px-2 py-1 text-[11px] font-medium text-zinc-300 hover:border-zinc-600 hover:text-white"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>Home</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsSidebarCollapsed(true)}
                      aria-label="Collapse sidebar"
                      title="Collapse sidebar"
                      className="btn-press hidden rounded-[4px] border border-[#232A27] bg-[#161B19] p-1 text-zinc-400 hover:border-zinc-600 hover:text-white lg:inline-flex"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Entity Info (Flat stacked section) */}
                <div className="mt-3.5 space-y-1">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#8B9490]">
                    Active Client Entity
                  </p>
                  <p className="truncate text-xs font-semibold text-zinc-100">
                    {activePolicy.client_name}
                  </p>
                  <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[#8B9490]">
                    <span>{activePolicy.client_gstin}</span>
                    <span className="font-semibold text-emerald-400">
                      {activePolicy.filing_period}
                    </span>
                  </div>
                </div>
              </div>

              {/* Backend Telemetry Section */}
              <div className="border-b border-[#232A27] px-4 py-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#8B9490]">
                    Runtime Mode
                  </span>
                  <button
                    type="button"
                    onClick={() => setUseMock((prev) => !prev)}
                    className="btn-press font-mono text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
                  >
                    {useMock ? 'Switch Live' : 'Use Mock'}
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between rounded-[4px] border border-[#232A27] bg-[#161B19] px-2.5 py-2">
                  {useMock ? (
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-amber-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                      <Database className="h-3.5 w-3.5 text-amber-400" />
                      Offline Mock
                    </span>
                  ) : health?.ok ? (
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                      Connected
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-red-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                      <WifiOff className="h-3.5 w-3.5 text-red-400" />
                      Offline
                    </span>
                  )}

                  <span className="rounded-[2px] border border-[#232A27] bg-[#0F1211] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-300">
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

              {/* CA Firm Thresholds (Non-Statutory) Section */}
              <div
                data-tour="sidebar-guardrails"
                className="border-b border-[#232A27] px-4 py-3.5"
              >
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#8B9490]">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>CA Firm Thresholds (Non-Statutory)</span>
                </div>
                <p className="mt-1 font-mono text-[10px] leading-relaxed text-[#6F7873]">
                  Configurable firm policy · not CGST law
                </p>
                <dl className="mt-2.5 space-y-1.5 text-xs tabular-nums">
                  <div className="flex items-center justify-between">
                    <dt className="text-[#8B9490]">Single Bill Cap</dt>
                    <dd className="font-mono font-semibold text-zinc-100">
                      {formatINR(firmSingleBillCap)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#8B9490]">Unmatched ITC Cap</dt>
                    <dd className="font-mono font-semibold text-zinc-100">
                      {formatINR(firmUnmatchedItcCap)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#8B9490]">Tolerance</dt>
                    <dd className="font-mono font-medium text-zinc-300">
                      {formatINR(firmRoundingTolerance)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Close History Flat List */}
              <div className="px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#8B9490]">
                    <History className="h-3.5 w-3.5" />
                    <span>Close History</span>
                  </div>
                  <button
                    type="button"
                    disabled={isResettingDemo || isLoading}
                    onClick={() => void handleResetDemo()}
                    title="Reset demo data (POST /api/demo/reset)"
                    className="btn-press inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-[#232A27] bg-[#161B19] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#8B9490] hover:border-zinc-600 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RotateCcw
                      className={`h-3 w-3 ${isResettingDemo ? 'animate-spin' : ''}`}
                    />
                    Reset Demo
                  </button>
                </div>
                {resetNotice && (
                  <p className="mt-1.5 font-mono text-[10px] leading-relaxed text-amber-300/90">
                    {resetNotice}
                  </p>
                )}
                <div className="mt-2 divide-y divide-[#232A27] border-t border-[#232A27]">
                  {closeList.length === 0 ? (
                    <p className="py-3 text-xs text-[#8B9490]">
                      No persisted closes yet. Run a close to persist.
                    </p>
                  ) : (
                    closeList.map((item) => {
                      const isSelected = closeDetail?.close_id === item.close_id
                      return (
                        <button
                          key={item.close_id}
                          type="button"
                          disabled={isLoading}
                          onClick={() => void handleSelectClose(item.close_id)}
                          className={`btn-press w-full border-l-2 px-2.5 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                            isSelected
                              ? 'border-l-emerald-500 bg-[#161B19]'
                              : 'border-l-transparent hover:bg-[#161B19]/60'
                          }`}
                        >
                          <span className="block truncate font-mono text-xs font-semibold tabular-nums text-zinc-100">
                            {item.close_id}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-1.5 font-mono text-[11px] leading-snug tabular-nums text-[#8B9490]">
                            <span className="whitespace-nowrap">
                              {item.total_invoices} bills ·{' '}
                              {item.pending_ca_review_count} pending
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">
                              {formatTimestampIST(item.updated_at_utc)}
                            </span>
                          </span>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#232A27] px-4 py-3.5">
              <button
                type="button"
                onClick={handleStartTour}
                className="btn-press inline-flex w-full items-center justify-center gap-2 rounded-[4px] border border-[#232A27] bg-[#161B19] px-3 py-2 text-xs font-medium text-emerald-400 hover:border-emerald-600/60 hover:text-emerald-300"
              >
                <Compass className="h-3.5 w-3.5" />
                Interactive Product Guide
              </button>
              <p className="font-mono text-[10px] text-[#8B9490]">
                Synthetic SMB ledger · Integer paise
              </p>
            </div>
          </div>
        )}
      </aside>

      {/* Main Ledger Workspace */}
      <div className="min-w-0 flex-1 bg-zinc-50 bg-tech-grid dark:bg-zinc-950">
        {/* Razor Top Tab Bar (h-12, underline editorial tabs) */}
        <header className="flex h-12 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-5 dark:border-zinc-800 dark:bg-zinc-950">
          <nav
            role="tablist"
            aria-label="Close workflow tabs"
            className="flex h-full items-stretch gap-5 overflow-x-auto"
          >
            <button
              role="tab"
              aria-selected={activeTab === 'intake'}
              type="button"
              onClick={() => setActiveTab('intake')}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-1 text-xs font-semibold transition-colors ${
                activeTab === 'intake'
                  ? 'border-emerald-700 text-zinc-950 dark:border-emerald-400 dark:text-zinc-50'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>1. Intake &amp; Live Close</span>
              <span className="rounded-[2px] border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                {totalInvoices}
              </span>
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'ca_queue'}
              type="button"
              onClick={() => setActiveTab('ca_queue')}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-1 text-xs font-semibold transition-colors ${
                activeTab === 'ca_queue'
                  ? 'border-emerald-700 text-zinc-950 dark:border-emerald-400 dark:text-zinc-50'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>2. CA Partner Queue</span>
              <span className="rounded-[2px] border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300">
                {pendingCount} pending
              </span>
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'dossier'}
              type="button"
              onClick={() => setActiveTab('dossier')}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-1 text-xs font-semibold transition-colors ${
                activeTab === 'dossier'
                  ? 'border-emerald-700 text-zinc-950 dark:border-emerald-400 dark:text-zinc-50'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>3. GSTR-3B Dossier &amp; Audit Log</span>
              <span className="rounded-[2px] border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                {auditCount}
              </span>
            </button>
          </nav>

          <ThemeToggle
            theme={theme}
            onToggle={handleToggleTheme}
            compact
            className="hidden lg:inline-flex"
          />
        </header>

        <main className="space-y-4 p-5">
          {!useMock && !health?.ok && error && (
            <div className="flex flex-col gap-3 rounded-[4px] border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400" />
                <div>
                  <p className="font-semibold">FastAPI Backend Unavailable</p>
                  <p className="text-xs text-red-800 dark:text-red-200">
                    {error}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUseMock(true)}
                className="btn-press shrink-0 rounded-[4px] border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50 dark:border-red-800 dark:bg-zinc-950 dark:text-red-200"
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

        <footer className="border-t border-zinc-200 bg-white px-5 py-3 dark:border-zinc-800 dark:bg-zinc-950">
          <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
            Compliance assistant for CA review — not statutory legal advice.
          </p>
        </footer>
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
