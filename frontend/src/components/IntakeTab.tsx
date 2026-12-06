import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Filter,
  Loader2,
  Play,
  Search,
  Upload,
  X,
  XCircle,
} from 'lucide-react'
import { Fragment, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { RollingNumber } from './RollingNumber'
import type {
  BillReadResult,
  CloseDetailResponse,
  FinalInvoiceStatus,
  GSTR2BEntryInput,
  MatchBucket,
  PurchaseInvoiceInput,
} from '../types/api'
import {
  FINAL_STATUS_STYLES,
  formatINR,
  IMS_ACTION_STYLES,
  MATCH_BUCKET_STYLES,
  RULE_FLAG_STYLES,
} from '../utils/formatters'
import {
  deriveGstMicroTags,
  formatEstimatedCostInr,
  formatLatency,
  getExceptionRank,
  hasAgentDisagreement,
  isOfflineExecution,
  MICRO_TAG_CLASS,
} from '../utils/gstTags'

interface IntakeTabProps {
  closeDetail: CloseDetailResponse | null
  isLoading: boolean
  error: string | null
  lastBillPhotoResult: BillReadResult | null
  onRunSampleClose: () => Promise<void>
  onRunCustomClose: (
    purchaseRegister: PurchaseInvoiceInput[],
    gstr2b: GSTR2BEntryInput[],
  ) => Promise<void>
  onUploadBillPhoto: (file: File) => Promise<void>
}

const ALL_BUCKETS: MatchBucket[] = [
  'EXACT_MATCH',
  'PROBABLE_FUZZY_MATCH',
  'AMOUNT_MISMATCH',
  'MISSING_IN_2B',
  'MISSING_IN_BOOKS',
  'INVALID_RECORD',
]

const ALL_STATUSES: FinalInvoiceStatus[] = [
  'AUTO_APPROVED',
  'PENDING_CA_REVIEW',
  'CA_APPROVED',
  'CA_REJECTED',
  'CA_OVERRIDDEN',
  'REVERTED',
]

const EXTRA_RULE_FLAG_STYLES: Record<
  string,
  { label: string; className: string }
> = {
  POS_TAX_SPLIT_ERROR: {
    label: 'PoS Tax Split',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
  RULE_37_180D_REVERSAL: {
    label: 'Rule 37 · 180d',
    className:
      'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
  },
  RCM_SEC_9_3: {
    label: 'RCM Sec 9(3)',
    className:
      'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
  },
}

const DEFAULT_RULE_FLAG_STYLE = {
  label: 'Flagged',
  className:
    'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700',
}

export function IntakeTab({
  closeDetail,
  isLoading,
  error,
  lastBillPhotoResult,
  onRunSampleClose,
  onRunCustomClose,
  onUploadBillPhoto,
}: IntakeTabProps) {
  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [bucketFilter, setBucketFilter] = useState<'ALL' | MatchBucket>('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | FinalInvoiceStatus>(
    'ALL',
  )
  const [showUploadPanel, setShowUploadPanel] = useState(false)
  const [sortExceptionsFirst, setSortExceptionsFirst] = useState(true)
  const [purchaseFileName, setPurchaseFileName] = useState<string | null>(null)
  const [gstr2bFileName, setGstr2bFileName] = useState<string | null>(null)
  const [purchaseRows, setPurchaseRows] = useState<PurchaseInvoiceInput[] | null>(
    null,
  )
  const [gstr2bRows, setGstr2bRows] = useState<GSTR2BEntryInput[] | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(
    null,
  )
  const [focusedInvoiceId, setFocusedInvoiceId] = useState<string | null>(null)

  async function handleBillPhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPhotoError(null)
    try {
      await onUploadBillPhoto(file)
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Unable to process bill photo.',
      )
    }
  }

  async function handleJsonFileChange(
    event: ChangeEvent<HTMLInputElement>,
    target: 'purchase' | 'gstr2b',
  ) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadError(null)

    try {
      const rawText = await file.text()
      const parsed: unknown = JSON.parse(rawText)
      if (!Array.isArray(parsed)) {
        throw new Error(`${file.name} must contain a JSON array of records.`)
      }

      if (target === 'purchase') {
        setPurchaseRows(parsed as PurchaseInvoiceInput[])
        setPurchaseFileName(file.name)
      } else {
        setGstr2bRows(parsed as GSTR2BEntryInput[])
        setGstr2bFileName(file.name)
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to parse uploaded JSON.'
      setUploadError(msg)
      if (target === 'purchase') {
        setPurchaseRows(null)
        setPurchaseFileName(null)
      } else {
        setGstr2bRows(null)
        setGstr2bFileName(null)
      }
    }
  }

  async function handleCustomSubmit() {
    if (!purchaseRows || !gstr2bRows) {
      setUploadError(
        'Upload both purchase_register.json and gstr2b.json before running a custom batch.',
      )
      return
    }
    setUploadError(null)
    await onRunCustomClose(purchaseRows, gstr2bRows)
  }

  const invoices = closeDetail?.invoices ?? []
  const normalizedSearch = searchQuery.trim().toLowerCase()

  const filteredInvoices = invoices
    .filter((record) => {
      if (bucketFilter !== 'ALL' && record.final_bucket !== bucketFilter) {
        return false
      }
      if (statusFilter !== 'ALL' && record.final_status !== statusFilter) {
        return false
      }
      if (!normalizedSearch) return true

      const haystack = [
        record.input.invoice_id,
        record.input.supplier_name,
        record.input.invoice_number,
        record.input.supplier_gstin,
        record.input.line_description,
      ]
        .join(' ')
        .toLowerCase()

      return haystack.includes(normalizedSearch)
    })
    .sort((a, b) => {
      if (!sortExceptionsFirst) {
        return a.input.invoice_id.localeCompare(b.input.invoice_id)
      }
      const rankDelta = getExceptionRank(a) - getExceptionRank(b)
      if (rankDelta !== 0) return rankDelta
      return a.input.invoice_id.localeCompare(b.input.invoice_id)
    })

  const summary = closeDetail?.summary
  const isOfflineMock = isOfflineExecution(summary, summary?.execution_mode)
  const latencyMs = summary?.latency_ms ?? summary?.processing_time_ms
  const llmCalls = summary?.llm_calls_count
  const estimatedCostInr = summary?.estimated_cost_inr
  const estimatedCostLabel = summary
    ? (formatEstimatedCostInr(estimatedCostInr) ??
      formatINR(summary.llm_cost_paise))
    : null

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
        return
      }

      if (event.key === 'Escape' && expandedInvoiceId) {
        event.preventDefault()
        setExpandedInvoiceId(null)
        return
      }

      if (filteredInvoices.length === 0) return

      const target = event.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      if (event.key === 'j' || event.key === 'J' || event.key === 'ArrowDown') {
        event.preventDefault()
        setFocusedInvoiceId((prev) => {
          const idx = filteredInvoices.findIndex(
            (r) => r.input.invoice_id === prev,
          )
          const nextIdx =
            idx === -1 ? 0 : Math.min(filteredInvoices.length - 1, idx + 1)
          const nextId = filteredInvoices[nextIdx].input.invoice_id
          if (expandedInvoiceId) setExpandedInvoiceId(nextId)
          return nextId
        })
      } else if (
        event.key === 'k' ||
        event.key === 'K' ||
        event.key === 'ArrowUp'
      ) {
        event.preventDefault()
        setFocusedInvoiceId((prev) => {
          const idx = filteredInvoices.findIndex(
            (r) => r.input.invoice_id === prev,
          )
          const nextIdx = idx <= 0 ? 0 : idx - 1
          const nextId = filteredInvoices[nextIdx].input.invoice_id
          if (expandedInvoiceId) setExpandedInvoiceId(nextId)
          return nextId
        })
      } else if (event.key === 'Enter' && focusedInvoiceId && tag !== 'BUTTON') {
        const exists = filteredInvoices.some(
          (r) => r.input.invoice_id === focusedInvoiceId,
        )
        if (!exists) return
        event.preventDefault()
        setExpandedInvoiceId((prev) =>
          prev === focusedInvoiceId ? null : focusedInvoiceId,
        )
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [filteredInvoices, focusedInvoiceId, expandedInvoiceId])

  const inspectedIndex = expandedInvoiceId
    ? filteredInvoices.findIndex((r) => r.input.invoice_id === expandedInvoiceId)
    : -1
  const inspectedRecord =
    inspectedIndex >= 0 ? filteredInvoices[inspectedIndex] : null

  return (
    <div className="space-y-4">
      {/* Slim 1-Row Intake Action Header */}
      <section data-tour="intake-runner" className="space-y-3">
        <div className="flex flex-col gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              Monthly GST Close Intake &amp; Reconciliation
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Deterministic integer-paise GST rules + dual audited AI close pipeline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              onChange={(e) => void handleBillPhotoChange(e)}
            />
            <button
              type="button"
              disabled={isLoading || !closeDetail}
              onClick={() => photoInputRef.current?.click()}
              title={
                closeDetail
                  ? 'Upload single PNG or JPEG supplier bill photo'
                  : 'Run or load a close first before uploading a bill photo'
              }
              className="btn-press inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900"
            >
              <Camera className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              Upload Bill
            </button>

            <button
              type="button"
              aria-expanded={showUploadPanel}
              onClick={() => setShowUploadPanel((prev) => !prev)}
              disabled={isLoading}
              className="btn-press inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900"
            >
              <Upload className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              Custom JSON
              {showUploadPanel ? (
                <ChevronUp className="h-3.5 w-3.5 text-zinc-500" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void onRunSampleClose()}
              disabled={isLoading}
              className="btn-press inline-flex items-center gap-1.5 rounded-[4px] bg-[#047857] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              Run Monthly Close
            </button>
          </div>
        </div>

        {/* Collapsible Custom JSON Uploader */}
        {showUploadPanel && (
          <div className="animate-panel-enter rounded-[4px] border border-zinc-200 bg-[#F7F7F5] bg-tech-grid p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block rounded-[4px] border border-dashed border-zinc-300 bg-white p-3.5 text-xs transition-colors hover:border-emerald-700 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-emerald-500">
                <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                  1. Purchase Register JSON
                </span>
                <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">
                  Expected: <code>purchase_register.json</code> (array of{' '}
                  <code>PurchaseInvoiceInput</code>)
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={isLoading}
                  onChange={(e) => void handleJsonFileChange(e, 'purchase')}
                  className="mt-2.5 block w-full text-xs text-zinc-600 file:mr-3 file:rounded-[4px] file:border file:border-zinc-200 file:bg-[#F7F7F5] file:px-3 file:py-1 file:font-medium file:text-zinc-900 hover:file:bg-zinc-200/70 dark:text-zinc-300 dark:file:border-zinc-700 dark:file:bg-zinc-900 dark:file:text-zinc-200"
                />
                {purchaseFileName && purchaseRows && (
                  <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {purchaseFileName} ({purchaseRows.length} invoices)
                  </span>
                )}
              </label>

              <label className="block rounded-[4px] border border-dashed border-zinc-300 bg-white p-3.5 text-xs transition-colors hover:border-emerald-700 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-emerald-500">
                <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                  2. GSTR-2B JSON
                </span>
                <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">
                  Expected: <code>gstr2b.json</code> (array of{' '}
                  <code>GSTR2BEntryInput</code>)
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={isLoading}
                  onChange={(e) => void handleJsonFileChange(e, 'gstr2b')}
                  className="mt-2.5 block w-full text-xs text-zinc-600 file:mr-3 file:rounded-[4px] file:border file:border-zinc-200 file:bg-[#F7F7F5] file:px-3 file:py-1 file:font-medium file:text-zinc-900 hover:file:bg-zinc-200/70 dark:text-zinc-300 dark:file:border-zinc-700 dark:file:bg-zinc-900 dark:file:text-zinc-200"
                />
                {gstr2bFileName && gstr2bRows && (
                  <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {gstr2bFileName} ({gstr2bRows.length} entries)
                  </span>
                )}
              </label>
            </div>

            {uploadError && (
              <div className="mt-3 flex items-center gap-2 rounded-[4px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                disabled={isLoading || !purchaseRows || !gstr2bRows}
                onClick={() => void handleCustomSubmit()}
                className="btn-press inline-flex items-center gap-2 rounded-[4px] bg-[#047857] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Run Custom Batch Close
              </button>
            </div>
          </div>
        )}

        {photoError && (
          <div className="flex items-start gap-2.5 rounded-[4px] border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400" />
            <div>
              <p className="font-semibold">Bill Photo Extraction Error</p>
              <p className="text-xs text-red-800 dark:text-red-200">
                {photoError}
              </p>
            </div>
          </div>
        )}

        {lastBillPhotoResult && (
          <div className="animate-panel-enter rounded-[4px] border border-zinc-200 bg-[#F7F7F5] p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Camera className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
                <span className="text-xs font-bold text-zinc-950 dark:text-zinc-50">
                  Bill Photo Extraction: {lastBillPhotoResult.invoice_number}
                </span>
                <span
                  className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                    lastBillPhotoResult.status === 'AUTO_OK'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300'
                  }`}
                >
                  {lastBillPhotoResult.status}
                </span>
              </div>

              <span className="rounded-[2px] border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-900 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
                Confidence {Math.round(lastBillPhotoResult.confidence * 100)}%
              </span>
            </div>

            <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-[#4B5563] dark:text-slate-400">Supplier</p>
                <p className="font-semibold text-[#111827] dark:text-white">
                  {lastBillPhotoResult.supplier_name}
                </p>
                <p className="font-mono text-[11px] text-[#4B5563] dark:text-slate-300">
                  {lastBillPhotoResult.supplier_gstin} ·{' '}
                  {lastBillPhotoResult.invoice_date}
                </p>
              </div>
              <div>
                <p className="text-[#4B5563] dark:text-slate-400">
                  Extracted Amounts
                </p>
                <p className="font-mono font-bold text-[#111827] tabular-nums dark:text-white">
                  Total {formatINR(lastBillPhotoResult.total_paise)}
                </p>
                <p className="font-mono text-[11px] text-[#4B5563] tabular-nums dark:text-slate-300">
                  Taxable {formatINR(lastBillPhotoResult.taxable_paise)} · CGST{' '}
                  {formatINR(lastBillPhotoResult.cgst_paise)} · SGST{' '}
                  {formatINR(lastBillPhotoResult.sgst_paise)} · IGST{' '}
                  {formatINR(lastBillPhotoResult.igst_paise)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    lastBillPhotoResult.gstin_ok
                      ? 'text-[#065F46] dark:text-emerald-300'
                      : 'text-[#9F1239] dark:text-rose-300'
                  }`}
                >
                  {lastBillPhotoResult.gstin_ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  GSTIN Check
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    lastBillPhotoResult.arithmetic_ok
                      ? 'text-[#065F46] dark:text-emerald-300'
                      : 'text-[#9F1239] dark:text-rose-300'
                  }`}
                >
                  {lastBillPhotoResult.arithmetic_ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  Arithmetic Check
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    lastBillPhotoResult.auditor_agreed
                      ? 'text-[#065F46] dark:text-emerald-300'
                      : 'text-[#92400E] dark:text-amber-300'
                  }`}
                >
                  {lastBillPhotoResult.auditor_agreed ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5" />
                  )}
                  Auditor Gate
                </span>
                {lastBillPhotoResult.status === 'NEEDS_CA_REVIEW' && (
                  <span className="text-[11px] font-semibold text-[#92400E] dark:text-amber-300">
                    Routed to Tab 2 (CA Partner Queue)
                  </span>
                )}
              </div>
            </div>
            {lastBillPhotoResult.notes && (
              <p className="mt-2 text-xs text-[#4B5563] dark:text-slate-300">
                {lastBillPhotoResult.notes}
              </p>
            )}
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239] dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE123C] dark:text-rose-400" />
            <div>
              <p className="font-semibold">Unable to complete close request</p>
              <p className="text-xs text-[#9F1239] dark:text-rose-200">
                {error}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Flat 4-Column Hairline Telemetry Strip */}
      <section
        data-tour="intake-kpis"
        className="grid grid-cols-1 divide-y divide-zinc-200 rounded-[4px] border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 sm:grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-y-0"
      >
        <div className="px-4 py-3.5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Total Invoices
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
            {summary ? <RollingNumber value={summary.total_invoices} /> : '—'}
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
            Eligible ITC{' '}
            <span className="font-semibold text-zinc-900 dark:text-zinc-200">
              {summary ? (
                <RollingNumber
                  value={summary.eligible_itc_paise}
                  format={formatINR}
                />
              ) : (
                '—'
              )}
            </span>
          </p>
        </div>

        <div className="px-4 py-3.5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Auto-Approved
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
            {summary ? (
              <RollingNumber value={summary.auto_approved_count} />
            ) : (
              '—'
            )}
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
            CA Resolved{' '}
            <span className="font-semibold text-zinc-900 dark:text-zinc-200">
              {summary ? (
                <RollingNumber value={summary.ca_resolved_count} />
              ) : (
                '—'
              )}
            </span>
          </p>
        </div>

        <div className="px-4 py-3.5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Paused for CA Review
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[#B45309] tabular-nums dark:text-amber-400">
            {summary ? (
              <RollingNumber value={summary.pending_ca_review_count} />
            ) : (
              '—'
            )}
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
            At-Risk{' '}
            <span className="font-semibold text-[#B91C1C] dark:text-red-400">
              {summary ? (
                <RollingNumber
                  value={summary.at_risk_unmatched_itc_paise}
                  format={formatINR}
                />
              ) : (
                '—'
              )}
            </span>
          </p>
        </div>

        <div className="px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              AI Close Telemetry
            </p>
            {isOfflineMock && (
              <span className="rounded-[2px] border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300">
                Offline Mock Replay
              </span>
            )}
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
            {summary ? formatLatency(latencyMs) : '—'}
          </p>
          <p className="mt-1 font-mono text-[12px] text-zinc-500 tabular-nums dark:text-zinc-400">
            {summary
              ? isOfflineMock
                ? `Mock replay · ${summary.llm_tokens_used.toLocaleString('en-IN')} replay tok`
                : `${llmCalls ?? '—'} LLM calls · ${summary.llm_tokens_used.toLocaleString('en-IN')} tok`
              : '—'}
          </p>
          <p className="mt-0.5 font-mono text-[12px] text-zinc-500 tabular-nums dark:text-zinc-400">
            {summary
              ? isOfflineMock
                ? 'No live LLM spend'
                : `Run cost ${estimatedCostLabel}`
              : '—'}
          </p>
        </div>
      </section>

      {/* Exception-First Swiss Reconciliation Ledger */}
      <section
        data-tour="intake-ledger"
        className="rounded-[4px] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
      >
        <div className="flex flex-col gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-zinc-50">
                Reconciliation Ledger
              </h3>
              <p className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                {filteredInvoices.length} / {invoices.length} rows
                {closeDetail ? ` · ${closeDetail.close_id}` : ''} · J/K + Enter
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSortExceptionsFirst((prev) => !prev)}
              className={`btn-press rounded-[2px] border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                sortExceptionsFirst
                  ? 'border-emerald-700/40 bg-emerald-50 text-[#047857] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
              }`}
            >
              {sortExceptionsFirst ? 'Exceptions first' : 'Order: Invoice ID'}
            </button>
          </div>

          <div className="flex flex-nowrap items-center gap-2 overflow-x-auto">
            <div className="relative shrink-0">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Search invoices"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, vendor..."
                className="w-44 rounded-[4px] border border-zinc-200 bg-white py-1.5 pr-9 pl-8 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-[#047857] focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-emerald-500 xl:w-48"
              />
              <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                ⌘K
              </kbd>
            </div>

            <div className="relative flex shrink-0 items-center">
              <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-400" />
              <select
                aria-label="Filter by match bucket"
                value={bucketFilter}
                onChange={(e) =>
                  setBucketFilter(e.target.value as 'ALL' | MatchBucket)
                }
                className="rounded-[4px] border border-zinc-200 bg-white py-1.5 pr-6 pl-7 text-xs text-zinc-900 focus:border-[#047857] focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="ALL">All Buckets</option>
                {ALL_BUCKETS.map((bucket) => (
                  <option key={bucket} value={bucket}>
                    {MATCH_BUCKET_STYLES[bucket].label}
                  </option>
                ))}
              </select>
            </div>

            <select
              aria-label="Filter by final status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ALL' | FinalInvoiceStatus)
              }
              className="shrink-0 rounded-[4px] border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#047857] focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            >
              <option value="ALL">All Statuses</option>
              {ALL_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {FINAL_STATUS_STYLES[status].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-left text-[13px] dark:divide-zinc-800">
            <thead className="bg-[#F7F7F5] font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
              <tr>
                <th className="px-4 py-2.5">Invoice ID</th>
                <th className="px-4 py-2.5">Supplier</th>
                <th className="px-4 py-2.5">Invoice #</th>
                <th className="px-4 py-2.5 text-right">Total (INR)</th>
                <th className="px-4 py-2.5">Bucket</th>
                <th className="px-4 py-2.5">Rule Flags</th>
                <th className="px-4 py-2.5">IMS Action</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-900 dark:bg-zinc-950">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="bg-zinc-50/70 bg-tech-grid px-4 py-10 text-center text-xs text-zinc-500 dark:bg-zinc-900/40 dark:text-zinc-400"
                  >
                    {invoices.length === 0
                      ? 'No close loaded yet. Click "Run Monthly Close" above to run the 20-invoice reconciliation.'
                      : 'No invoices match the selected filters.'}
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((record) => {
                  const bucketStyle = MATCH_BUCKET_STYLES[record.final_bucket]
                  const statusStyle = FINAL_STATUS_STYLES[record.final_status]
                  const imsStyle = IMS_ACTION_STYLES[record.final_ims_action]
                  const isExpanded =
                    expandedInvoiceId === record.input.invoice_id
                  const isFocused =
                    focusedInvoiceId === record.input.invoice_id
                  const isCrimsonException =
                    record.diagnoser.blocked_itc_sec_17_5 ||
                    record.rule_result.rule_flags.includes(
                      'OVER_SINGLE_INVOICE_CAP',
                    ) ||
                    record.final_bucket === 'INVALID_RECORD' ||
                    hasAgentDisagreement(record)
                  const leftStripeClass =
                    record.final_status === 'AUTO_APPROVED'
                      ? 'border-l-2 border-l-transparent'
                      : isCrimsonException
                        ? 'border-l-2 border-l-red-600'
                        : 'border-l-2 border-l-amber-500'
                  const microTags = deriveGstMicroTags(record)

                  return (
                    <Fragment key={record.input.invoice_id}>
                      <tr
                        onClick={() => {
                          setFocusedInvoiceId(record.input.invoice_id)
                          setExpandedInvoiceId(
                            isExpanded ? null : record.input.invoice_id,
                          )
                        }}
                        aria-expanded={isExpanded}
                        className={`cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/70 ${leftStripeClass} ${
                          isExpanded || isFocused
                            ? 'bg-zinc-50 dark:bg-zinc-900/70'
                            : ''
                        }`}
                      >
                        <td className="px-4 py-2.5 font-mono font-semibold whitespace-nowrap text-zinc-950 tabular-nums dark:text-zinc-100">
                          <span className="inline-flex items-center gap-1.5">
                            <ChevronRight
                              className={`h-3.5 w-3.5 transition-transform ${
                                isExpanded
                                  ? 'text-[#047857] dark:text-emerald-400'
                                  : 'text-zinc-400'
                              }`}
                            />
                            {record.input.invoice_id}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-zinc-950 dark:text-zinc-100">
                            {record.input.supplier_name}
                          </div>
                          <div className="font-mono text-[12px] text-zinc-500 tabular-nums dark:text-zinc-400">
                            {record.input.supplier_gstin} ·{' '}
                            {record.input.invoice_date}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 font-mono whitespace-nowrap text-zinc-700 tabular-nums dark:text-zinc-300">
                          {record.input.invoice_number}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold whitespace-nowrap text-zinc-950 tabular-nums dark:text-zinc-100">
                          {formatINR(record.input.total_paise)}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-medium ${bucketStyle.className}`}
                          >
                            {bucketStyle.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {record.rule_result.rule_flags.length === 0 ? (
                              record.diagnoser.blocked_itc_sec_17_5 ? (
                                <span
                                  className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-medium ${RULE_FLAG_STYLES.BLOCKED_ITC_SEC_17_5.className}`}
                                >
                                  {RULE_FLAG_STYLES.BLOCKED_ITC_SEC_17_5.label}
                                </span>
                              ) : (
                                <span className="font-mono text-[11px] text-zinc-400">
                                  —
                                </span>
                              )
                            ) : (
                              record.rule_result.rule_flags.map((flag) => {
                                const flagStyle =
                                  RULE_FLAG_STYLES[flag] ??
                                  EXTRA_RULE_FLAG_STYLES[flag] ?? {
                                    ...DEFAULT_RULE_FLAG_STYLE,
                                    label: flag,
                                  }
                                return (
                                  <span
                                    key={flag}
                                    className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-medium ${flagStyle.className}`}
                                  >
                                    {flagStyle.label}
                                  </span>
                                )
                              })
                            )}
                            {microTags.map((tag) => (
                              <span
                                key={tag.id}
                                className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-medium ${MICRO_TAG_CLASS[tag.tone]}`}
                              >
                                {tag.label}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-medium ${imsStyle.className}`}
                          >
                            {imsStyle.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-medium ${statusStyle.className}`}
                          >
                            {statusStyle.label}
                          </span>
                        </td>
                      </tr>
                    </Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Right-Hand Slide-Over Row Inspector Drawer */}
      {inspectedRecord && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px]"
          onClick={() => setExpandedInvoiceId(null)}
        >
          <aside
            role="dialog"
            aria-label={`Audit trace for ${inspectedRecord.input.invoice_id}`}
            onClick={(e) => e.stopPropagation()}
            className="animate-panel-enter flex h-full w-full max-w-lg flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
          >
            <div className="flex items-center justify-between gap-2 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-[2px] bg-[#0F1211] px-2 py-0.5 font-mono text-xs font-bold text-white dark:bg-zinc-800">
                    {inspectedRecord.input.invoice_id}
                  </span>
                  <h4 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {inspectedRecord.input.supplier_name}
                  </h4>
                </div>
                <p className="mt-1 font-mono text-[12px] text-zinc-500 tabular-nums dark:text-zinc-400">
                  {inspectedRecord.input.supplier_gstin} · Bill{' '}
                  {inspectedRecord.input.invoice_number} ·{' '}
                  {inspectedRecord.input.invoice_date}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={inspectedIndex <= 0}
                  onClick={() => {
                    const prev = filteredInvoices[inspectedIndex - 1]
                    if (prev) {
                      setFocusedInvoiceId(prev.input.invoice_id)
                      setExpandedInvoiceId(prev.input.invoice_id)
                    }
                  }}
                  title="Previous invoice (K)"
                  className="btn-press rounded-[4px] border border-zinc-200 bg-[#F7F7F5] p-1.5 text-zinc-900 hover:bg-zinc-200/70 disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={inspectedIndex >= filteredInvoices.length - 1}
                  onClick={() => {
                    const next = filteredInvoices[inspectedIndex + 1]
                    if (next) {
                      setFocusedInvoiceId(next.input.invoice_id)
                      setExpandedInvoiceId(next.input.invoice_id)
                    }
                  }}
                  title="Next invoice (J)"
                  className="btn-press rounded-[4px] border border-zinc-200 bg-[#F7F7F5] p-1.5 text-zinc-900 hover:bg-zinc-200/70 disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedInvoiceId(null)}
                  aria-label="Close inspector"
                  className="btn-press rounded-[4px] border border-zinc-200 bg-white p-1.5 text-zinc-500 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-[13px]">
              <div className="rounded-[4px] border border-zinc-200 bg-[#F7F7F5] p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Raw Invoice &amp; Tax Split
                  </span>
                  <span className="font-mono text-sm font-bold text-zinc-950 tabular-nums dark:text-zinc-50">
                    {formatINR(inspectedRecord.input.total_paise)}
                  </span>
                </div>
                <p className="mt-2 rounded-[3px] bg-[#0F1211] px-2.5 py-2 font-mono text-[13px] text-zinc-100">
                  {inspectedRecord.input.line_description} (HSN/SAC:{' '}
                  {inspectedRecord.input.hsn_sac_code})
                </p>
                <p className="mt-2 font-mono text-[12px] text-zinc-600 tabular-nums dark:text-zinc-300">
                  Taxable {formatINR(inspectedRecord.input.taxable_paise)} ·
                  CGST {formatINR(inspectedRecord.input.cgst_paise)} · SGST{' '}
                  {formatINR(inspectedRecord.input.sgst_paise)} · IGST{' '}
                  {formatINR(inspectedRecord.input.igst_paise)}
                </p>
              </div>

              <div className="rounded-[4px] border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Agent 1 · Diagnoser ({inspectedRecord.diagnoser.root_cause_group})
                  </p>
                  <span className="rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                    {summary?.agent1_model ?? 'default model'}
                  </span>
                </div>
                <p className="mt-2 rounded-[3px] border border-zinc-200 bg-[#F7F7F5] px-2.5 py-1.5 font-mono text-[13px] text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                  &ldquo;{inspectedRecord.diagnoser.evidence_quote}&rdquo;
                </p>
                <p className="mt-2 leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {inspectedRecord.diagnoser.reasoning}
                </p>
              </div>

              <div className="rounded-[4px] border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Agent 2 · Independent Auditor ({inspectedRecord.auditor.verdict})
                  </p>
                  <span className="rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                    {summary?.agent2_model ?? 'default model'}
                  </span>
                </div>
                <p className="mt-2 leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {inspectedRecord.auditor.auditor_reason}
                </p>
                {inspectedRecord.ca_review_reason && (
                  <p className="mt-2.5 border-l-2 border-amber-600 bg-amber-50/50 px-3 py-2 font-medium text-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
                    CA Escalation: {inspectedRecord.ca_review_reason}
                  </p>
                )}
              </div>

              {inspectedRecord.rule_result.rule_notes.length > 0 && (
                <div className="rounded-[4px] border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Deterministic Rule Notes
                  </p>
                  <ul className="mt-1.5 space-y-1 font-mono text-[12px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {inspectedRecord.rule_result.rule_notes.map((note, idx) => (
                      <li key={idx}>• {note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
