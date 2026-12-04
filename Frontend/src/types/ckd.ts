/**
 * Hợp đồng dữ liệu Frontend <-> Backend FastAPI (app/schemas.py & app/core.py).
 * Giữ nguyên 8 đặc trưng đầu vào và ngưỡng phân loại 0.35 của mô hình.
 */

export type CkdFieldName =
  | 'age'
  | 'htn'
  | 'dm'
  | 'bp'
  | 'sc'
  | 'al'
  | 'bgr'
  | 'hemo'

export type YesNoValue = 'yes' | 'no'

export type BiologicalSex = 'male' | 'female'

export type CkdFieldKind = 'integer' | 'float' | 'yes_no'

export type CkdFieldGroup = 'personal_and_bp' | 'lab_results'

/**
 * Giá trị thô trong biểu mẫu React.
 * Tất cả trường đều bắt đầu bằng chuỗi rỗng '' để tránh tự điền mặc định
 * hoặc tự chọn yes/no thay người dùng, đồng thời phân biệt rõ '0' của albumin với chưa nhập.
 */
export interface CkdFormValues {
  age: string
  htn: string
  dm: string
  bp: string
  sc: string
  al: string
  bgr: string
  hemo: string
}

/**
 * Payload chuẩn hóa gửi lên POST /predict (khớp CKDInput trong app/schemas.py).
 */
export interface CkdPredictPayload {
  age: number
  htn: YesNoValue
  dm: YesNoValue
  bp: number
  sc: number
  al: number
  bgr: number
  hemo: number
  gender?: BiologicalSex
}

export type PredictedGroup = 'ckd' | 'non_ckd'

export interface FactorContribution {
  feature: string
  label_vi: string
  value_display: string
  contribution: number
  impact_percent: number
  direction: 'increase' | 'decrease' | 'neutral'
  explanation_vi: string
}

/**
 * Phản hồi từ POST /predict (khớp CKDResult trong app/schemas.py).
 */
export interface CkdPredictResponse {
  predicted_group: PredictedGroup
  probability_model_ckd: number
  decision_threshold: number
  model_version: string
  display_title: string
  display_message: string
  disclaimer: string
  probability_note: string
  explanation_method?: string
  base_value?: number | null
  top_factors?: FactorContribution[]
  recommendations?: string[]
  egfr_value?: number | null
  egfr_stage?: string | null
  egfr_explanation_vi?: string | null
}

export interface QuickScreeningPayload {
  age: number
  bp_high: boolean
  htn: boolean
  dm: boolean
  edema: boolean
  fatigue: boolean
  poor_appetite: boolean
}

export type QuickScreeningLevel = 'low' | 'moderate' | 'elevated'

export interface QuickScreeningResponse {
  mode: 'quick_screening_rule_based'
  uses_ml_model: boolean
  screening_level: QuickScreeningLevel
  score_points: number
  max_points: number
  display_title: string
  display_message: string
  highlighted_factors: string[]
  recommendations: string[]
  disclaimer: string
}

export interface HistoryCreatePayload {
  mode: 'deep_ml' | 'quick_screening'
  predicted_group: string
  score: number
  model_version: string
  label: string
  summary: Record<string, unknown>
}

export interface HistoryRecord {
  id: number
  user_id?: number | null
  created_at: string
  mode: 'deep_ml' | 'quick_screening'
  predicted_group: string
  score: number
  model_version: string
  label: string
  summary: Record<string, unknown>
}

export interface UserPublic {
  id: number
  full_name: string
  email: string
  auth_provider?: 'local' | 'google'
  avatar_url?: string | null
  created_at: string
}

export interface AuthRegisterPayload {
  full_name: string
  email: string
  password: string
}

export interface AuthLoginPayload {
  email: string
  password: string
}

export interface GoogleAuthPayload {
  credential: string
}

export interface AuthResponse {
  token: string
  user: UserPublic
}

export interface LogoutResponse {
  status: 'ok'
  logged_out: boolean
}

export interface ForgotPasswordPayload {
  email: string
}

export interface ForgotPasswordResponse {
  status: 'ok'
  message: string
  cooldown_seconds?: number
}

export interface ResetPasswordPayload {
  email: string
  otp_code: string
  new_password: string
}

export interface ResetPasswordResponse {
  status: 'ok'
  message: string
}

export interface HistoryListResponse {
  count: number
  records: HistoryRecord[]
}

export interface HistoryDeleteResponse {
  deleted_count: number
}

/**
 * Phản hồi từ GET /health (khớp HealthResponse trong app/schemas.py).
 */
export interface HealthCheckResponse {
  status: 'ok'
  model_loaded: boolean
  model_version: string
}

export interface ChatHistoryTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface ChatClinicalContext {
  risk_probability?: number
  risk_level?: string
  egfr?: number
  stage?: string
  inputs?: Partial<Record<CkdFieldName, string | number>>
  red_flags?: string[]
}

export interface ChatRequestPayload {
  message: string
  history?: ChatHistoryTurn[]
  clinical_context?: ChatClinicalContext | null
}

export interface ChatResponse {
  reply: string
  source: 'gemini' | 'openai' | 'fallback'
  used_clinical_context: boolean
  disclaimer: string
}

/**
 * Discriminated Union cho kết quả kiểm tra từng trường.
 * Khi valid === true, value luôn tồn tại; warning (nếu có) dùng để Wizard yêu cầu xác nhận.
 */
export type FieldValidationResult<T = number | YesNoValue> =
  | {
      valid: true
      value: T
      warning?: string
    }
  | {
      valid: false
      error: string
    }

export type CkdValidationErrors = Partial<Record<CkdFieldName, string>>
export type CkdValidationWarnings = Partial<Record<CkdFieldName, string>>

/**
 * Discriminated Union cho kết quả kiểm tra toàn bộ biểu mẫu.
 */
export type FormValidationResult =
  | {
      valid: true
      errors: CkdValidationErrors
      warnings: CkdValidationWarnings
      payload: CkdPredictPayload
    }
  | {
      valid: false
      errors: CkdValidationErrors
      warnings: CkdValidationWarnings
    }
