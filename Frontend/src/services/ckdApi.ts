import {
  API_BASE_URL,
  API_ENDPOINTS,
  EXPECTED_DECISION_THRESHOLD,
} from '../config/api.ts'
import { CKD_FEATURE_ORDER } from '../config/assessmentFields.ts'
import type {
  AuthLoginPayload,
  AuthRegisterPayload,
  AuthResponse,
  ChatRequestPayload,
  ChatResponse,
  CkdPredictPayload,
  CkdPredictResponse,
  FactorContribution,
  ForgotPasswordPayload,
  ForgotPasswordResponse,
  GoogleAuthPayload,
  HealthCheckResponse,
  HistoryCreatePayload,
  HistoryDeleteResponse,
  HistoryListResponse,
  HistoryRecord,
  LogoutResponse,
  QuickScreeningPayload,
  QuickScreeningResponse,
  ResetPasswordPayload,
  ResetPasswordResponse,
  UserPublic,
} from '../types/ckd.ts'
import { ApiError, requestJson } from './apiClient.ts'

export interface ApiCallOptions {
  baseUrl?: string
  authToken?: string | null
  timeoutMs?: number
  signal?: AbortSignal
  fetchImpl?: typeof fetch
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function assertNonEmptyString(value: unknown, fieldLabel: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ApiError(
      'INVALID_SCHEMA',
      `Phản hồi từ máy chủ thiếu hoặc sai kiểu trường "${fieldLabel}".`
    )
  }
  return value
}

function parseTopFactors(raw: unknown): FactorContribution[] | undefined {
  if (raw === undefined) return undefined
  if (!Array.isArray(raw)) {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Trường giải thích top_factors từ máy chủ không phải mảng hợp lệ.'
    )
  }
  return raw.map((item) => {
    if (!isPlainObject(item)) {
      throw new ApiError(
        'INVALID_SCHEMA',
        'Phần tử trong top_factors không đúng cấu trúc.'
      )
    }
    const contribution = item.contribution
    const impactPercent = item.impact_percent
    if (
      typeof contribution !== 'number' ||
      !Number.isFinite(contribution) ||
      typeof impactPercent !== 'number' ||
      !Number.isFinite(impactPercent)
    ) {
      throw new ApiError(
        'INVALID_SCHEMA',
        'Giá trị đóng góp yếu tố trong top_factors không hợp lệ.'
      )
    }
    if (
      item.direction !== 'increase' &&
      item.direction !== 'decrease' &&
      item.direction !== 'neutral'
    ) {
      throw new ApiError(
        'INVALID_SCHEMA',
        'Hướng tác động trong top_factors không hợp lệ.'
      )
    }
    return {
      feature: assertNonEmptyString(item.feature, 'feature'),
      label_vi: assertNonEmptyString(item.label_vi, 'label_vi'),
      value_display: assertNonEmptyString(item.value_display, 'value_display'),
      contribution,
      impact_percent: impactPercent,
      direction: item.direction,
      explanation_vi: assertNonEmptyString(item.explanation_vi, 'explanation_vi'),
    }
  })
}

export function assertValidPredictPayload(
  payload: CkdPredictPayload
): CkdPredictPayload {
  if (!isPlainObject(payload)) {
    throw new ApiError('INVALID_SCHEMA', 'Dữ liệu đầu vào gửi API không hợp lệ.')
  }

  const keys = Object.keys(payload)
  const hasUnknownKey = keys.some(
    (k) => !CKD_FEATURE_ORDER.includes(k as (typeof CKD_FEATURE_ORDER)[number]) && k !== 'gender'
  )
  if (
    hasUnknownKey ||
    CKD_FEATURE_ORDER.some((k) => !Object.prototype.hasOwnProperty.call(payload, k))
  ) {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Payload gửi lên API phải chứa chính xác 8 thông số mô hình.'
    )
  }

  if (
    payload.gender !== undefined &&
    payload.gender !== 'male' &&
    payload.gender !== 'female'
  ) {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Giá trị giới tính sinh học phải là male hoặc female.'
    )
  }

  const numericKeys = ['age', 'bp', 'sc', 'al', 'bgr', 'hemo'] as const
  for (const k of numericKeys) {
    const val = payload[k]
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      throw new ApiError(
        'INVALID_SCHEMA',
        `Giá trị trường "${k}" phải là số hữu hạn.`
      )
    }
  }

  if (
    (payload.htn !== 'yes' && payload.htn !== 'no') ||
    (payload.dm !== 'yes' && payload.dm !== 'no')
  ) {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Giá trị tiền sử bệnh lý phải là yes hoặc no.'
    )
  }

  const sanitized: CkdPredictPayload = {
    age: payload.age,
    htn: payload.htn,
    dm: payload.dm,
    bp: payload.bp,
    sc: payload.sc,
    al: payload.al,
    bgr: payload.bgr,
    hemo: payload.hemo,
  }
  if (payload.gender === 'male' || payload.gender === 'female') {
    sanitized.gender = payload.gender
  }
  return sanitized
}

export function validateHealthResponse(data: unknown): HealthCheckResponse {
  if (!isPlainObject(data)) {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Phản hồi kiểm tra trạng thái Backend không đúng cấu trúc đối tượng.'
    )
  }

  if (data.status !== 'ok') {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Trạng thái Backend chưa sẵn sàng (status khác "ok").'
    )
  }

  if (data.model_loaded !== true) {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Mô hình CKD trên Backend chưa được nạp thành công.'
    )
  }

  const modelVersion = assertNonEmptyString(data.model_version, 'model_version')

  return {
    status: 'ok',
    model_loaded: true,
    model_version: modelVersion,
  }
}

export function validatePredictResponse(data: unknown): CkdPredictResponse {
  if (!isPlainObject(data)) {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Không đọc được phản hồi kết quả phân tích. Vui lòng thử lại.'
    )
  }

  if (data.predicted_group !== 'ckd' && data.predicted_group !== 'non_ckd') {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Kết quả phân loại trả về chưa hợp lệ. Vui lòng thử lại.'
    )
  }

  const prob = data.probability_model_ckd
  if (
    typeof prob !== 'number' ||
    !Number.isFinite(prob) ||
    prob < 0 ||
    prob > 1
  ) {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Chỉ số ước tính trả về nằm ngoài phạm vi hợp lệ. Vui lòng thử lại.'
    )
  }

  const threshold = data.decision_threshold
  if (
    typeof threshold !== 'number' ||
    !Number.isFinite(threshold) ||
    Math.abs(threshold - EXPECTED_DECISION_THRESHOLD) > 1e-6
  ) {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Thông số đối chiếu trả về chưa khớp cấu hình hệ thống. Vui lòng thử lại.'
    )
  }

  const topFactors = parseTopFactors(data.top_factors)
  let recommendations: string[] | undefined
  if (data.recommendations !== undefined) {
    if (
      !Array.isArray(data.recommendations) ||
      data.recommendations.some((item) => typeof item !== 'string')
    ) {
      throw new ApiError(
        'INVALID_SCHEMA',
        'Trường khuyến nghị từ máy chủ không đúng định dạng.'
      )
    }
    recommendations = data.recommendations
  }

  let baseValue: number | null | undefined
  if (data.base_value !== undefined) {
    if (
      data.base_value !== null &&
      (typeof data.base_value !== 'number' || !Number.isFinite(data.base_value))
    ) {
      throw new ApiError('INVALID_SCHEMA', 'Giá trị base_value không hợp lệ.')
    }
    baseValue = data.base_value
  }

  return {
    predicted_group: data.predicted_group,
    probability_model_ckd: prob,
    decision_threshold: threshold,
    model_version: assertNonEmptyString(data.model_version, 'model_version'),
    display_title: assertNonEmptyString(data.display_title, 'display_title'),
    display_message: assertNonEmptyString(data.display_message, 'display_message'),
    disclaimer: assertNonEmptyString(data.disclaimer, 'disclaimer'),
    probability_note: assertNonEmptyString(
      data.probability_note,
      'probability_note'
    ),
    explanation_method:
      typeof data.explanation_method === 'string'
        ? data.explanation_method
        : undefined,
    base_value: baseValue,
    top_factors: topFactors,
    recommendations,
    egfr_value:
      typeof data.egfr_value === 'number' && Number.isFinite(data.egfr_value)
        ? data.egfr_value
        : data.egfr_value === null
          ? null
          : undefined,
    egfr_stage:
      typeof data.egfr_stage === 'string'
        ? data.egfr_stage
        : data.egfr_stage === null
          ? null
          : undefined,
    egfr_explanation_vi:
      typeof data.egfr_explanation_vi === 'string'
        ? data.egfr_explanation_vi
        : data.egfr_explanation_vi === null
          ? null
          : undefined,
  }
}

export function validateQuickScreeningResponse(
  data: unknown
): QuickScreeningResponse {
  if (!isPlainObject(data)) {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Không đọc được kết quả kiểm tra nhanh. Vui lòng thử lại.'
    )
  }

  if (data.mode !== 'quick_screening_rule_based') {
    throw new ApiError('INVALID_SCHEMA', 'Hình thức kiểm tra nhanh chưa hợp lệ.')
  }

  if (
    data.screening_level !== 'low' &&
    data.screening_level !== 'moderate' &&
    data.screening_level !== 'elevated'
  ) {
    throw new ApiError('INVALID_SCHEMA', 'Mức đánh giá kiểm tra nhanh chưa hợp lệ.')
  }

  if (
    typeof data.uses_ml_model !== 'boolean' ||
    typeof data.score_points !== 'number' ||
    !Number.isFinite(data.score_points) ||
    typeof data.max_points !== 'number' ||
    !Number.isFinite(data.max_points)
  ) {
    throw new ApiError('INVALID_SCHEMA', 'Điểm kiểm tra nhanh chưa hợp lệ.')
  }

  if (
    !Array.isArray(data.highlighted_factors) ||
    !Array.isArray(data.recommendations)
  ) {
    throw new ApiError('INVALID_SCHEMA', 'Danh sách gợi ý kiểm tra nhanh chưa hợp lệ.')
  }

  return {
    mode: 'quick_screening_rule_based',
    uses_ml_model: data.uses_ml_model,
    screening_level: data.screening_level,
    score_points: data.score_points,
    max_points: data.max_points,
    display_title: assertNonEmptyString(data.display_title, 'display_title'),
    display_message: assertNonEmptyString(data.display_message, 'display_message'),
    highlighted_factors: data.highlighted_factors.map((x) => String(x)),
    recommendations: data.recommendations.map((x) => String(x)),
    disclaimer: assertNonEmptyString(data.disclaimer, 'disclaimer'),
  }
}

function validateHistoryRecord(raw: unknown): HistoryRecord {
  if (!isPlainObject(raw)) {
    throw new ApiError('INVALID_SCHEMA', 'Bản ghi lịch sử không đúng cấu trúc.')
  }
  if (
    typeof raw.id !== 'number' ||
    !Number.isFinite(raw.id) ||
    typeof raw.score !== 'number' ||
    !Number.isFinite(raw.score)
  ) {
    throw new ApiError('INVALID_SCHEMA', 'Dữ liệu id/score của bản ghi lịch sử không hợp lệ.')
  }
  if (raw.mode !== 'deep_ml' && raw.mode !== 'quick_screening') {
    throw new ApiError('INVALID_SCHEMA', 'Chế độ của bản ghi lịch sử không hợp lệ.')
  }

  return {
    id: raw.id,
    user_id: typeof raw.user_id === 'number' ? raw.user_id : null,
    created_at: assertNonEmptyString(raw.created_at, 'created_at'),
    mode: raw.mode,
    predicted_group: assertNonEmptyString(raw.predicted_group, 'predicted_group'),
    score: raw.score,
    model_version: assertNonEmptyString(raw.model_version, 'model_version'),
    label: assertNonEmptyString(raw.label, 'label'),
    summary: isPlainObject(raw.summary) ? raw.summary : {},
  }
}

function validateUserPublic(raw: unknown): UserPublic {
  if (!isPlainObject(raw) || typeof raw.id !== 'number' || !Number.isFinite(raw.id)) {
    throw new ApiError('INVALID_SCHEMA', 'Thông tin tài khoản trả về chưa hợp lệ.')
  }
  const authProvider = raw.auth_provider === 'google' ? 'google' : 'local'
  const avatarUrl =
    typeof raw.avatar_url === 'string' && raw.avatar_url.trim() !== ''
      ? raw.avatar_url
      : null
  return {
    id: raw.id,
    full_name: assertNonEmptyString(raw.full_name, 'full_name'),
    email: assertNonEmptyString(raw.email, 'email'),
    auth_provider: authProvider,
    avatar_url: avatarUrl,
    created_at: assertNonEmptyString(raw.created_at, 'created_at'),
  }
}

function validateAuthResponse(raw: unknown): AuthResponse {
  if (!isPlainObject(raw)) {
    throw new ApiError('INVALID_SCHEMA', 'Phản hồi xác thực tài khoản chưa hợp lệ.')
  }
  return {
    token: assertNonEmptyString(raw.token, 'token'),
    user: validateUserPublic(raw.user),
  }
}

export async function checkBackendHealth(
  options: ApiCallOptions = {}
): Promise<HealthCheckResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(`${baseUrl}${API_ENDPOINTS.health}`, {
    method: 'GET',
    timeoutMs: options.timeoutMs,
    signal: options.signal,
    fetchImpl: options.fetchImpl,
  })
  return validateHealthResponse(raw)
}

export async function predictCkd(
  payload: CkdPredictPayload,
  options: ApiCallOptions = {}
): Promise<CkdPredictResponse> {
  const cleanPayload = assertValidPredictPayload(payload)
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(`${baseUrl}${API_ENDPOINTS.predict}`, {
    method: 'POST',
    body: cleanPayload,
    timeoutMs: options.timeoutMs,
    signal: options.signal,
    fetchImpl: options.fetchImpl,
  })
  return validatePredictResponse(raw)
}

export async function predictQuickScreening(
  payload: QuickScreeningPayload,
  options: ApiCallOptions = {}
): Promise<QuickScreeningResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(
    `${baseUrl}${API_ENDPOINTS.quickScreening}`,
    {
      method: 'POST',
      body: payload,
      timeoutMs: options.timeoutMs,
      signal: options.signal,
      fetchImpl: options.fetchImpl,
    }
  )
  return validateQuickScreeningResponse(raw)
}

export async function registerUser(
  payload: AuthRegisterPayload,
  options: ApiCallOptions = {}
): Promise<AuthResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(
    `${baseUrl}${API_ENDPOINTS.authRegister}`,
    {
      method: 'POST',
      body: payload,
      timeoutMs: options.timeoutMs,
      signal: options.signal,
      fetchImpl: options.fetchImpl,
      errorContext: 'auth',
    }
  )
  return validateAuthResponse(raw)
}

export async function loginUser(
  payload: AuthLoginPayload,
  options: ApiCallOptions = {}
): Promise<AuthResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(`${baseUrl}${API_ENDPOINTS.authLogin}`, {
    method: 'POST',
    body: payload,
    timeoutMs: options.timeoutMs,
    signal: options.signal,
    fetchImpl: options.fetchImpl,
    errorContext: 'auth',
  })
  return validateAuthResponse(raw)
}

export async function loginWithGoogle(
  payload: GoogleAuthPayload,
  options: ApiCallOptions = {}
): Promise<AuthResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(`${baseUrl}${API_ENDPOINTS.authGoogle}`, {
    method: 'POST',
    body: payload,
    timeoutMs: options.timeoutMs,
    signal: options.signal,
    fetchImpl: options.fetchImpl,
    errorContext: 'auth',
  })
  return validateAuthResponse(raw)
}

export async function fetchCurrentUser(
  options: ApiCallOptions = {}
): Promise<UserPublic> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(`${baseUrl}${API_ENDPOINTS.authMe}`, {
    method: 'GET',
    authToken: options.authToken,
    timeoutMs: options.timeoutMs,
    signal: options.signal,
    fetchImpl: options.fetchImpl,
    errorContext: 'auth',
  })
  return validateUserPublic(raw)
}

export async function logoutUser(
  options: ApiCallOptions = {}
): Promise<LogoutResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(`${baseUrl}${API_ENDPOINTS.authLogout}`, {
    method: 'POST',
    body: {},
    authToken: options.authToken,
    timeoutMs: options.timeoutMs,
    signal: options.signal,
    fetchImpl: options.fetchImpl,
    errorContext: 'auth',
  })
  if (!isPlainObject(raw) || typeof raw.logged_out !== 'boolean') {
    return { status: 'ok', logged_out: true }
  }
  return { status: 'ok', logged_out: raw.logged_out }
}

export async function requestPasswordReset(
  payload: ForgotPasswordPayload,
  options: ApiCallOptions = {}
): Promise<ForgotPasswordResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(
    `${baseUrl}${API_ENDPOINTS.authForgotPassword}`,
    {
      method: 'POST',
      body: payload,
      timeoutMs: options.timeoutMs ?? 20000,
      signal: options.signal,
      fetchImpl: options.fetchImpl,
      errorContext: 'auth',
    }
  )
  if (!isPlainObject(raw)) {
    throw new ApiError('INVALID_SCHEMA', 'Phản hồi yêu cầu đặt lại mật khẩu không hợp lệ.')
  }
  return {
    status: 'ok',
    message: assertNonEmptyString(raw.message, 'message'),
    cooldown_seconds:
      typeof raw.cooldown_seconds === 'number' && Number.isFinite(raw.cooldown_seconds)
        ? raw.cooldown_seconds
        : 60,
  }
}

export async function confirmPasswordReset(
  payload: ResetPasswordPayload,
  options: ApiCallOptions = {}
): Promise<ResetPasswordResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(
    `${baseUrl}${API_ENDPOINTS.authResetPassword}`,
    {
      method: 'POST',
      body: payload,
      timeoutMs: options.timeoutMs,
      signal: options.signal,
      fetchImpl: options.fetchImpl,
      errorContext: 'auth',
    }
  )
  if (!isPlainObject(raw)) {
    throw new ApiError('INVALID_SCHEMA', 'Phản hồi đặt lại mật khẩu không hợp lệ.')
  }
  return {
    status: 'ok',
    message: assertNonEmptyString(raw.message, 'message'),
  }
}

export async function fetchHistory(
  options: ApiCallOptions = {}
): Promise<HistoryListResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(`${baseUrl}${API_ENDPOINTS.history}`, {
    method: 'GET',
    authToken: options.authToken,
    timeoutMs: options.timeoutMs,
    signal: options.signal,
    fetchImpl: options.fetchImpl,
  })
  if (!isPlainObject(raw) || !Array.isArray(raw.records)) {
    throw new ApiError('INVALID_SCHEMA', 'Danh sách lịch sử từ máy chủ không hợp lệ.')
  }
  const records = raw.records.map(validateHistoryRecord)
  return {
    count: typeof raw.count === 'number' ? raw.count : records.length,
    records,
  }
}

export async function saveHistoryRecord(
  payload: HistoryCreatePayload,
  options: ApiCallOptions = {}
): Promise<HistoryRecord> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(`${baseUrl}${API_ENDPOINTS.history}`, {
    method: 'POST',
    body: payload,
    authToken: options.authToken,
    timeoutMs: options.timeoutMs,
    signal: options.signal,
    fetchImpl: options.fetchImpl,
  })
  return validateHistoryRecord(raw)
}

export async function deleteHistoryRecord(
  recordId: number,
  options: ApiCallOptions = {}
): Promise<HistoryDeleteResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(
    `${baseUrl}${API_ENDPOINTS.history}/${recordId}`,
    {
      method: 'DELETE',
      authToken: options.authToken,
      timeoutMs: options.timeoutMs,
      signal: options.signal,
      fetchImpl: options.fetchImpl,
    }
  )
  if (!isPlainObject(raw) || typeof raw.deleted_count !== 'number') {
    throw new ApiError('INVALID_SCHEMA', 'Phản hồi xóa bản ghi không hợp lệ.')
  }
  return { deleted_count: raw.deleted_count }
}

export async function clearAllHistory(
  options: ApiCallOptions = {}
): Promise<HistoryDeleteResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(`${baseUrl}${API_ENDPOINTS.history}`, {
    method: 'DELETE',
    authToken: options.authToken,
    timeoutMs: options.timeoutMs,
    signal: options.signal,
    fetchImpl: options.fetchImpl,
  })
  if (!isPlainObject(raw) || typeof raw.deleted_count !== 'number') {
    throw new ApiError('INVALID_SCHEMA', 'Phản hồi xóa lịch sử không hợp lệ.')
  }
  return { deleted_count: raw.deleted_count }
}

export async function sendChatMessage(
  payload: ChatRequestPayload,
  options: ApiCallOptions = {}
): Promise<ChatResponse> {
  const baseUrl = (options.baseUrl ?? API_BASE_URL).replace(/\/+$/, '')
  const raw = await requestJson<unknown>(`${baseUrl}${API_ENDPOINTS.chat}`, {
    method: 'POST',
    body: payload,
    timeoutMs: options.timeoutMs ?? 20000,
    signal: options.signal,
    fetchImpl: options.fetchImpl,
  })
  if (
    !isPlainObject(raw) ||
    typeof raw.reply !== 'string' ||
    (raw.source !== 'gemini' &&
      raw.source !== 'openai' &&
      raw.source !== 'fallback') ||
    typeof raw.used_clinical_context !== 'boolean' ||
    typeof raw.disclaimer !== 'string'
  ) {
    throw new ApiError(
      'INVALID_SCHEMA',
      'Phản hồi từ trợ lý AI không đúng cấu trúc.'
    )
  }
  return {
    reply: raw.reply,
    source: raw.source,
    used_clinical_context: raw.used_clinical_context,
    disclaimer: raw.disclaimer,
  }
}
