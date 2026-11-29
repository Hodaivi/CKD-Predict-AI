import {
  ASSESSMENT_FIELD_MAP,
  CKD_FEATURE_ORDER,
  INITIAL_CKD_FORM_VALUES,
} from '../config/assessmentFields.ts'
import type {
  CkdFieldName,
  CkdFormValues,
  CkdPredictPayload,
  CkdPredictResponse,
  CkdValidationErrors,
  CkdValidationWarnings,
} from '../types/ckd.ts'
import { buildFinalReviewPayload, validateField } from './validation.ts'

export const TOTAL_WIZARD_QUESTIONS = CKD_FEATURE_ORDER.length // 8
export const WIZARD_STEP_INTRO = -1
export const WIZARD_STEP_REVIEW = TOTAL_WIZARD_QUESTIONS // 8
export const WIZARD_STEP_RESULT = TOTAL_WIZARD_QUESTIONS + 1 // 9

export interface EditSnapshot {
  fieldName: CkdFieldName
  value: string
  isUnknown: boolean
  warning?: string
  warningConfirmed: boolean
  uciConfirmed: boolean
  error?: string
  uciError?: string
  warningError?: string
}

export interface AssessmentWizardState {
  currentStep: number
  formValues: CkdFormValues
  errors: CkdValidationErrors
  uciErrors: CkdValidationErrors
  warningConfirmErrors: CkdValidationErrors
  warnings: CkdValidationWarnings
  confirmedWarnings: Partial<Record<CkdFieldName, boolean>>
  uciConfirmed: Partial<Record<CkdFieldName, boolean>>
  unknownFields: Partial<Record<CkdFieldName, boolean>>
  editingFromReview: boolean
  editSnapshot: EditSnapshot | null
  lastEditedField: CkdFieldName | null
  finalConfirmed: boolean
  finalConfirmError?: string
  reviewCompleted: boolean
  preparedPayload: CkdPredictPayload | null
  isSubmitting: boolean
  activeRequestId: number
  apiError: string | null
  apiNotice: string | null
  submittedPayload: CkdPredictPayload | null
  predictionResult: CkdPredictResponse | null
}

export type WizardAction =
  | { type: 'START_QUESTIONS' }
  | { type: 'CHANGE_VALUE'; fieldName: CkdFieldName; value: string }
  | { type: 'SET_UNKNOWN'; fieldName: CkdFieldName; isUnknown: boolean }
  | { type: 'TOGGLE_UNKNOWN'; fieldName: CkdFieldName }
  | { type: 'SET_WARNING_CONFIRMED'; fieldName: CkdFieldName; confirmed: boolean }
  | { type: 'SET_UCI_CONFIRMED'; fieldName: CkdFieldName; confirmed: boolean }
  | { type: 'VALIDATE_AND_ADVANCE_STEP' }
  | { type: 'PREVIOUS_STEP' }
  | { type: 'START_DIRECT_EDIT'; fieldName: CkdFieldName; stepIndex: number }
  | { type: 'CANCEL_DIRECT_EDIT' }
  | { type: 'CLEAR_LAST_EDITED_FIELD' }
  | { type: 'SET_FINAL_CONFIRMED'; checked: boolean }
  | { type: 'BACK_TO_LAST_QUESTION' }
  | { type: 'VALIDATE_AND_PREPARE_REVIEW' }
  | { type: 'SUBMIT_START'; requestId: number; payload: CkdPredictPayload }
  | {
      type: 'SUBMIT_SUCCESS'
      requestId: number
      payload: CkdPredictPayload
      result: CkdPredictResponse
    }
  | { type: 'SUBMIT_ERROR'; requestId: number; message: string }
  | { type: 'SUBMIT_CANCEL'; notice?: string }
  | { type: 'LOAD_SAMPLE_PRESET'; values: CkdFormValues }
  | { type: 'RESTART_ASSESSMENT' }
  | { type: 'RESET_ALL' }

export type StepValidationOutcome =
  | { ok: true; warning?: string }
  | {
      ok: false
      fieldName: CkdFieldName
      focusTarget: 'none' | 'warning_confirm' | 'uci_confirm'
      error?: string
      warning?: string
      warningError?: string
      uciError?: string
    }

export function createInitialWizardState(): AssessmentWizardState {
  return {
    currentStep: WIZARD_STEP_INTRO,
    formValues: { ...INITIAL_CKD_FORM_VALUES },
    errors: {},
    uciErrors: {},
    warningConfirmErrors: {},
    warnings: {},
    confirmedWarnings: {},
    uciConfirmed: {},
    unknownFields: {},
    editingFromReview: false,
    editSnapshot: null,
    lastEditedField: null,
    finalConfirmed: false,
    finalConfirmError: undefined,
    reviewCompleted: false,
    preparedPayload: null,
    isSubmitting: false,
    activeRequestId: 0,
    apiError: null,
    apiNotice: null,
    submittedPayload: null,
    predictionResult: null,
  }
}

export function countCompletedFields(
  state: Pick<
    AssessmentWizardState,
    'formValues' | 'unknownFields' | 'confirmedWarnings' | 'uciConfirmed'
  >
): number {
  return CKD_FEATURE_ORDER.reduce((count, fieldName) => {
    if (state.unknownFields[fieldName]) return count
    const cfg = ASSESSMENT_FIELD_MAP[fieldName]
    if (cfg.requiresUciCompatibilityConfirm && !state.uciConfirmed[fieldName]) {
      return count
    }
    const res = validateField(fieldName, state.formValues[fieldName])
    if (!res.valid) return count
    if (res.warning && !state.confirmedWarnings[fieldName]) return count
    return count + 1
  }, 0)
}

export function hasWizardInput(
  state: Pick<AssessmentWizardState, 'formValues' | 'unknownFields' | 'predictionResult'>
): boolean {
  return (
    Object.values(state.formValues).some((v) => v.trim() !== '') ||
    Object.values(state.unknownFields).some(Boolean) ||
    state.predictionResult !== null
  )
}

function deleteFieldKey<T extends Partial<Record<CkdFieldName, unknown>>>(
  record: T,
  fieldName: CkdFieldName
): T {
  if (!(fieldName in record)) return record
  const next = { ...record }
  delete next[fieldName]
  return next
}

function invalidateConfirmationAndSubmission(
  state: AssessmentWizardState
): AssessmentWizardState {
  return {
    ...state,
    finalConfirmed: false,
    finalConfirmError: undefined,
    reviewCompleted: false,
    preparedPayload: null,
    isSubmitting: false,
    activeRequestId: state.activeRequestId + 1,
    apiError: null,
    apiNotice: null,
    submittedPayload: null,
    predictionResult: null,
  }
}

export function getStepValidationOutcome(
  state: AssessmentWizardState
): StepValidationOutcome {
  if (state.currentStep < 0 || state.currentStep >= TOTAL_WIZARD_QUESTIONS) {
    return {
      ok: false,
      fieldName: CKD_FEATURE_ORDER[0],
      focusTarget: 'none',
    }
  }

  const fieldName = CKD_FEATURE_ORDER[state.currentStep]
  const cfg = ASSESSMENT_FIELD_MAP[fieldName]

  if (state.unknownFields[fieldName]) {
    return {
      ok: false,
      fieldName,
      focusTarget: 'none',
      error:
        'Cần nhập đủ 8 chỉ số hợp lệ trên phiếu khám trước khi tiếp tục.',
    }
  }

  const result = validateField(fieldName, state.formValues[fieldName])
  if (!result.valid) {
    return {
      ok: false,
      fieldName,
      focusTarget: 'none',
      error: result.error,
    }
  }

  if (result.warning && !state.confirmedWarnings[fieldName]) {
    return {
      ok: false,
      fieldName,
      focusTarget: 'warning_confirm',
      warning: result.warning,
      warningError:
        'Bạn hãy đánh dấu xác nhận lại con số vừa nhập ở trên hoặc điều chỉnh lại cho đúng.',
    }
  }

  if (cfg.requiresUciCompatibilityConfirm && !state.uciConfirmed[fieldName]) {
    return {
      ok: false,
      fieldName,
      focusTarget: 'uci_confirm',
      warning: result.warning,
      uciError:
        'Bạn hãy đánh dấu xác nhận chỉ số này đúng theo phiếu khám hoặc ví dụ minh họa.',
    }
  }

  return { ok: true, warning: result.warning }
}

export function getReviewPreparationOutcome(state: AssessmentWizardState) {
  return buildFinalReviewPayload({
    formValues: state.formValues,
    unknownFields: state.unknownFields,
    confirmedWarnings: state.confirmedWarnings,
    uciConfirmed: state.uciConfirmed,
    finalConfirmed: state.finalConfirmed,
  })
}

export function assessmentWizardReducer(
  state: AssessmentWizardState,
  action: WizardAction
): AssessmentWizardState {
  switch (action.type) {
    case 'START_QUESTIONS': {
      return { ...state, currentStep: 0 }
    }

    case 'CHANGE_VALUE': {
      const { fieldName, value } = action
      const invalidated = invalidateConfirmationAndSubmission(state)
      let nextWarnings = invalidated.warnings

      if (value.trim() === '') {
        nextWarnings = deleteFieldKey(nextWarnings, fieldName)
      } else {
        const res = validateField(fieldName, value)
        if (res.valid && res.warning) {
          nextWarnings = { ...nextWarnings, [fieldName]: res.warning }
        } else {
          nextWarnings = deleteFieldKey(nextWarnings, fieldName)
        }
      }

      return {
        ...invalidated,
        formValues: { ...invalidated.formValues, [fieldName]: value },
        unknownFields: { ...invalidated.unknownFields, [fieldName]: false },
        confirmedWarnings: { ...invalidated.confirmedWarnings, [fieldName]: false },
        uciConfirmed: { ...invalidated.uciConfirmed, [fieldName]: false },
        errors: deleteFieldKey(invalidated.errors, fieldName),
        uciErrors: deleteFieldKey(invalidated.uciErrors, fieldName),
        warningConfirmErrors: deleteFieldKey(invalidated.warningConfirmErrors, fieldName),
        warnings: nextWarnings,
      }
    }

    case 'SET_UNKNOWN': {
      const { fieldName, isUnknown } = action
      const invalidated = invalidateConfirmationAndSubmission(state)
      return {
        ...invalidated,
        unknownFields: { ...invalidated.unknownFields, [fieldName]: isUnknown },
        confirmedWarnings: { ...invalidated.confirmedWarnings, [fieldName]: false },
        uciConfirmed: { ...invalidated.uciConfirmed, [fieldName]: false },
        errors: deleteFieldKey(invalidated.errors, fieldName),
        uciErrors: deleteFieldKey(invalidated.uciErrors, fieldName),
        warningConfirmErrors: deleteFieldKey(invalidated.warningConfirmErrors, fieldName),
        formValues: isUnknown
          ? invalidated.formValues
          : { ...invalidated.formValues, [fieldName]: '' },
        warnings: isUnknown
          ? invalidated.warnings
          : deleteFieldKey(invalidated.warnings, fieldName),
      }
    }

    case 'TOGGLE_UNKNOWN': {
      const nextUnknown = !state.unknownFields[action.fieldName]
      return assessmentWizardReducer(state, {
        type: 'SET_UNKNOWN',
        fieldName: action.fieldName,
        isUnknown: nextUnknown,
      })
    }

    case 'SET_WARNING_CONFIRMED': {
      const { fieldName, confirmed } = action
      const invalidated = invalidateConfirmationAndSubmission(state)
      return {
        ...invalidated,
        confirmedWarnings: { ...invalidated.confirmedWarnings, [fieldName]: confirmed },
        warningConfirmErrors: confirmed
          ? deleteFieldKey(invalidated.warningConfirmErrors, fieldName)
          : invalidated.warningConfirmErrors,
      }
    }

    case 'SET_UCI_CONFIRMED': {
      const { fieldName, confirmed } = action
      const invalidated = invalidateConfirmationAndSubmission(state)
      return {
        ...invalidated,
        uciConfirmed: { ...invalidated.uciConfirmed, [fieldName]: confirmed },
        uciErrors: confirmed
          ? deleteFieldKey(invalidated.uciErrors, fieldName)
          : invalidated.uciErrors,
      }
    }

    case 'VALIDATE_AND_ADVANCE_STEP': {
      const outcome = getStepValidationOutcome(state)
      if (!outcome.ok) {
        const f = outcome.fieldName
        return {
          ...state,
          errors: outcome.error
            ? { ...state.errors, [f]: outcome.error }
            : deleteFieldKey(state.errors, f),
          warnings: outcome.warning
            ? { ...state.warnings, [f]: outcome.warning }
            : state.warnings,
          warningConfirmErrors: outcome.warningError
            ? { ...state.warningConfirmErrors, [f]: outcome.warningError }
            : state.warningConfirmErrors,
          uciErrors: outcome.uciError
            ? { ...state.uciErrors, [f]: outcome.uciError }
            : state.uciErrors,
        }
      }

      const f = CKD_FEATURE_ORDER[state.currentStep]
      const cleanedState: AssessmentWizardState = {
        ...state,
        errors: deleteFieldKey(state.errors, f),
        uciErrors: deleteFieldKey(state.uciErrors, f),
        warningConfirmErrors: deleteFieldKey(state.warningConfirmErrors, f),
        warnings: outcome.warning
          ? { ...state.warnings, [f]: outcome.warning }
          : state.warnings,
      }

      if (cleanedState.editingFromReview) {
        return {
          ...cleanedState,
          editingFromReview: false,
          editSnapshot: null,
          currentStep: WIZARD_STEP_REVIEW,
        }
      }

      return {
        ...cleanedState,
        currentStep: cleanedState.currentStep + 1,
      }
    }

    case 'PREVIOUS_STEP': {
      if (state.editingFromReview) {
        return assessmentWizardReducer(state, { type: 'CANCEL_DIRECT_EDIT' })
      }
      const invalidated = invalidateConfirmationAndSubmission(state)
      return {
        ...invalidated,
        currentStep: Math.max(WIZARD_STEP_INTRO, state.currentStep - 1),
      }
    }

    case 'START_DIRECT_EDIT': {
      const { fieldName, stepIndex } = action
      return {
        ...state,
        isSubmitting: false,
        activeRequestId: state.activeRequestId + 1,
        apiError: null,
        apiNotice: null,
        editingFromReview: true,
        lastEditedField: fieldName,
        editSnapshot: {
          fieldName,
          value: state.formValues[fieldName],
          isUnknown: Boolean(state.unknownFields[fieldName]),
          warning: state.warnings[fieldName],
          warningConfirmed: Boolean(state.confirmedWarnings[fieldName]),
          uciConfirmed: Boolean(state.uciConfirmed[fieldName]),
          error: state.errors[fieldName],
          uciError: state.uciErrors[fieldName],
          warningError: state.warningConfirmErrors[fieldName],
        },
        currentStep: stepIndex,
      }
    }

    case 'CANCEL_DIRECT_EDIT': {
      const snap = state.editSnapshot
      if (!snap) {
        return {
          ...state,
          editingFromReview: false,
          editSnapshot: null,
          currentStep: WIZARD_STEP_REVIEW,
        }
      }

      const f = snap.fieldName
      const nextWarnings = { ...state.warnings }
      if (snap.warning) nextWarnings[f] = snap.warning
      else delete nextWarnings[f]

      const nextErrors = { ...state.errors }
      if (snap.error) nextErrors[f] = snap.error
      else delete nextErrors[f]

      const nextUciErrors = { ...state.uciErrors }
      if (snap.uciError) nextUciErrors[f] = snap.uciError
      else delete nextUciErrors[f]

      const nextWarningErrors = { ...state.warningConfirmErrors }
      if (snap.warningError) nextWarningErrors[f] = snap.warningError
      else delete nextWarningErrors[f]

      return {
        ...state,
        formValues: { ...state.formValues, [f]: snap.value },
        unknownFields: { ...state.unknownFields, [f]: snap.isUnknown },
        warnings: nextWarnings,
        confirmedWarnings: {
          ...state.confirmedWarnings,
          [f]: snap.warningConfirmed,
        },
        uciConfirmed: { ...state.uciConfirmed, [f]: snap.uciConfirmed },
        errors: nextErrors,
        uciErrors: nextUciErrors,
        warningConfirmErrors: nextWarningErrors,
        editingFromReview: false,
        editSnapshot: null,
        currentStep: WIZARD_STEP_REVIEW,
      }
    }

    case 'CLEAR_LAST_EDITED_FIELD': {
      return { ...state, lastEditedField: null }
    }

    case 'SET_FINAL_CONFIRMED': {
      if (action.checked) {
        return {
          ...state,
          finalConfirmed: true,
          finalConfirmError: undefined,
          apiError: null,
          apiNotice: null,
        }
      }
      return invalidateConfirmationAndSubmission(state)
    }

    case 'BACK_TO_LAST_QUESTION': {
      const invalidated = invalidateConfirmationAndSubmission(state)
      return {
        ...invalidated,
        currentStep: TOTAL_WIZARD_QUESTIONS - 1,
      }
    }

    case 'VALIDATE_AND_PREPARE_REVIEW': {
      const prep = getReviewPreparationOutcome(state)
      if (!prep.ok) {
        return {
          ...state,
          errors: prep.errors,
          warnings: prep.warnings,
          finalConfirmError: prep.finalConfirmError,
          reviewCompleted: false,
          preparedPayload: null,
        }
      }

      return {
        ...state,
        errors: {},
        uciErrors: {},
        warningConfirmErrors: {},
        finalConfirmError: undefined,
        warnings: prep.warnings,
        preparedPayload: prep.payload,
        reviewCompleted: true,
      }
    }

    case 'SUBMIT_START': {
      return {
        ...state,
        isSubmitting: true,
        activeRequestId: action.requestId,
        preparedPayload: action.payload,
        reviewCompleted: true,
        finalConfirmError: undefined,
        apiError: null,
        apiNotice: null,
      }
    }

    case 'SUBMIT_SUCCESS': {
      if (!state.isSubmitting || action.requestId !== state.activeRequestId) {
        return state
      }
      return {
        ...state,
        isSubmitting: false,
        apiError: null,
        apiNotice: null,
        submittedPayload: action.payload,
        predictionResult: action.result,
        currentStep: WIZARD_STEP_RESULT,
      }
    }

    case 'SUBMIT_ERROR': {
      if (!state.isSubmitting || action.requestId !== state.activeRequestId) {
        return state
      }
      return {
        ...state,
        isSubmitting: false,
        apiError: action.message,
        apiNotice: null,
      }
    }

    case 'SUBMIT_CANCEL': {
      if (!state.isSubmitting) return state
      return {
        ...state,
        isSubmitting: false,
        activeRequestId: state.activeRequestId + 1,
        apiError: null,
        apiNotice:
          action.notice ??
          'Đã hủy yêu cầu gửi phân tích. Dữ liệu 8 thông số vẫn được giữ nguyên trên màn hình để bạn kiểm tra hoặc gửi lại.',
      }
    }

    case 'LOAD_SAMPLE_PRESET': {
      return {
        ...createInitialWizardState(),
        activeRequestId: state.activeRequestId + 1,
        currentStep: WIZARD_STEP_REVIEW,
        formValues: { ...action.values },
        uciConfirmed: { bp: true, al: true },
        apiNotice:
          'Đã điền sẵn bộ ví dụ minh họa để bạn dùng thử. Hãy kiểm tra lại và đánh dấu xác nhận ở bên dưới trước khi xem kết quả.',
      }
    }

    case 'RESTART_ASSESSMENT': {
      return {
        ...createInitialWizardState(),
        activeRequestId: state.activeRequestId + 1,
        currentStep: 0,
      }
    }

    case 'RESET_ALL': {
      return {
        ...createInitialWizardState(),
        activeRequestId: state.activeRequestId + 1,
      }
    }
  }
}
