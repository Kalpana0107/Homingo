import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  FileSpreadsheet,
  Filter,
  Loader2,
  Play,
  Search,
  Upload,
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
  formatDurationMs,
  formatINR,
  IMS_ACTION_STYLES,
  MATCH_BUCKET_STYLES,
  RULE_FLAG_STYLES,
} from '../utils/formatters'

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
  const [searchQuery, setSearchQuery] = useState('')
  const [bucketFilter, setBucketFilter] = useState<'ALL' | MatchBucket>('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | FinalInvoiceStatus>(
    'ALL',
  )
  const [showUploadPanel, setShowUploadPanel] = useState(false)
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

  const filteredInvoices = invoices.filter((record) => {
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

  const summary = closeDetail?.summary

  useEffect(() => {
    if (filteredInvoices.length === 0) return

    function handleKeyDown(event: KeyboardEvent) {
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
          return filteredInvoices[nextIdx].input.invoice_id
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
          return filteredInvoices[nextIdx].input.invoice_id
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
  }, [filteredInvoices, focusedInvoiceId])

  return (
    <div className="space-y-6">
      {/* Intake Control Card */}
      <section
        data-tour="intake-runner"
        className="rounded-xl border border-[#DDD9CE] bg-white p-5 dark:border-slate-800 dark:bg-[#101822]"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#111827] dark:text-white">
              Monthly GST Close Intake &amp; Automated Reconciliation
            </h2>
            <p className="mt-1 text-sm text-[#4B5563] dark:text-slate-300">
              Runs deterministic GSTIN, state tax-split, arithmetic &amp; policy
              cap rules followed by the 2-agent Diagnoser &amp; Auditor
              pipeline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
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
              className="btn-press inline-flex items-center gap-2 rounded-lg border border-[#D6D1C4] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#EFECE4] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]"
            >
              <Camera className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
              Upload Bill Photo
            </button>

            <button
              type="button"
              aria-expanded={showUploadPanel}
              onClick={() => setShowUploadPanel((prev) => !prev)}
              disabled={isLoading}
              className="btn-press inline-flex items-center gap-2 rounded-lg border border-[#D6D1C4] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#EFECE4] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]"
            >
              <Upload className="h-4 w-4 text-[#4B5563] dark:text-slate-300" />
              Custom JSON Upload
              {showUploadPanel ? (
                <ChevronUp className="h-4 w-4 text-[#4B5563] dark:text-slate-300" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#4B5563] dark:text-slate-300" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void onRunSampleClose()}
              disabled={isLoading}
              className="btn-press inline-flex items-center gap-2 rounded-lg bg-[#047857] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-[#059669]"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
              Run Monthly Close (Sample 20-Invoice SMB Batch)
            </button>
          </div>
        </div>

        {/* Collapsible Custom JSON Uploader */}
        {showUploadPanel && (
          <div className="animate-panel-enter mt-5 rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-4 dark:border-slate-800 dark:bg-[#0B1219]">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block rounded-lg border border-dashed border-[#C7C1B2] bg-white p-3.5 text-sm transition-colors duration-150 hover:border-[#047857] dark:border-slate-700 dark:bg-[#101822] dark:hover:border-emerald-500">
                <span className="font-semibold text-[#111827] dark:text-white">
                  1. Purchase Register JSON
                </span>
                <span className="mt-0.5 block text-xs text-[#4B5563] dark:text-slate-300">
                  Expected: <code>purchase_register.json</code> (array of{' '}
                  <code>PurchaseInvoiceInput</code>)
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={isLoading}
                  onChange={(e) => void handleJsonFileChange(e, 'purchase')}
                  className="mt-2.5 block w-full text-xs text-[#4B5563] file:mr-3 file:rounded-md file:border file:border-[#DDD9CE] file:bg-[#F7F5F0] file:px-3 file:py-1.5 file:font-medium file:text-[#111827] hover:file:bg-[#EFECE4] dark:text-slate-300 dark:file:border-slate-700 dark:file:bg-[#141F2D] dark:file:text-slate-200 dark:hover:file:bg-[#1C2A3B]"
                />
                {purchaseFileName && purchaseRows && (
                  <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#065F46] dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {purchaseFileName} ({purchaseRows.length} invoices)
                  </span>
                )}
              </label>

              <label className="block rounded-lg border border-dashed border-[#C7C1B2] bg-white p-3.5 text-sm transition-colors duration-150 hover:border-[#047857] dark:border-slate-700 dark:bg-[#101822] dark:hover:border-emerald-500">
                <span className="font-semibold text-[#111827] dark:text-white">
                  2. GSTR-2B JSON
                </span>
                <span className="mt-0.5 block text-xs text-[#4B5563] dark:text-slate-300">
                  Expected: <code>gstr2b.json</code> (array of{' '}
                  <code>GSTR2BEntryInput</code>)
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={isLoading}
                  onChange={(e) => void handleJsonFileChange(e, 'gstr2b')}
                  className="mt-2.5 block w-full text-xs text-[#4B5563] file:mr-3 file:rounded-md file:border file:border-[#DDD9CE] file:bg-[#F7F5F0] file:px-3 file:py-1.5 file:font-medium file:text-[#111827] hover:file:bg-[#EFECE4] dark:text-slate-300 dark:file:border-slate-700 dark:file:bg-[#141F2D] dark:file:text-slate-200 dark:hover:file:bg-[#1C2A3B]"
                />
                {gstr2bFileName && gstr2bRows && (
                  <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#065F46] dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {gstr2bFileName} ({gstr2bRows.length} entries)
                  </span>
                )}
              </label>
            </div>

            {uploadError && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#9F1239] dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                disabled={isLoading || !purchaseRows || !gstr2bRows}
                onClick={() => void handleCustomSubmit()}
                className="btn-press inline-flex items-center gap-2 rounded-lg bg-[#047857] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#059669]"
              >
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Run Custom Batch Close
              </button>
            </div>
          </div>
        )}

        {photoError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239] dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE123C] dark:text-rose-400" />
            <div>
              <p className="font-semibold">Bill Photo Extraction Error</p>
              <p className="text-xs text-[#9F1239] dark:text-rose-200">
                {photoError}
              </p>
            </div>
          </div>
        )}

        {lastBillPhotoResult && (
          <div className="animate-panel-enter mt-4 rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-4 dark:border-slate-800 dark:bg-[#0B1219]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Camera className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
                <span className="text-sm font-bold text-[#111827] dark:text-white">
                  Bill Photo Extraction: {lastBillPhotoResult.invoice_number}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    lastBillPhotoResult.status === 'AUTO_OK'
                      ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300'
                  }`}
                >
                  {lastBillPhotoResult.status}
                </span>
              </div>

              <span className="rounded-md border border-[#DDD9CE] bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-[#111827] tabular-nums dark:border-slate-700 dark:bg-[#101822] dark:text-slate-200">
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

      {/* 4 KPI Cards */}
      <section
        data-tour="intake-kpis"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-[#DDD9CE] bg-white p-4 dark:border-slate-800 dark:bg-[#101822]">
          <div className="flex items-center justify-between text-xs font-semibold text-[#4B5563] dark:text-slate-300">
            <span>Total Invoices</span>
            <FileSpreadsheet className="h-4 w-4 text-[#4B5563] dark:text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#111827] tabular-nums dark:text-white">
            {summary ? <RollingNumber value={summary.total_invoices} /> : '—'}
          </p>
          <p className="mt-1 text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
            Eligible ITC:{' '}
            <span className="font-mono font-semibold text-[#111827] dark:text-white">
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

        <div className="rounded-xl border border-[#A7F3D0] bg-white p-4 dark:border-emerald-800/80 dark:bg-[#101822]">
          <div className="flex items-center justify-between text-xs font-semibold text-[#065F46] dark:text-emerald-300">
            <span>Auto-Approved (Straight-Through)</span>
            <CheckCircle2 className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#047857] tabular-nums dark:text-emerald-400">
            {summary ? (
              <RollingNumber value={summary.auto_approved_count} />
            ) : (
              '—'
            )}
          </p>
          <p className="mt-1 text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
            CA Resolved:{' '}
            <span className="font-mono font-semibold text-[#111827] dark:text-white">
              {summary ? (
                <RollingNumber value={summary.ca_resolved_count} />
              ) : (
                '—'
              )}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-[#FDE68A] bg-white p-4 dark:border-amber-800/80 dark:bg-[#101822]">
          <div className="flex items-center justify-between text-xs font-semibold text-[#92400E] dark:text-amber-300">
            <span>Paused for CA Review</span>
            <AlertCircle className="h-4 w-4 text-[#B45309] dark:text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#B45309] tabular-nums dark:text-amber-400">
            {summary ? (
              <RollingNumber value={summary.pending_ca_review_count} />
            ) : (
              '—'
            )}
          </p>
          <p className="mt-1 text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
            At-Risk ITC:{' '}
            <span className="font-mono font-semibold text-[#9F1239] dark:text-rose-300">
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

        <div className="rounded-xl border border-[#DDD9CE] bg-white p-4 dark:border-slate-800 dark:bg-[#101822]">
          <div className="flex items-center justify-between text-xs font-semibold text-[#4B5563] dark:text-slate-300">
            <span>Runtime &amp; AI Cost (₹)</span>
            <Clock className="h-4 w-4 text-[#4B5563] dark:text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#111827] tabular-nums dark:text-white">
            {summary ? (
              <RollingNumber value={summary.llm_cost_paise} format={formatINR} />
            ) : (
              '—'
            )}
          </p>
          <p className="mt-1 font-mono text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
            {summary
              ? `${formatDurationMs(summary.processing_time_ms)} · ${summary.llm_tokens_used.toLocaleString('en-IN')} tok${summary.mock_llm ? ' (Mock LLM)' : ''}`
              : '—'}
          </p>
        </div>
      </section>

      {/* Filterable Invoice Table */}
      <section
        data-tour="intake-ledger"
        className="rounded-xl border border-[#DDD9CE] bg-white dark:border-slate-800 dark:bg-[#101822]"
      >
        <div className="flex flex-col gap-3 border-b border-[#DDD9CE] px-5 py-4 dark:border-slate-800 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#111827] dark:text-white">
              Reconciliation Ledger
            </h3>
            <p className="text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
              Showing {filteredInvoices.length} of {invoices.length} invoices
              {closeDetail ? ` · Close ${closeDetail.close_id}` : ''} · Click
              any row or use{' '}
              <kbd className="rounded border border-[#D6D1C4] bg-[#F7F5F0] px-1 py-0.5 font-mono text-[10px] font-semibold text-[#111827] dark:border-slate-700 dark:bg-[#0B1219] dark:text-slate-200">
                J/K
              </kbd>{' '}
              +{' '}
              <kbd className="rounded border border-[#D6D1C4] bg-[#F7F5F0] px-1 py-0.5 font-mono text-[10px] font-semibold text-[#111827] dark:border-slate-700 dark:bg-[#0B1219] dark:text-slate-200">
                Enter
              </kbd>{' '}
              to inspect Agent 1 &amp; Agent 2 trace
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#4B5563] dark:text-slate-400" />
              <input
                type="text"
                aria-label="Search invoices"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, supplier, invoice #..."
                className="w-56 rounded-lg border border-[#D6D1C4] bg-white py-1.5 pr-3 pl-8 text-xs text-[#111827] placeholder:text-[#6B7280] focus:border-[#047857] focus:outline-none dark:border-slate-700 dark:bg-[#0B1219] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500"
              />
            </div>

            <div className="relative flex items-center">
              <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#4B5563] dark:text-slate-400" />
              <select
                aria-label="Filter by match bucket"
                value={bucketFilter}
                onChange={(e) =>
                  setBucketFilter(e.target.value as 'ALL' | MatchBucket)
                }
                className="rounded-lg border border-[#D6D1C4] bg-white py-1.5 pr-7 pl-7 text-xs text-[#111827] focus:border-[#047857] focus:outline-none dark:border-slate-700 dark:bg-[#0B1219] dark:text-slate-100 dark:focus:border-emerald-500"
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
              className="rounded-lg border border-[#D6D1C4] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#047857] focus:outline-none dark:border-slate-700 dark:bg-[#0B1219] dark:text-slate-100 dark:focus:border-emerald-500"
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
          <table className="min-w-full divide-y divide-[#DDD9CE] text-left text-xs dark:divide-slate-800">
            <thead className="bg-[#EFECE4] text-[11px] font-semibold text-[#111827] dark:bg-[#141F2D] dark:text-slate-200">
              <tr>
                <th className="px-4 py-3">Invoice ID</th>
                <th className="px-4 py-3">Supplier Name</th>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3 text-right">Total (INR)</th>
                <th className="px-4 py-3">Final Bucket</th>
                <th className="px-4 py-3">Rule Flags</th>
                <th className="px-4 py-3">IMS Action</th>
                <th className="px-4 py-3">Final Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4] bg-white dark:divide-slate-800/80 dark:bg-[#101822]">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-sm text-[#4B5563] dark:text-slate-300"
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
                        className={`cursor-pointer transition-colors duration-150 hover:bg-[#F7F5F0] dark:hover:bg-[#162130] ${
                          isExpanded || isFocused
                            ? 'bg-[#F7F5F0] dark:bg-[#162130]'
                            : ''
                        } ${
                          isFocused
                            ? 'shadow-[inset_3px_0_0_0_#047857] dark:shadow-[inset_3px_0_0_0_#34d399]'
                            : ''
                        }`}
                      >
                        <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap text-[#111827] tabular-nums dark:text-white">
                          <span className="inline-flex items-center gap-1.5">
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 text-[#4B5563] dark:text-slate-400" />
                            )}
                            {record.input.invoice_id}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#111827] dark:text-white">
                            {record.input.supplier_name}
                          </div>
                          <div className="font-mono text-[11px] text-[#4B5563] tabular-nums dark:text-slate-300">
                            {record.input.supplier_gstin} ·{' '}
                            {record.input.invoice_date}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono whitespace-nowrap text-[#111827] tabular-nums dark:text-slate-200">
                          {record.input.invoice_number}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold whitespace-nowrap text-[#111827] tabular-nums dark:text-white">
                          {formatINR(record.input.total_paise)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${bucketStyle.className}`}
                          >
                            {bucketStyle.label}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {record.rule_result.rule_flags.length === 0 ? (
                              record.diagnoser.blocked_itc_sec_17_5 ? (
                                <span
                                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${RULE_FLAG_STYLES.BLOCKED_ITC_SEC_17_5.className}`}
                                >
                                  {RULE_FLAG_STYLES.BLOCKED_ITC_SEC_17_5.label}
                                </span>
                              ) : (
                                <span className="text-[#4B5563] dark:text-slate-400">
                                  None
                                </span>
                              )
                            ) : (
                              record.rule_result.rule_flags.map((flag) => {
                                const flagStyle = RULE_FLAG_STYLES[flag]
                                return (
                                  <span
                                    key={flag}
                                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${flagStyle.className}`}
                                  >
                                    {flagStyle.label}
                                  </span>
                                )
                              })
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${imsStyle.className}`}
                          >
                            {imsStyle.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle.className}`}
                          >
                            {statusStyle.label}
                          </span>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[#F7F5F0] dark:bg-[#0B1219]">
                          <td colSpan={8} className="px-5 py-4">
                            <div className="animate-panel-enter grid gap-4 rounded-xl border border-[#DDD9CE] bg-white p-4 text-xs text-[#111827] dark:border-slate-800 dark:bg-[#101822] dark:text-slate-100 md:grid-cols-3">
                              <div>
                                <p className="font-bold text-[#111827] dark:text-white">
                                  Invoice Tax Breakdown
                                </p>
                                <p className="mt-1 text-[#4B5563] dark:text-slate-300">
                                  {record.input.line_description} (HSN/SAC:{' '}
                                  <span className="font-mono">
                                    {record.input.hsn_sac_code}
                                  </span>
                                  )
                                </p>
                                <p className="mt-1.5 font-mono text-[11px] text-[#4B5563] tabular-nums dark:text-slate-300">
                                  Taxable:{' '}
                                  {formatINR(record.input.taxable_paise)} ·
                                  CGST: {formatINR(record.input.cgst_paise)} ·
                                  SGST: {formatINR(record.input.sgst_paise)} ·
                                  IGST: {formatINR(record.input.igst_paise)}
                                </p>
                              </div>
                              <div>
                                <p className="font-bold text-[#111827] dark:text-white">
                                  Agent 1 · Diagnoser (
                                  <span className="font-mono text-[#1E40AF] dark:text-sky-300">
                                    {record.diagnoser.root_cause_group}
                                  </span>
                                  )
                                </p>
                                <p className="mt-1 leading-relaxed text-[#4B5563] dark:text-slate-300">
                                  {record.diagnoser.reasoning}
                                </p>
                              </div>
                              <div>
                                <p className="font-bold text-[#111827] dark:text-white">
                                  Agent 2 · Auditor (
                                  <span className="font-mono text-[#065F46] dark:text-emerald-300">
                                    {record.auditor.verdict}
                                  </span>
                                  )
                                </p>
                                <p className="mt-1 leading-relaxed text-[#4B5563] dark:text-slate-300">
                                  {record.auditor.auditor_reason}
                                </p>
                                {record.ca_review_reason && (
                                  <p className="mt-1.5 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 font-medium text-[#92400E] dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300">
                                    CA Escalation: {record.ca_review_reason}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
