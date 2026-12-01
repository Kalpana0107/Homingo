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

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  })

  if (!response.ok) {
    let detail = `Request failed with HTTP ${response.status}`
    try {
      const errBody = (await response.json()) as { detail?: unknown }
      if (typeof errBody?.detail === 'string' && errBody.detail.trim()) {
        detail = errBody.detail
      }
    } catch {
      // Keep generic HTTP message if body is not JSON
    }
    throw new ApiError(detail, response.status)
  }

  return (await response.json()) as T
}

function cloneMockClose(detail: CloseDetailResponse): CloseDetailResponse {
  return JSON.parse(JSON.stringify(detail)) as CloseDetailResponse
}

export async function fetchHealth(useMock: boolean): Promise<HealthResponse> {
  if (useMock) return { ...MOCK_HEALTH }
  return requestJson<HealthResponse>('/api/health')
}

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

export async function createClose(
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

export async function listCloses(useMock: boolean): Promise<CloseListItem[]> {
  if (useMock) {
    return MOCK_CLOSE_LIST.map((item) => ({ ...item }))
  }
  return requestJson<CloseListItem[]>('/api/closes')
}

export async function getClose(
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

