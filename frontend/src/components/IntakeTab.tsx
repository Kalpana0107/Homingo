import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileSpreadsheet,
  Filter,
  Loader2,
  Play,
  Search,
  Upload,
} from 'lucide-react'
import { Fragment, useState, type ChangeEvent } from 'react'
import type {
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
  onRunSampleClose: () => Promise<void>
  onRunCustomClose: (
    purchaseRegister: PurchaseInvoiceInput[],
    gstr2b: GSTR2BEntryInput[],
  ) => Promise<void>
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
  onRunSampleClose,
  onRunCustomClose,
}: IntakeTabProps) {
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
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(
    null,
  )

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

  return (
    <div className="space-y-6">
      {/* Intake Control Card */}
      <section
        data-tour="intake-runner"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Monthly GST Close Intake &amp; Automated Reconciliation
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Runs deterministic GSTIN, state tax-split, arithmetic &amp; policy
              cap rules followed by the 2-agent Diagnoser &amp; Auditor
              pipeline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowUploadPanel((prev) => !prev)}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Upload className="h-4 w-4 text-slate-500" />
              Custom JSON Upload
              {showUploadPanel ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void onRunSampleClose()}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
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
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block rounded-lg border border-dashed border-slate-300 bg-white p-3.5 text-sm transition hover:border-slate-400">
                <span className="font-medium text-slate-800">
                  1. Purchase Register JSON
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  Expected: <code>purchase_register.json</code> (array of{' '}
                  <code>PurchaseInvoiceInput</code>)
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={isLoading}
                  onChange={(e) => void handleJsonFileChange(e, 'purchase')}
                  className="mt-2.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                />
                {purchaseFileName && purchaseRows && (
                  <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {purchaseFileName} ({purchaseRows.length} invoices)
                  </span>
                )}
              </label>

              <label className="block rounded-lg border border-dashed border-slate-300 bg-white p-3.5 text-sm transition hover:border-slate-400">
                <span className="font-medium text-slate-800">
                  2. GSTR-2B JSON
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  Expected: <code>gstr2b.json</code> (array of{' '}
                  <code>GSTR2BEntryInput</code>)
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={isLoading}
                  onChange={(e) => void handleJsonFileChange(e, 'gstr2b')}
                  className="mt-2.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                />
                {gstr2bFileName && gstr2bRows && (
                  <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {gstr2bFileName} ({gstr2bRows.length} entries)
                  </span>
                )}
              </label>
            </div>

            {uploadError && (
              <div className="mt-3 flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                disabled={isLoading || !purchaseRows || !gstr2bRows}
                onClick={() => void handleCustomSubmit()}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Run Custom Batch Close
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="font-medium">Unable to complete close request</p>
              <p className="text-xs text-rose-700">{error}</p>
            </div>
          </div>
        )}
      </section>

      {/* 4 KPI Cards */}
      <section
        data-tour="intake-kpis"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Invoices</span>
            <FileSpreadsheet className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {summary ? summary.total_invoices : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Eligible ITC:{' '}
            <span className="font-medium text-slate-700">
              {summary ? formatINR(summary.eligible_itc_paise) : '—'}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Auto-Approved (Straight-Through)</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-emerald-700">
            {summary ? summary.auto_approved_count : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            CA Resolved:{' '}
            <span className="font-medium text-slate-700">
              {summary ? summary.ca_resolved_count : '—'}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Paused for CA Review</span>
            <AlertCircle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-amber-700">
            {summary ? summary.pending_ca_review_count : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            At-Risk ITC:{' '}
            <span className="font-medium text-rose-700">
              {summary ? formatINR(summary.at_risk_unmatched_itc_paise) : '—'}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Runtime &amp; AI Cost (₹)</span>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {summary ? formatINR(summary.llm_cost_paise) : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary
              ? `${formatDurationMs(summary.processing_time_ms)} · ${summary.llm_tokens_used.toLocaleString('en-IN')} tok${summary.mock_llm ? ' (Mock LLM)' : ''}`
              : '—'}
          </p>
        </div>
      </section>

      {/* Filterable Invoice Table */}
      <section
        data-tour="intake-ledger"
        className="rounded-xl border border-slate-200 bg-white shadow-xs"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Reconciliation Ledger
            </h3>
            <p className="text-xs text-slate-500">
              Showing {filteredInvoices.length} of {invoices.length} invoices
              {closeDetail ? ` · Close ${closeDetail.close_id}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, supplier, invoice #..."
                className="w-56 rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none"
              />
            </div>

            <div className="relative flex items-center">
              <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Filter by match bucket"
                value={bucketFilter}
                onChange={(e) =>
                  setBucketFilter(e.target.value as 'ALL' | MatchBucket)
                }
                className="rounded-lg border border-slate-300 bg-white py-1.5 pr-7 pl-7 text-xs text-slate-700 focus:border-slate-500 focus:outline-none"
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
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-500 focus:outline-none"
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
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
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
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    {invoices.length === 0
                      ? 'No close loaded yet. Click "Run Monthly Close" to begin.'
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

                  return (
                    <Fragment key={record.input.invoice_id}>
                      <tr
                        onClick={() =>
                          setExpandedInvoiceId(
                            isExpanded ? null : record.input.invoice_id,
                          )
                        }
                        className="cursor-pointer transition hover:bg-slate-50"
                      >
                        <td className="px-4 py-3 font-mono font-medium whitespace-nowrap text-slate-900">
                          {record.input.invoice_id}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {record.input.supplier_name}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {record.input.supplier_gstin} ·{' '}
                            {record.input.invoice_date}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono whitespace-nowrap text-slate-700">
                          {record.input.invoice_number}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-medium whitespace-nowrap text-slate-900">
                          {formatINR(record.input.total_paise)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${bucketStyle.className}`}
                          >
                            {bucketStyle.label}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {record.rule_result.rule_flags.length === 0 ? (
                              record.diagnoser.blocked_itc_sec_17_5 ? (
                                <span
                                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${RULE_FLAG_STYLES.BLOCKED_ITC_SEC_17_5.className}`}
                                >
                                  {RULE_FLAG_STYLES.BLOCKED_ITC_SEC_17_5.label}
                                </span>
                              ) : (
                                <span className="text-slate-400">None</span>
                              )
                            ) : (
                              record.rule_result.rule_flags.map((flag) => {
                                const flagStyle = RULE_FLAG_STYLES[flag]
                                return (
                                  <span
                                    key={flag}
                                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${flagStyle.className}`}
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
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${imsStyle.className}`}
                          >
                            {imsStyle.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyle.className}`}
                          >
                            {statusStyle.label}
                          </span>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={8} className="px-5 py-3.5">
                            <div className="grid gap-3 text-xs text-slate-700 md:grid-cols-3">
                              <div>
                                <p className="font-semibold text-slate-900">
                                  Invoice Tax Breakdown
                                </p>
                                <p className="mt-1 text-slate-600">
                                  {record.input.line_description} (HSN/SAC:{' '}
                                  {record.input.hsn_sac_code})
                                </p>
                                <p className="mt-1 font-mono text-[11px] text-slate-600">
                                  Taxable: {formatINR(record.input.taxable_paise)}{' '}
                                  · CGST: {formatINR(record.input.cgst_paise)} ·
                                  SGST: {formatINR(record.input.sgst_paise)} ·
                                  IGST: {formatINR(record.input.igst_paise)}
                                </p>
                              </div>
                              <div>
                                <p className="font-semibold text-slate-900">
                                  Agent 1 · Diagnoser (
                                  {record.diagnoser.root_cause_group})
                                </p>
                                <p className="mt-1 text-slate-600">
                                  {record.diagnoser.reasoning}
                                </p>
                              </div>
                              <div>
                                <p className="font-semibold text-slate-900">
                                  Agent 2 · Auditor ({record.auditor.verdict})
                                </p>
                                <p className="mt-1 text-slate-600">
                                  {record.auditor.auditor_reason}
                                </p>
                                {record.ca_review_reason && (
                                  <p className="mt-1 font-medium text-amber-800">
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
