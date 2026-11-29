import {
  ASSESSMENT_FIELD_MAP,
  CKD_FEATURE_ORDER,
} from '../config/assessmentFields.ts'
import type {
  CkdFieldName,
  CkdFormValues,
  CkdPredictPayload,
  CkdValidationErrors,
  CkdValidationWarnings,
  FieldValidationResult,
  FormValidationResult,
  YesNoValue,
} from '../types/ckd.ts'

const INTEGER_PATTERN = /^\d+$/
const FLOAT_PATTERN = /^\d+(\.\d+)?$/
const AMBIGUOUS_THOUSANDS_PATTERN = /^[1-9]\d{0,2}[.,]\d{3}$/

type NumericParseResult =
  | { ok: true; value: number; warning?: string }
  | { ok: false; error: string }

/**
 * Chuẩn hóa chuỗi số thập phân:
 * - Từ chối mọi chuỗi bắt đầu bằng '-' (bao gồm -0, -0.0, -5).
 * - Từ chối NaN, Infinity, ký hiệu khoa học (1e2), dạng phân số/gạch chéo (120/80).
 * - Cho phép 1 dấu chấm (.) hoặc 1 dấu phẩy (,) làm dấu thập phân.
 * - Không cấm số có 3 chữ số thập phân, nhưng gắn cảnh báo nếu chuỗi có dạng dễ nhầm
 *   với dấu phân cách hàng nghìn (ví dụ: 1,200 hoặc 1.200) để Wizard yêu cầu xác nhận.
 */
function parseStrictFloat(
  raw: string,
  unit?: string
): NumericParseResult {
  const trimmed = raw.trim()
  if (trimmed === '') {
    return { ok: false, error: 'Vui lòng nhập giá trị.' }
  }

  if (trimmed.startsWith('-')) {
    return { ok: false, error: 'Không chấp nhận giá trị âm (kể cả -0).' }
  }

  if (trimmed.includes('/')) {
    return {
      ok: false,
      error: 'Vui lòng chỉ nhập một giá trị số đơn, không nhập dạng có dấu gạch chéo (ví dụ 120/80).',
    }
  }

  const lower = trimmed.toLowerCase()
  if (lower === 'nan' || lower.includes('inf') || lower.includes('e')) {
    return { ok: false, error: 'Giá trị số không hợp lệ.' }
  }

  const dotCount = (trimmed.match(/\./g) ?? []).length
  const commaCount = (trimmed.match(/,/g) ?? []).length

  if (dotCount + commaCount > 1) {
    return {
      ok: false,
      error:
        'Vui lòng chỉ dùng một dấu chấm (.) hoặc dấu phẩy (,) cho phần thập phân và không nhập dấu phân cách hàng nghìn.',
    }
  }

  const normalized = trimmed.replace(',', '.')
  if (!FLOAT_PATTERN.test(normalized)) {
    return {
      ok: false,
      error: 'Vui lòng nhập một số hợp lệ (ví dụ: 12.5 hoặc 12,5).',
    }
  }

  const parsed = Number(normalized)
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) {
    return { ok: false, error: 'Giá trị số không hợp lệ.' }
  }

  if (AMBIGUOUS_THOUSANDS_PATTERN.test(trimmed)) {
    const unitText = unit ? ` ${unit}` : ''
    return {
      ok: true,
      value: parsed,
      warning: `Con số "${trimmed}" đang được hiểu là số thập phân ${parsed}${unitText} (không phải hàng nghìn). Bạn hãy xác nhận lại đúng con số này trước khi tiếp tục nhé.`,
    }
  }

  return { ok: true, value: parsed }
}

/**
 * Chuẩn hóa chuỗi số nguyên:
 * - Từ chối mọi chuỗi bắt đầu bằng '-' (bao gồm -0).
 * - Không chấp nhận dấu chấm, dấu phẩy, số thập phân, NaN, Infinity, 1e2.
 */
function parseStrictInteger(raw: string): NumericParseResult {
  const trimmed = raw.trim()
  if (trimmed === '') {
    return { ok: false, error: 'Vui lòng nhập giá trị.' }
  }

  if (trimmed.startsWith('-')) {
    return { ok: false, error: 'Không chấp nhận giá trị âm (kể cả -0).' }
  }

  const lower = trimmed.toLowerCase()
  if (lower === 'nan' || lower.includes('inf') || lower.includes('e')) {
    return { ok: false, error: 'Giá trị số không hợp lệ.' }
  }

  if (trimmed.includes('.') || trimmed.includes(',')) {
    return {
      ok: false,
      error:
        'Trường này yêu cầu số nguyên (không nhập dấu thập phân hoặc dấu phân cách hàng nghìn).',
    }
  }

  if (!INTEGER_PATTERN.test(trimmed)) {
    return { ok: false, error: 'Vui lòng nhập một số nguyên hợp lệ.' }
  }

  const parsed = Number(trimmed)
  if (!Number.isSafeInteger(parsed) || !Number.isFinite(parsed)) {
    return { ok: false, error: 'Giá trị số nguyên không hợp lệ.' }
  }

  return { ok: true, value: parsed }
}

export function validateYesNoField(
  fieldName: 'htn' | 'dm',
  raw: string
): FieldValidationResult<YesNoValue> {
  const config = ASSESSMENT_FIELD_MAP[fieldName]
  const normalized = raw.trim().toLowerCase()

  if (normalized === '') {
    return {
      valid: false,
      error: `Vui lòng chọn Có hoặc Không cho mục "${config.shortLabel}".`,
    }
  }

  if (normalized === 'yes' || normalized === 'no') {
    return { valid: true, value: normalized }
  }

  return {
    valid: false,
    error: `Giá trị của mục "${config.shortLabel}" phải là Có hoặc Không.`,
  }
}

export function validateNumericField(
  fieldName: Exclude<CkdFieldName, 'htn' | 'dm'>,
  raw: string
): FieldValidationResult<number> {
  const config = ASSESSMENT_FIELD_MAP[fieldName]
  const min = config.min ?? 0
  const max = config.max ?? Number.MAX_SAFE_INTEGER
  const unitSuffix = config.unit ? ` ${config.unit}` : ''

  if (raw.trim() === '') {
    return {
      valid: false,
      error: `Vui lòng nhập "${config.shortLabel}" (không được bỏ trống).`,
    }
  }

  const parsed =
    config.kind === 'integer'
      ? parseStrictInteger(raw)
      : parseStrictFloat(raw, config.unit)

  if (!parsed.ok) {
    return { valid: false, error: parsed.error }
  }

  if (parsed.value < 0) {
    return {
      valid: false,
      error: `"${config.shortLabel}" không thể là số âm.`,
    }
  }

  if (parsed.value < min || parsed.value > max) {
    const extraHint = parsed.warning ? ` (${parsed.warning})` : ''
    return {
      valid: false,
      error: `"${config.shortLabel}" phải nằm trong giới hạn nhập liệu ${min} – ${max}${unitSuffix}.${extraHint}`,
    }
  }

  return parsed.warning
    ? { valid: true, value: parsed.value, warning: parsed.warning }
    : { valid: true, value: parsed.value }
}

export function validateField(
  fieldName: CkdFieldName,
  raw: string
): FieldValidationResult {
  if (fieldName === 'htn' || fieldName === 'dm') {
    return validateYesNoField(fieldName, raw)
  }
  return validateNumericField(fieldName, raw)
}

/**
 * Kiểm tra toàn bộ 8 trường và chuẩn hóa thành payload khớp CKDInput (Pydantic).
 * Sử dụng Discriminated Union để bảo đảm type safety không cần non-null assertion.
 */
export function normalizeAndValidateForm(
  values: CkdFormValues
): FormValidationResult {
  const errors: CkdValidationErrors = {}
  const warnings: CkdValidationWarnings = {}

  const ageRes = validateNumericField('age', values.age)
  if (!ageRes.valid) errors.age = ageRes.error
  else if (ageRes.warning) warnings.age = ageRes.warning

  const htnRes = validateYesNoField('htn', values.htn)
  if (!htnRes.valid) errors.htn = htnRes.error

  const dmRes = validateYesNoField('dm', values.dm)
  if (!dmRes.valid) errors.dm = dmRes.error

  const bpRes = validateNumericField('bp', values.bp)
  if (!bpRes.valid) errors.bp = bpRes.error
  else if (bpRes.warning) warnings.bp = bpRes.warning

  const scRes = validateNumericField('sc', values.sc)
  if (!scRes.valid) errors.sc = scRes.error
  else if (scRes.warning) warnings.sc = scRes.warning

  const alRes = validateNumericField('al', values.al)
  if (!alRes.valid) errors.al = alRes.error
  else if (alRes.warning) warnings.al = alRes.warning

  const bgrRes = validateNumericField('bgr', values.bgr)
  if (!bgrRes.valid) errors.bgr = bgrRes.error
  else if (bgrRes.warning) warnings.bgr = bgrRes.warning

  const hemoRes = validateNumericField('hemo', values.hemo)
  if (!hemoRes.valid) errors.hemo = hemoRes.error
  else if (hemoRes.warning) warnings.hemo = hemoRes.warning

  if (
    !ageRes.valid ||
    !htnRes.valid ||
    !dmRes.valid ||
    !bpRes.valid ||
    !scRes.valid ||
    !alRes.valid ||
    !bgrRes.valid ||
    !hemoRes.valid
  ) {
    return { valid: false, errors, warnings }
  }

  const payload: CkdPredictPayload = {
    age: ageRes.value,
    htn: htnRes.value,
    dm: dmRes.value,
    bp: bpRes.value,
    sc: scRes.value,
    al: alRes.value,
    bgr: bgrRes.value,
    hemo: hemoRes.value,
  }

  return {
    valid: true,
    errors: {},
    warnings,
    payload,
  }
}

export interface FinalPayloadPreparationInput {
  formValues: CkdFormValues
  unknownFields: Partial<Record<CkdFieldName, boolean>>
  confirmedWarnings: Partial<Record<CkdFieldName, boolean>>
  uciConfirmed: Partial<Record<CkdFieldName, boolean>>
  finalConfirmed: boolean
}

export type FinalPayloadPreparationResult =
  | {
      ok: true
      payload: CkdPredictPayload
      warnings: CkdValidationWarnings
    }
  | {
      ok: false
      errors: CkdValidationErrors
      warnings: CkdValidationWarnings
      finalConfirmError?: string
    }

/**
 * Kiểm tra độc lập toàn bộ điều kiện (unknownFields, validation, confirmedWarnings,
 * uciConfirmed và finalConfirmed) và chỉ tạo CkdPredictPayload 8 trường khi tất cả hợp lệ.
 */
export function buildFinalReviewPayload({
  formValues,
  unknownFields,
  confirmedWarnings,
  uciConfirmed,
  finalConfirmed,
}: FinalPayloadPreparationInput): FinalPayloadPreparationResult {
  const unknownField = CKD_FEATURE_ORDER.find((key) => unknownFields[key])
  if (unknownField) {
    const cfg = ASSESSMENT_FIELD_MAP[unknownField]
    return {
      ok: false,
      errors: {
        [unknownField]: `Thông số "${cfg.shortLabel}" đang ở trạng thái chưa biết. Vui lòng bấm Sửa để bổ sung trước khi hoàn tất.`,
      },
      warnings: {},
    }
  }

  const summary = normalizeAndValidateForm(formValues)
  if (!summary.valid) {
    return {
      ok: false,
      errors: summary.errors,
      warnings: summary.warnings,
    }
  }

  const unconfirmedWarningField = CKD_FEATURE_ORDER.find(
    (key) => summary.warnings[key] && !confirmedWarnings[key]
  )
  if (unconfirmedWarningField) {
    return {
      ok: false,
      errors: {
        [unconfirmedWarningField]:
          'Bạn hãy bấm Sửa để xác nhận hoặc điều chỉnh lại con số vừa nhập.',
      },
      warnings: summary.warnings,
    }
  }

  const unconfirmedUciField = CKD_FEATURE_ORDER.find(
    (key) =>
      ASSESSMENT_FIELD_MAP[key].requiresUciCompatibilityConfirm && !uciConfirmed[key]
  )
  if (unconfirmedUciField) {
    const cfg = ASSESSMENT_FIELD_MAP[unconfirmedUciField]
    return {
      ok: false,
      errors: {
        [unconfirmedUciField]: `Chỉ số "${cfg.shortLabel}" chưa được đánh dấu xác nhận. Bạn hãy bấm Sửa để xác nhận lại nhé.`,
      },
      warnings: summary.warnings,
    }
  }

  if (!finalConfirmed) {
    return {
      ok: false,
      errors: {},
      warnings: summary.warnings,
      finalConfirmError:
        'Bạn hãy đánh dấu xác nhận đã kiểm tra lại thông tin và hiểu rằng kết quả chỉ mang tính tham khảo trước khi tiếp tục.',
    }
  }

  const cleanPayload: CkdPredictPayload = {
    age: summary.payload.age,
    htn: summary.payload.htn,
    dm: summary.payload.dm,
    bp: summary.payload.bp,
    sc: summary.payload.sc,
    al: summary.payload.al,
    bgr: summary.payload.bgr,
    hemo: summary.payload.hemo,
  }

  return {
    ok: true,
    payload: cleanPayload,
    warnings: summary.warnings,
  }
}
