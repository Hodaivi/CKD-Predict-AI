import { API_TIMEOUT_MS } from '../config/api.ts'

export type ApiErrorCode =
  | 'TIMEOUT'
  | 'ABORTED'
  | 'NETWORK_ERROR'
  | 'HTTP_422'
  | 'HTTP_5XX'
  | 'HTTP_ERROR'
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'

export type ApiErrorContext = 'prediction' | 'auth'

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status?: number
  readonly userMessage: string

  constructor(code: ApiErrorCode, userMessage: string, status?: number) {
    super(userMessage)
    this.name = 'ApiError'
    this.code = code
    this.userMessage = userMessage
    this.status = status
  }
}

export interface RequestJsonOptions {
  method: 'GET' | 'POST' | 'DELETE'
  body?: unknown
  authToken?: string | null
  timeoutMs?: number
  signal?: AbortSignal
  fetchImpl?: typeof fetch
  errorContext?: ApiErrorContext
}

function isAuthEndpointUrl(url: string): boolean {
  try {
    const pathname = new URL(url, 'http://localhost').pathname
    return /^\/auth(\/|$)/.test(pathname)
  } catch {
    return /\/auth(\/|$)/.test(url)
  }
}

async function extractServerDetail(response: Response): Promise<string | null> {
  try {
    const errBody = (await response.json()) as { detail?: unknown }
    if (typeof errBody?.detail === 'string' && errBody.detail.trim() !== '') {
      return errBody.detail.trim()
    }
    if (Array.isArray(errBody?.detail) && errBody.detail.length > 0) {
      const first = errBody.detail[0] as { msg?: unknown; loc?: unknown }
      if (typeof first?.msg === 'string' && first.msg.trim() !== '') {
        return first.msg.trim()
      }
    }
  } catch {
    // Response lỗi không phải JSON hợp lệ
  }
  return null
}

export async function requestJson<T = unknown>(
  url: string,
  options: RequestJsonOptions
): Promise<T> {
  const fetchFn = options.fetchImpl ?? fetch
  const timeoutMs = options.timeoutMs ?? API_TIMEOUT_MS
  const isAuthContext = options.errorContext === 'auth' || isAuthEndpointUrl(url)

  if (options.signal?.aborted) {
    throw new ApiError(
      'ABORTED',
      isAuthContext
        ? 'Yêu cầu xác thực tài khoản đã được hủy.'
        : 'Yêu cầu phân tích đã được hủy theo thao tác của bạn.'
    )
  }

  const controller = new AbortController()
  let abortedByCaller = false
  let timedOut = false

  const onCallerAbort = () => {
    abortedByCaller = true
    controller.abort()
  }

  if (options.signal) {
    options.signal.addEventListener('abort', onCallerAbort, { once: true })
  }

  const timerId = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    const fetchInit: RequestInit = {
      method: options.method,
      signal: controller.signal,
    }

    const headers: Record<string, string> = {}
    if (options.method === 'POST') {
      headers['Content-Type'] = 'application/json'
      fetchInit.body = JSON.stringify(options.body)
    }
    if (options.authToken && options.authToken.trim() !== '') {
      headers.Authorization = `Bearer ${options.authToken.trim()}`
    }
    if (Object.keys(headers).length > 0) {
      fetchInit.headers = headers
    }

    const response = await fetchFn(url, fetchInit)

    if (!response.ok) {
      const serverDetail = await extractServerDetail(response)

      if (response.status === 422) {
        if (isAuthContext) {
          throw new ApiError(
            'HTTP_422',
            serverDetail ??
              'Thông tin bạn nhập chưa đúng định dạng (ví dụ: email, mã OTP 6 chữ số hoặc mật khẩu tối thiểu 6 ký tự). Vui lòng kiểm tra lại.',
            422
          )
        }
        throw new ApiError(
          'HTTP_422',
          'Một số thông số bạn vừa nhập chưa nằm trong giới hạn cho phép. Vui lòng kiểm tra lại.',
          422
        )
      }

      if (response.status >= 500) {
        const fallback5xx = isAuthContext
          ? 'Không thể gửi email hoặc xử lý yêu cầu tài khoản lúc này. Vui lòng kiểm tra lại cấu hình máy chủ gửi thư hoặc thử lại sau.'
          : 'Hệ thống phân tích đang tạm bận hoặc chưa sẵn sàng. Thông tin bạn đã nhập vẫn được giữ trên màn hình để thử lại.'
        throw new ApiError('HTTP_5XX', serverDetail ?? fallback5xx, response.status)
      }

      throw new ApiError(
        'HTTP_ERROR',
        serverDetail ??
          'Không thể hoàn tất yêu cầu lúc này. Vui lòng kiểm tra lại thông tin và thử lại.',
        response.status
      )
    }

    try {
      const parsed: unknown = await response.json()
      return parsed as T
    } catch {
      throw new ApiError(
        'INVALID_JSON',
        isAuthContext
          ? 'Phản hồi từ máy chủ tài khoản chưa đúng định dạng. Vui lòng thử lại.'
          : 'Dữ liệu trả về chưa đúng định dạng mong muốn. Vui lòng thử lại.',
        response.status
      )
    }
  } catch (err) {
    if (err instanceof ApiError) {
      throw err
    }

    if (timedOut) {
      throw new ApiError(
        'TIMEOUT',
        isAuthContext
          ? 'Máy chủ phản hồi quá lâu khi xử lý tài khoản hoặc gửi email. Vui lòng thử lại sau ít giây.'
          : 'Hệ thống phản hồi chậm hơn bình thường. Thông tin của bạn vẫn được giữ trên màn hình để thử lại.'
      )
    }

    if (abortedByCaller || options.signal?.aborted) {
      throw new ApiError(
        'ABORTED',
        isAuthContext ? 'Bạn đã dừng thao tác xác thực.' : 'Bạn đã dừng thao tác phân tích.'
      )
    }

    throw new ApiError(
      'NETWORK_ERROR',
      isAuthContext
        ? 'Không thể kết nối tới máy chủ xác thực trên thiết bị (cổng 8000). Vui lòng kiểm tra Backend đang chạy và thử lại.'
        : 'Không thể kết nối tới hệ thống phân tích trên thiết bị. Vui lòng kiểm tra lại kết nối và thử lại.'
    )
  } finally {
    clearTimeout(timerId)
    if (options.signal) {
      options.signal.removeEventListener('abort', onCallerAbort)
    }
  }
}
