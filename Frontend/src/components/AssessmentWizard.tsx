import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  ASSESSMENT_FIELD_MAP,
  CKD_FEATURE_ORDER,
  SAMPLE_PRESETS,
} from '../config/assessmentFields.ts'
import { INDICATOR_GUIDES } from '../config/indicatorGuides.ts'
import { ApiError } from '../services/apiClient.ts'
import { predictCkd } from '../services/ckdApi.ts'
import type { BiologicalSex, CkdFieldName, CkdPredictPayload } from '../types/ckd.ts'
import { prefersReducedMotion } from '../utils/useCountUp.ts'
import {
  assessmentWizardReducer,
  countCompletedFields,
  createInitialWizardState,
  getReviewPreparationOutcome,
  getStepValidationOutcome,
  hasWizardInput,
  TOTAL_WIZARD_QUESTIONS,
  WIZARD_STEP_INTRO,
  WIZARD_STEP_RESULT,
  WIZARD_STEP_REVIEW,
} from '../utils/wizardState.ts'
import { AssessmentProgress } from './AssessmentProgress.tsx'
import './AssessmentWizard.css'
import { AlbuminField } from './assessment/AlbuminField.tsx'
import { AssessmentReview } from './assessment/AssessmentReview.tsx'
import { NumberField } from './assessment/NumberField.tsx'
import { QuickScreeningFlow } from './assessment/QuickScreeningFlow.tsx'
import { YesNoField } from './assessment/YesNoField.tsx'
import { ExitConfirmDialog } from './ExitConfirmDialog.tsx'
import { ArrowRightIcon, HeartPulseIcon } from './Icons.tsx'
import { AssessmentResult } from './results/AssessmentResult.tsx'

interface AssessmentWizardProps {
  onExit: () => void
  onOpenHistory?: () => void
  initialMode?: 'deep' | 'quick'
  startAtQuestions?: boolean
  embedded?: boolean
}

type ConfirmDialogMode = 'exit' | 'restart' | null
type AssessmentMode = 'deep' | 'quick'

export function AssessmentWizard({
  onExit,
  onOpenHistory,
  initialMode = 'deep',
  startAtQuestions = false,
  embedded = false,
}: AssessmentWizardProps) {
  const [state, dispatch] = useReducer(
    assessmentWizardReducer,
    undefined,
    () =>
      startAtQuestions && initialMode === 'deep'
        ? { ...createInitialWizardState(), currentStep: 0 }
        : createInitialWizardState()
  )
  const [confirmDialogMode, setConfirmDialogMode] =
    useState<ConfirmDialogMode>(null)
  const [assessmentMode, setAssessmentMode] =
    useState<AssessmentMode>(initialMode)
  const [gender, setGender] = useState<BiologicalSex | ''>('')
  const [genderError, setGenderError] = useState<string | null>(null)
  const [stepDirection, setStepDirection] = useState<'forward' | 'backward'>('forward')

  const stepHeadingRef = useRef<HTMLHeadingElement>(null)
  const dialogTriggerRef = useRef<HTMLElement | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const nextRequestIdRef = useRef(1)

  const {
    currentStep,
    formValues,
    errors,
    uciErrors,
    warningConfirmErrors,
    warnings,
    confirmedWarnings,
    uciConfirmed,
    unknownFields,
    editingFromReview,
    lastEditedField,
    finalConfirmed,
    finalConfirmError,
    isSubmitting,
    apiError,
    apiNotice,
    submittedPayload,
    predictionResult,
  } = state

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (currentStep === WIZARD_STEP_REVIEW && lastEditedField) {
      const editedField = lastEditedField
      dispatch({ type: 'CLEAR_LAST_EDITED_FIELD' })
      requestAnimationFrame(() => {
        const editBtn = document.getElementById(`edit-btn-${editedField}`)
        if (editBtn) {
          editBtn.scrollIntoView({ block: 'center', behavior: 'auto' })
          editBtn.focus()
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' })
          stepHeadingRef.current?.focus()
        }
      })
      return
    }

    window.scrollTo({ top: 0, behavior: 'auto' })
    stepHeadingRef.current?.focus()
  }, [currentStep, lastEditedField])

  const hasAnyInput = hasWizardInput(state) || gender !== ''

  const completedCount = useMemo(
    () =>
      countCompletedFields({
        formValues,
        unknownFields,
        confirmedWarnings,
        uciConfirmed,
      }),
    [formValues, unknownFields, confirmedWarnings, uciConfirmed]
  )

  const currentFieldName: CkdFieldName | null =
    currentStep >= 0 && currentStep < TOTAL_WIZARD_QUESTIONS
      ? CKD_FEATURE_ORDER[currentStep]
      : null

  const currentField = currentFieldName
    ? ASSESSMENT_FIELD_MAP[currentFieldName]
    : null

  const abortInFlightRequest = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
  }

  const handleRequestExit = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (!hasAnyInput && !isSubmitting) {
      onExit()
      return
    }
    dialogTriggerRef.current = event.currentTarget
    setConfirmDialogMode('exit')
  }

  const handleRequestRestart = (event: React.MouseEvent<HTMLButtonElement>) => {
    dialogTriggerRef.current = event.currentTarget
    setConfirmDialogMode('restart')
  }

  const handleCancelDialog = () => {
    setConfirmDialogMode(null)
    requestAnimationFrame(() => {
      dialogTriggerRef.current?.focus()
    })
  }

  const handleConfirmDialog = () => {
    const mode = confirmDialogMode
    abortInFlightRequest()
    setConfirmDialogMode(null)
    setGender('')
    setGenderError(null)

    if (mode === 'restart') {
      setStepDirection('backward')
      dispatch({ type: 'RESTART_ASSESSMENT' })
      return
    }

    dispatch({ type: 'RESET_ALL' })
    onExit()
  }

  const handleNextOrSaveQuestion = () => {
    const outcome = getStepValidationOutcome(state)
    if (currentFieldName === 'age' && !gender) {
      setGenderError(
        'Vui lòng chọn giới tính sinh học (Nam hoặc Nữ) để hệ thống tính chỉ số lọc cầu thận (eGFR).'
      )
      if (!outcome.ok) {
        dispatch({ type: 'VALIDATE_AND_ADVANCE_STEP' })
      }
      return
    }
    setStepDirection('forward')
    dispatch({ type: 'VALIDATE_AND_ADVANCE_STEP' })
    if (!outcome.ok) {
      if (outcome.focusTarget === 'warning_confirm') {
        document.getElementById(`confirm-warning-${outcome.fieldName}`)?.focus()
      } else if (outcome.focusTarget === 'uci_confirm') {
        document.getElementById(`confirm-uci-${outcome.fieldName}`)?.focus()
      }
    }
  }

  const handleCancelSubmit = () => {
    abortInFlightRequest()
    dispatch({ type: 'SUBMIT_CANCEL' })
  }

  const handleConfirmAndSubmit = async () => {
    if (isSubmitting) return

    const prep = getReviewPreparationOutcome(state)
    dispatch({ type: 'VALIDATE_AND_PREPARE_REVIEW' })

    if (!prep.ok) {
      if (prep.finalConfirmError) {
        document.getElementById('confirm-final-review')?.focus()
      }
      return
    }

    abortInFlightRequest()
    const controller = new AbortController()
    abortControllerRef.current = controller
    const requestId = nextRequestIdRef.current
    nextRequestIdRef.current += 1

    dispatch({
      type: 'SUBMIT_START',
      requestId,
      payload: prep.payload,
    })

    const apiPayload: CkdPredictPayload = gender
      ? { ...prep.payload, gender }
      : prep.payload
    const startedAt = Date.now()

    try {
      const result = await predictCkd(apiPayload, {
        signal: controller.signal,
      })

      const minTransitionMs = prefersReducedMotion() ? 0 : 700
      const remainingMs = minTransitionMs - (Date.now() - startedAt)
      if (remainingMs > 0 && !controller.signal.aborted) {
        await new Promise<void>((resolve) => {
          const timerId = window.setTimeout(() => {
            controller.signal.removeEventListener('abort', onAbort)
            resolve()
          }, remainingMs)
          const onAbort = () => {
            window.clearTimeout(timerId)
            resolve()
          }
          controller.signal.addEventListener('abort', onAbort, { once: true })
        })
      }

      if (controller.signal.aborted) {
        return
      }

      dispatch({
        type: 'SUBMIT_SUCCESS',
        requestId,
        payload: prep.payload,
        result,
      })
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof ApiError && err.code === 'ABORTED')
      ) {
        return
      }
      const message =
        err instanceof ApiError
          ? err.userMessage
          : 'Không thể hoàn tất việc phân tích lúc này. Vui lòng thử lại sau ít phút.'
      dispatch({
        type: 'SUBMIT_ERROR',
        requestId,
        message,
      })
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
    }
  }

  const isRestartDialog = confirmDialogMode === 'restart'
  const isResultDialog = currentStep === WIZARD_STEP_RESULT

  const dialogProps = isRestartDialog
    ? {
        title: 'Bạn muốn bắt đầu kiểm tra lại từ đầu?',
        description:
          '8 chỉ số và kết quả hiện tại trên màn hình sẽ được xóa để bạn nhập lại lần kiểm tra mới.',
        cancelLabel: 'Giữ kết quả hiện tại',
        confirmLabel: 'Xóa và kiểm tra lại',
      }
    : isResultDialog
      ? {
          title: 'Bạn muốn quay về trang chủ?',
          description:
            'Kết quả hiện tại chưa được lưu vào sổ theo dõi (nếu bạn chưa bấm nút Lưu) và sẽ đóng lại khi bạn quay về trang chủ.',
          cancelLabel: 'Ở lại màn hình kết quả',
          confirmLabel: 'Quay về trang chủ',
        }
      : {}

  return (
    <div className={`wizard-shell ${embedded ? 'wizard-shell--embedded' : ''}`}>
      {!embedded && (
        <a href="#wizard-main" className="skip-link">
          Chuyển đến nội dung kiểm tra
        </a>
      )}

      {!embedded && (
        <header className="wizard-topbar no-print">
          <div className="container wizard-topbar-inner">
            <div className="wizard-brand">
              <span className="brand-mark brand-mark--sm" aria-hidden="true">
                <HeartPulseIcon size={20} />
              </span>
              <div className="wizard-brand-text">
                <span className="wizard-brand-title">KidneyCare</span>
                <span className="wizard-brand-sub">Kiểm tra chỉ số từng bước</span>
              </div>
            </div>

            <div className="wizard-topbar-actions">
              {onOpenHistory && (
                <button
                  type="button"
                  className="btn btn-secondary wizard-history-btn"
                  onClick={onOpenHistory}
                >
                  Lịch sử theo dõi
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary wizard-exit-btn"
                aria-label="Thoát về trang chủ"
                onClick={handleRequestExit}
              >
                <span className="wizard-exit-label-full">Thoát về trang chủ</span>
                <span className="wizard-exit-label-short" aria-hidden="true">
                  Thoát
                </span>
              </button>
            </div>
          </div>
        </header>
      )}

      <ExitConfirmDialog
        open={confirmDialogMode !== null}
        title={dialogProps.title}
        description={dialogProps.description}
        cancelLabel={dialogProps.cancelLabel}
        confirmLabel={dialogProps.confirmLabel}
        onCancel={handleCancelDialog}
        onConfirm={handleConfirmDialog}
      />

      <main id="wizard-main" className="wizard-main">
        <div
          className={`wizard-container ${
            currentStep === WIZARD_STEP_RESULT ? 'wizard-container--result' : ''
          }`.trim()}
        >
          {embedded &&
            currentStep !== WIZARD_STEP_RESULT &&
            (assessmentMode === 'quick' || currentStep !== WIZARD_STEP_INTRO) && (
            <div
              className="wizard-embedded-modebar no-print"
              role="tablist"
              aria-label="Chuyển đổi hình thức kiểm tra"
            >
              <button
                type="button"
                role="tab"
                aria-selected={assessmentMode === 'quick'}
                disabled={isSubmitting}
                className={`wizard-embedded-tab ${
                  assessmentMode === 'quick' ? 'is-active' : ''
                }`}
                onClick={() => setAssessmentMode('quick')}
              >
                Kiểm tra nhanh qua triệu chứng
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={assessmentMode === 'deep'}
                disabled={isSubmitting}
                className={`wizard-embedded-tab ${
                  assessmentMode === 'deep' ? 'is-active' : ''
                }`}
                onClick={() => setAssessmentMode('deep')}
              >
                Phân tích chi tiết qua 8 chỉ số
              </button>
            </div>
          )}

          {assessmentMode === 'quick' ? (
            <QuickScreeningFlow
              onBackToModeSelect={() => {
                setAssessmentMode('deep')
                window.scrollTo({ top: 0, behavior: 'auto' })
              }}
              onSwitchToDeepAssessment={() => {
                setAssessmentMode('deep')
                setStepDirection('forward')
                dispatch({ type: 'START_QUESTIONS' })
              }}
              onOpenHistory={onOpenHistory}
            />
          ) : (
            <>
              {currentStep >= 0 && currentStep <= WIZARD_STEP_REVIEW && (
                <AssessmentProgress
                  currentStepIndex={currentStep}
                  totalQuestions={TOTAL_WIZARD_QUESTIONS}
                  completedCount={completedCount}
                  currentLabel={
                    currentField ? currentField.shortLabel : 'Kiểm tra lại thông tin'
                  }
                  isReview={currentStep === WIZARD_STEP_REVIEW}
                  currentPhase={currentField?.phase}
                />
              )}

              {/* Màn hình giới thiệu ngắn + Chọn luồng đánh giá */}
              {currentStep === WIZARD_STEP_INTRO && (
                <section
                  key="wizard-intro"
                  className="wizard-panel view-transition-enter"
                  aria-labelledby="wizard-intro-heading"
                >
                  <h1
                    id="wizard-intro-heading"
                    ref={stepHeadingRef}
                    tabIndex={-1}
                    className="wizard-heading"
                  >
                    Chọn cách kiểm tra sức khỏe thận phù hợp với bạn
                  </h1>

                  <p className="wizard-lead">
                    Nếu đã có phiếu xét nghiệm máu và nước tiểu, bạn sẽ nhập 8 câu hỏi
                    ngắn chia thành 3 nhóm. Bạn luôn có thể quay lại sửa mà không bị mất
                    thông tin đã điền.
                  </p>

                  <div className="mode-selector-block">
                    <p className="mode-selector-title">Chọn hình thức kiểm tra:</p>
                    <div
                      className="mode-selector-grid"
                      role="group"
                      aria-label="Chọn hình thức kiểm tra"
                    >
                      <button
                        type="button"
                        className="mode-card is-active"
                        aria-pressed="true"
                        onClick={() => setAssessmentMode('deep')}
                      >
                        <span className="mode-card-tag">Khi đã có phiếu xét nghiệm</span>
                        <span className="mode-card-name">
                          Phân tích chi tiết qua 8 chỉ số
                        </span>
                        <span className="mode-card-desc">
                          Phù hợp khi bạn có kết quả khám sức khỏe, giúp ước tính mức độ
                          nguy cơ và giải thích những chỉ số ảnh hưởng chính.
                        </span>
                      </button>

                      <button
                        type="button"
                        id="btn-switch-quick-mode"
                        className="mode-card"
                        aria-pressed="false"
                        onClick={() => {
                          setAssessmentMode('quick')
                          window.scrollTo({ top: 0, behavior: 'auto' })
                        }}
                      >
                        <span className="mode-card-tag">Chưa cần phiếu xét nghiệm</span>
                        <span className="mode-card-name">
                          Kiểm tra nhanh qua triệu chứng
                        </span>
                        <span className="mode-card-desc">
                          Dành cho người chưa đi xét nghiệm: trả lời nhanh về tuổi, huyết
                          áp và các dấu hiệu thường gặp để nhận gợi ý chăm sóc phù hợp.
                        </span>
                      </button>
                    </div>
                  </div>

                  <div
                    className="preset-bar"
                    role="group"
                    aria-label="Dùng thử bằng ví dụ mẫu"
                  >
                    <span className="preset-bar-label">Hoặc xem thử ví dụ mẫu:</span>
                    {SAMPLE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        data-preset-id={preset.id}
                        className={`preset-btn ${
                          preset.id === 'high_risk' ? 'preset-btn--elevated' : ''
                        }`}
                        title={preset.description}
                        onClick={() => {
                          setGender('male')
                          setGenderError(null)
                          setStepDirection('forward')
                          dispatch({ type: 'LOAD_SAMPLE_PRESET', values: preset.values })
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="wizard-research-box" role="note">
                    <strong>Lưu ý y khoa:</strong> Trợ lý đánh giá nguy cơ chỉ cung cấp
                    thông tin tham khảo giúp bạn chăm sóc sức khỏe chủ động,{' '}
                    <strong>không thay thế việc thăm khám và chẩn đoán của bác sĩ</strong>.
                  </div>

                  <ul className="wizard-intro-list">
                    <li>Hệ thống không tự điền sẵn con số hay tự chọn Có/Không thay bạn.</li>
                    <li>
                      Thông tin sức khỏe của bạn luôn được giữ riêng tư và chỉ lưu lại để
                      theo dõi về sau khi bạn chủ động bấm nút lưu.
                    </li>
                    <li>
                      Nếu chưa cầm phiếu xét nghiệm trên tay, bạn hãy chọn mục Kiểm tra
                      nhanh qua triệu chứng ở trên.
                    </li>
                  </ul>

                  <div className="wizard-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleRequestExit}
                    >
                      Quay lại trang chủ
                    </button>
                    <div className="wizard-actions-right">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          setStepDirection('forward')
                          dispatch({ type: 'START_QUESTIONS' })
                        }}
                      >
                        <span>Bắt đầu kiểm tra</span>
                        <ArrowRightIcon size={20} />
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* Màn hình 8 câu hỏi chuyên biệt (hỗ trợ cả chế độ chỉnh sửa trực tiếp từ Review) */}
              {currentField && currentFieldName && (
                <section
                  key={`wizard-step-${currentStep}`}
                  className={`wizard-panel ${
                    stepDirection === 'backward'
                      ? 'wizard-step-backward'
                      : 'wizard-step-forward'
                  }`}
                  aria-labelledby="wizard-step-heading"
                >
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      handleNextOrSaveQuestion()
                    }}
                    noValidate
                  >
                    {editingFromReview && (
                      <p className="wizard-edit-badge">
                        Đang chỉnh sửa trực tiếp từ màn hình kiểm tra lại
                      </p>
                    )}

                    <h1
                      id="wizard-step-heading"
                      ref={stepHeadingRef}
                      tabIndex={-1}
                      className="wizard-heading"
                    >
                      {currentField.questionTitle}
                    </h1>

                    {currentStep === 0 && !editingFromReview && (
                      <div
                        className="preset-bar"
                        role="group"
                        aria-label="Dùng thử bằng ví dụ mẫu"
                      >
                        <span className="preset-bar-label">Xem thử ví dụ:</span>
                        {SAMPLE_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            className={`preset-btn ${
                              preset.id === 'high_risk' ? 'preset-btn--elevated' : ''
                            }`}
                            onClick={() => {
                              setGender('male')
                              setGenderError(null)
                              setStepDirection('forward')
                              dispatch({
                                type: 'LOAD_SAMPLE_PRESET',
                                values: preset.values,
                              })
                            }}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    )}

                {currentFieldName === 'al' ? (
                  <AlbuminField
                    field={currentField}
                    guide={INDICATOR_GUIDES.al}
                    value={formValues.al}
                    error={errors.al}
                    uciConfirmed={Boolean(uciConfirmed.al)}
                    uciError={uciErrors.al}
                    isUnknown={Boolean(unknownFields.al)}
                    onChange={(value) =>
                      dispatch({ type: 'CHANGE_VALUE', fieldName: 'al', value })
                    }
                    onUciConfirmChange={(confirmed) =>
                      dispatch({
                        type: 'SET_UCI_CONFIRMED',
                        fieldName: 'al',
                        confirmed,
                      })
                    }
                    onToggleUnknown={() =>
                      dispatch({ type: 'TOGGLE_UNKNOWN', fieldName: 'al' })
                    }
                  />
                ) : currentField.kind === 'yes_no' ? (
                  <YesNoField
                    field={currentField}
                    guide={INDICATOR_GUIDES[currentFieldName]}
                    value={formValues[currentFieldName]}
                    error={errors[currentFieldName]}
                    isUnknown={Boolean(unknownFields[currentFieldName])}
                    onSelectValue={(value) =>
                      dispatch({
                        type: 'CHANGE_VALUE',
                        fieldName: currentFieldName,
                        value,
                      })
                    }
                    onSelectUnknown={() =>
                      dispatch({
                        type: 'SET_UNKNOWN',
                        fieldName: currentFieldName,
                        isUnknown: true,
                      })
                    }
                  />
                ) : (
                  <NumberField
                    field={currentField}
                    guide={INDICATOR_GUIDES[currentFieldName]}
                    value={formValues[currentFieldName]}
                    error={errors[currentFieldName]}
                    warning={warnings[currentFieldName]}
                    warningError={warningConfirmErrors[currentFieldName]}
                    warningConfirmed={Boolean(confirmedWarnings[currentFieldName])}
                    uciConfirmed={Boolean(uciConfirmed[currentFieldName])}
                    uciError={uciErrors[currentFieldName]}
                    isUnknown={Boolean(unknownFields[currentFieldName])}
                    onChange={(value) =>
                      dispatch({
                        type: 'CHANGE_VALUE',
                        fieldName: currentFieldName,
                        value,
                      })
                    }
                    onConfirmWarningChange={(confirmed) =>
                      dispatch({
                        type: 'SET_WARNING_CONFIRMED',
                        fieldName: currentFieldName,
                        confirmed,
                      })
                    }
                    onUciConfirmChange={(confirmed) =>
                      dispatch({
                        type: 'SET_UCI_CONFIRMED',
                        fieldName: currentFieldName,
                        confirmed,
                      })
                    }
                    onToggleUnknown={() =>
                      dispatch({
                        type: 'TOGGLE_UNKNOWN',
                        fieldName: currentFieldName,
                      })
                    }
                  />
                )}

                {currentFieldName === 'age' && (
                  <div
                    className="wizard-gender-block"
                    role="radiogroup"
                    aria-labelledby="gender-group-label"
                  >
                    <p id="gender-group-label" className="wizard-gender-title">
                      Giới tính sinh học
                    </p>
                    <p className="wizard-gender-hint">
                      Dùng để tính chỉ số lọc cầu thận ước tính (eGFR) chính xác hơn theo
                      chuẩn y khoa.
                    </p>
                    <div className="wizard-gender-grid">
                      <label
                        id="gender-option-male"
                        className={`wizard-radio-card ${
                          gender === 'male' ? 'is-selected' : ''
                        }`}
                      >
                        <input
                          type="radio"
                          name="biological_sex"
                          value="male"
                          checked={gender === 'male'}
                          onChange={() => {
                            setGender('male')
                            setGenderError(null)
                          }}
                          className="wizard-radio-input"
                        />
                        <span>Nam</span>
                      </label>
                      <label
                        id="gender-option-female"
                        className={`wizard-radio-card ${
                          gender === 'female' ? 'is-selected' : ''
                        }`}
                      >
                        <input
                          type="radio"
                          name="biological_sex"
                          value="female"
                          checked={gender === 'female'}
                          onChange={() => {
                            setGender('female')
                            setGenderError(null)
                          }}
                          className="wizard-radio-input"
                        />
                        <span>Nữ</span>
                      </label>
                    </div>
                    {genderError && (
                      <div id="gender-error-msg" className="wizard-error" role="alert">
                        {genderError}
                      </div>
                    )}
                  </div>
                )}

                <div className="wizard-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setStepDirection('backward')
                      dispatch({ type: 'PREVIOUS_STEP' })
                    }}
                  >
                    {editingFromReview ? 'Hủy sửa' : 'Quay lại'}
                  </button>
                  <div className="wizard-actions-right">
                    <button type="submit" className="btn btn-primary">
                      <span>
                        {editingFromReview
                          ? 'Lưu thay đổi'
                          : currentStep === TOTAL_WIZARD_QUESTIONS - 1
                            ? 'Xem lại thông tin'
                            : 'Tiếp tục'}
                      </span>
                      <ArrowRightIcon size={20} />
                    </button>
                  </div>
                </div>
              </form>
            </section>
          )}

          {/* Màn hình Review tích hợp FastAPI */}
          {currentStep === WIZARD_STEP_REVIEW && (
            <AssessmentReview
              animClassName="wizard-step-forward"
              formValues={formValues}
              gender={gender || undefined}
              unknownFields={unknownFields}
              confirmedWarnings={confirmedWarnings}
              uciConfirmed={uciConfirmed}
              finalConfirmed={finalConfirmed}
              finalConfirmError={finalConfirmError}
              reviewErrors={errors}
              isSubmitting={isSubmitting}
              apiError={apiError}
              apiNotice={apiNotice}
              headingRef={stepHeadingRef}
              onEditField={(fieldName, stepIndex) => {
                abortInFlightRequest()
                setStepDirection('backward')
                dispatch({ type: 'START_DIRECT_EDIT', fieldName, stepIndex })
              }}
              onFinalConfirmChange={(checked) => {
                if (!checked) abortInFlightRequest()
                dispatch({ type: 'SET_FINAL_CONFIRMED', checked })
              }}
              onBackToLastQuestion={() => {
                abortInFlightRequest()
                setStepDirection('backward')
                dispatch({ type: 'BACK_TO_LAST_QUESTION' })
              }}
              onConfirmSubmit={handleConfirmAndSubmit}
              onCancelSubmit={handleCancelSubmit}
            />
          )}

          {/* Màn hình kết quả phân loại mô hình (Bước 7.5) */}
          {currentStep === WIZARD_STEP_RESULT &&
            predictionResult &&
            submittedPayload && (
              <AssessmentResult
                result={predictionResult}
                submittedPayload={submittedPayload}
                gender={gender || undefined}
                headingRef={stepHeadingRef}
                onRequestRestart={handleRequestRestart}
                onRequestExitHome={handleRequestExit}
                onOpenHistory={onOpenHistory}
              />
            )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
