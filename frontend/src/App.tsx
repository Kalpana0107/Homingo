import {
  ClipboardCheck,
  Database,
  FileCheck2,
  FileText,
  History,
  Layers,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  createClose,
  fetchHealth,
  getClose,
  listCloses,
  runSampleClose,
} from './api/client'
import { IntakeTab } from './components/IntakeTab'
import { DEFAULT_POLICY, MOCK_CLOSE_DETAIL, MOCK_CLOSE_LIST } from './mocks/mockData'
import type {
  CloseDetailResponse,
  CloseListItem,
  GSTR2BEntryInput,
  HealthResponse,
  PurchaseInvoiceInput,
} from './types/api'
import {
  CLOSE_STATUS_STYLES,
  formatINR,
  formatTimestampIST,
} from './utils/formatters'

type ActiveTab = 'intake' | 'ca_queue' | 'dossier'

export function App() {
  const [useMock, setUseMock] = useState(true)
  const [activeTab, setActiveTab] = useState<ActiveTab>('intake')
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [closeList, setCloseList] = useState<CloseListItem[]>(MOCK_CLOSE_LIST)
  const [closeDetail, setCloseDetail] =
    useState<CloseDetailResponse | null>(MOCK_CLOSE_DETAIL)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function syncModeState() {
      setIsLoading(true)
      setError(null)
      try {
        const [healthRes, closesRes] = await Promise.all([
          fetchHealth(useMock),
          listCloses(useMock),
        ])
        if (cancelled) return

        setHealth(healthRes)
        setCloseList(closesRes)

        if (closesRes.length > 0) {
          const detail = await getClose(useMock, closesRes[0].close_id)
          if (!cancelled) {
            setCloseDetail(detail)
          }
        } else if (!useMock) {
          setCloseDetail(null)
        }
      } catch (err) {
        if (cancelled) return
        setHealth(null)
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

  async function handleRunSampleClose() {
    setIsLoading(true)
    setError(null)
    try {
      const detail = await runSampleClose(useMock, closeDetail?.policy ?? DEFAULT_POLICY)
      setCloseDetail(detail)
      const updatedList = await listCloses(useMock)
      setCloseList(updatedList)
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
      const detail = await createClose(useMock, {
        policy: closeDetail?.policy ?? DEFAULT_POLICY,
        purchase_register: purchaseRegister,
        gstr2b,
      })
      setCloseDetail(detail)
      const updatedList = await listCloses(useMock)
      setCloseList(updatedList)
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
      const detail = await getClose(useMock, closeId)
      setCloseDetail(detail)
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : `Failed to load close ${closeId}.`
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  const activePolicy = closeDetail?.policy ?? DEFAULT_POLICY
  const pendingCount = closeDetail?.summary.pending_ca_review_count ?? 0
  const totalInvoices = closeDetail?.summary.total_invoices ?? 0
  const auditCount = closeDetail?.audit_logs.length ?? 0

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {/* Left Sidebar */}
      <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-80 lg:border-r lg:border-b-0">
        <div className="flex h-full flex-col justify-between p-5">
          <div className="space-y-6">
            {/* Firm & Client Identity */}
            <div>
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
                  Data Source
                </span>
                <button
                  type="button"
                  onClick={() => setUseMock((prev) => !prev)}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  {useMock ? 'Switch to Live :8000' : 'Switch to Mock Preview'}
                </button>
              </div>

              <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                {useMock ? (
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-amber-800">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    <Database className="h-3.5 w-3.5 text-amber-600" />
                    Mock Preview
                  </span>
                ) : health?.ok ? (
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                    Live :8000
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-rose-700">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    <WifiOff className="h-3.5 w-3.5 text-rose-600" />
                    Live :8000 (Offline)
                  </span>
                )}

                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                  {useMock
                    ? 'Offline Fixture'
                    : health?.mock_llm
                      ? 'MOCK_LLM'
                      : 'LIVE_LLM'}
                </span>
              </div>
            </div>

            {/* Policy Caps Summary */}
            <div>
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
                    No persisted closes yet.
                  </p>
                ) : (
                  closeList.map((item) => {
                    const isSelected = closeDetail?.close_id === item.close_id
                    const statusStyle = CLOSE_STATUS_STYLES[item.status]
                    return (
                      <button
                        key={item.close_id}
                        type="button"
                        onClick={() => void handleSelectClose(item.close_id)}
                        className={`w-full rounded-lg border p-3 text-left transition ${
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

          <p className="mt-6 border-t border-slate-200 pt-3 text-[11px] text-slate-400">
            100% synthetic SMB data · Integer paise precision
          </p>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1">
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

        <main className="p-6">
          {activeTab === 'intake' && (
            <IntakeTab
              closeDetail={closeDetail}
              isLoading={isLoading}
              error={error}
              onRunSampleClose={handleRunSampleClose}
              onRunCustomClose={handleRunCustomClose}
            />
          )}

          {activeTab === 'ca_queue' && (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
              <ClipboardCheck className="mx-auto h-8 w-8 text-amber-600" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                CA Partner Review Queue ({pendingCount} pending)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Scheduled for Unit U7: exception review cards with Diagnoser
                reasoning, Auditor verification, mandatory CA notes, and
                Approve/Reject/Override actions.
              </p>
            </div>
          )}

          {activeTab === 'dossier' && (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
              <FileText className="mx-auto h-8 w-8 text-indigo-600" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                GSTR-3B Dossier, Supplier Chase &amp; Audit Log ({auditCount}{' '}
                entries)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Scheduled for Unit U7: GSTR-3B Table 4 summary, grouped supplier
                chase emails, append-only audit log with 1-click revert, and
                benchmark panel.
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

export default App
