import {
  DEFAULT_POLICY,
  MOCK_CLOSE_DETAIL,
  MOCK_CLOSE_LIST,
  MOCK_EVAL_REPORT,
  MOCK_HEALTH,
} from '../mocks/mockData'
import type {
  CAReviewRequest,
  CloseCreateRequest,
  CloseDetailResponse,
  CloseListItem,
  EvalReport,
  HealthResponse,
  PolicyConfig,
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
