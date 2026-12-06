import {
  buildMockWhatsAppReminder,
  DEFAULT_POLICY,
  MOCK_BILL_READ_RESULT,
  MOCK_CLOSE_DETAIL,
  MOCK_CLOSE_LIST,
  MOCK_EVAL_REPORT,
  MOCK_HEALTH,
  MOCK_RISK_SIMULATIONS,
  MOCK_SUPPLIERS,
} from '../mocks/mockData'
import type {
  BillReadResult,
  CAReviewRequest,
  CloseCreateRequest,
  CloseDetailResponse,
  CloseListItem,
  DemoResetResponse,
  DemoSummary,
  EvalReport,
  HealthResponse,
  PolicyConfig,
  RiskSimulation,
  RiskSimulationRequest,
  SupplierRisk,
  WhatsAppReminder,
} from '../types/api'

export const API_BASE_URL: string =
  import.meta.env.VITE_API_URL || 'http://localhost:8000'

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function extractFastApiError(errBody: unknown, status: number): string {
  if (!errBody || typeof errBody !== 'object') {
    return `Request failed with HTTP ${status}`
  }

  const detail = (errBody as { detail?: unknown }).detail
  if (typeof detail === 'string' && detail.trim()) {
    return detail
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const messages = detail
      .map((item) => {
        if (item && typeof item === 'object' && 'msg' in item) {
          return String((item as { msg: unknown }).msg)
        }
        return ''
      })
      .filter(Boolean)
    if (messages.length > 0) {
      return messages.join('; ')
    }
  }
  return `Request failed with HTTP ${status}`
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    })
  } catch {
    throw new ApiError(
      `Cannot reach FastAPI backend at ${API_BASE_URL}. Ensure uvicorn is running on :8000 or switch to Offline Mock Preview.`,
      0,
    )
  }

  if (!response.ok) {
    let detail = `Request failed with HTTP ${response.status}`
    try {
      const errBody: unknown = await response.json()
      detail = extractFastApiError(errBody, response.status)
    } catch {
      // Keep generic HTTP message if response body is not valid JSON
    }
    throw new ApiError(detail, response.status)
  }

  return (await response.json()) as T
}

function cloneMockClose(detail: CloseDetailResponse): CloseDetailResponse {
  return JSON.parse(JSON.stringify(detail)) as CloseDetailResponse
}

export async function checkHealth(useMock: boolean): Promise<HealthResponse> {
  if (useMock) return { ...MOCK_HEALTH }
  return requestJson<HealthResponse>('/api/health')
}

export const fetchHealth = checkHealth

export async function runSampleClose(
  useMock: boolean,
  policy?: PolicyConfig,
): Promise<CloseDetailResponse> {
  if (useMock) {
    const mock = cloneMockClose(MOCK_CLOSE_DETAIL)
    if (policy) {
      mock.policy = { ...policy }
    }
    return mock
  }

  return requestJson<CloseDetailResponse>('/api/closes/sample', {
    method: 'POST',
    body: JSON.stringify(policy ?? DEFAULT_POLICY),
  })
}

export async function runCustomClose(
  useMock: boolean,
  payload: CloseCreateRequest,
): Promise<CloseDetailResponse> {
  if (useMock) {
    const mock = cloneMockClose(MOCK_CLOSE_DETAIL)
    if (payload.policy) {
      mock.policy = { ...payload.policy }
    }
    return mock
  }

  return requestJson<CloseDetailResponse>('/api/closes', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export const createClose = runCustomClose

export async function listCloses(useMock: boolean): Promise<CloseListItem[]> {
  if (useMock) {
    return MOCK_CLOSE_LIST.map((item) => ({ ...item }))
  }
  return requestJson<CloseListItem[]>('/api/closes')
}

export async function getCloseDetail(
  useMock: boolean,
  closeId: string,
): Promise<CloseDetailResponse> {
  if (useMock) {
    return cloneMockClose(MOCK_CLOSE_DETAIL)
  }
  return requestJson<CloseDetailResponse>(
    `/api/closes/${encodeURIComponent(closeId)}`,
  )
}

export const getClose = getCloseDetail

export async function submitCAReview(
  useMock: boolean,
  closeId: string,
  invoiceId: string,
  payload: CAReviewRequest,
): Promise<CloseDetailResponse> {
  if (useMock) {
    return cloneMockClose(MOCK_CLOSE_DETAIL)
  }
  return requestJson<CloseDetailResponse>(
    `/api/closes/${encodeURIComponent(closeId)}/review/${encodeURIComponent(invoiceId)}`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  )
}

export async function revertAuditLog(
  useMock: boolean,
  closeId: string,
  logId: string,
): Promise<CloseDetailResponse> {
  if (useMock) {
    return cloneMockClose(MOCK_CLOSE_DETAIL)
  }
  return requestJson<CloseDetailResponse>(
    `/api/closes/${encodeURIComponent(closeId)}/revert/${encodeURIComponent(logId)}`,
    {
      method: 'POST',
    },
  )
}

export async function getLatestEval(useMock: boolean): Promise<EvalReport> {
  if (useMock) {
    return { ...MOCK_EVAL_REPORT }
  }
  return requestJson<EvalReport>('/api/evals/latest')
}

export async function getSuppliers(
  useMock: boolean,
  closeId: string,
): Promise<SupplierRisk[]> {
  if (useMock) {
    return MOCK_SUPPLIERS.map((s) => ({ ...s, factors: [...s.factors] }))
  }
  return requestJson<SupplierRisk[]>(
    `/api/closes/${encodeURIComponent(closeId)}/suppliers`,
  )
}

export async function uploadBillPhoto(
  useMock: boolean,
  closeId: string,
  file: File,
): Promise<BillReadResult> {
  if (useMock) {
    const isBlurry = file.name.toLowerCase().includes('blurry')
    return isBlurry
      ? {
          ...MOCK_BILL_READ_RESULT,
          invoice_number: 'PH/2026/BLR',
          confidence: 0.62,
          auditor_agreed: false,
          status: 'NEEDS_CA_REVIEW',
          notes: 'Blurry image detected; printed tax figures require CA review.',
        }
      : { ...MOCK_BILL_READ_RESULT }
  }

  const formData = new FormData()
  formData.append('file', file)

  let response: Response
  try {
    response = await fetch(
      `${API_BASE_URL}/api/closes/${encodeURIComponent(closeId)}/bills/photo`,
      {
        method: 'POST',
        body: formData,
      },
    )
  } catch {
    throw new ApiError(
      `Cannot reach FastAPI backend at ${API_BASE_URL}. Ensure uvicorn is running on :8000.`,
      0,
    )
  }

  if (!response.ok) {
    let detail = `Request failed with HTTP ${response.status}`
    try {
      const errBody: unknown = await response.json()
      detail = extractFastApiError(errBody, response.status)
    } catch {
      // Keep generic message
    }
    throw new ApiError(detail, response.status)
  }

  return (await response.json()) as BillReadResult
}

export async function getWhatsAppReminder(
  useMock: boolean,
  closeId: string,
  gstin: string,
): Promise<WhatsAppReminder> {
  if (useMock) {
    const supplier =
      MOCK_SUPPLIERS.find((s) => s.gstin === gstin) ?? MOCK_SUPPLIERS[0]
    return buildMockWhatsAppReminder(supplier)
  }
  return requestJson<WhatsAppReminder>(
    `/api/closes/${encodeURIComponent(closeId)}/suppliers/${encodeURIComponent(gstin)}/whatsapp`,
  )
}

export async function runRiskSimulation(
  useMock: boolean,
  closeId: string,
  payload: RiskSimulationRequest,
): Promise<RiskSimulation> {
  if (useMock) {
    return { ...MOCK_RISK_SIMULATIONS[payload.claim_mode] }
  }
  return requestJson<RiskSimulation>(
    `/api/closes/${encodeURIComponent(closeId)}/risk-simulation`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  )
}

/**
 * GET /api/demo-summary — canonical landing-page metrics (counts + eval cards).
 */
export async function getDemoSummary(
  useMock: boolean,
): Promise<DemoSummary> {
  if (useMock) {
    const detail = MOCK_CLOSE_DETAIL
    const exceptionBreakdown: Record<string, number> = {}
    for (const record of detail.invoices) {
      const key = record.diagnoser.blocked_itc_sec_17_5
        ? 'sec_17_5_blocked'
        : record.final_status === 'AUTO_APPROVED'
          ? 'exact_clean'
          : record.final_bucket === 'MISSING_IN_2B'
            ? 'missing_in_2b'
            : record.final_bucket === 'PROBABLE_FUZZY_MATCH'
              ? 'fuzzy_match'
              : 'other_ca_review'
      exceptionBreakdown[key] = (exceptionBreakdown[key] ?? 0) + 1
    }
    return {
      client_name: detail.policy.client_name,
      client_gstin: detail.policy.client_gstin,
      filing_period: detail.policy.filing_period,
      canonical_close_id: detail.close_id,
      execution_mode: detail.summary.mock_llm ? 'OFFLINE_MOCK' : 'LIVE_LLM',
      total_bills: detail.summary.total_invoices,
      auto_approved: detail.summary.auto_approved_count,
      paused_for_ca: detail.summary.pending_ca_review_count,
      exception_breakdown: exceptionBreakdown,
      heldout_eval: null,
      canonical_eval: MOCK_EVAL_REPORT as unknown as Record<string, unknown>,
    }
  }
  return requestJson<DemoSummary>('/api/demo-summary')
}

/**
 * POST /api/demo/reset — clears the canonical demo close from SQLite.
 */
export async function resetDemo(
  useMock: boolean,
): Promise<DemoResetResponse> {
  if (useMock) {
    return {
      ok: true,
      canonical_close_id: MOCK_CLOSE_DETAIL.close_id,
      deleted_closes: 0,
    }
  }
  return requestJson<DemoResetResponse>('/api/demo/reset', {
    method: 'POST',
  })
}
