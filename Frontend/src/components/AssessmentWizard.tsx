import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ASSESSMENT_FIELD_MAP,
  CKD_FEATURE_ORDER,
  INITIAL_CKD_FORM_VALUES,
  SAMPLE_PRESETS,
} from '../config/assessmentFields.ts'
import { ApiError } from '../services/apiClient.ts'
import { predictCkd } from '../services/ckdApi.ts'
import type {
  BiologicalSex,
  CkdFieldName,
  CkdFormValues,
  CkdPredictPayload,
  CkdPredictResponse,
  CkdValidationErrors,
} from '../types/ckd.ts'
import { prefersReducedMotion } from '../utils/useCountUp.ts'
import {
  normalizeAndValidateForm,
  validateField,
} from '../utils/validation.ts'
import './AssessmentWizard.css'
import { QuickScreeningFlow } from './assessment/QuickScreeningFlow.tsx'
import { ExitConfirmDialog } from './ExitConfirmDialog.tsx'
import {
  ArrowRightIcon,
  CheckCircleIcon,
  CloseIcon,
  HeartPulseIcon,
  ShieldCheckIcon,
} from './Icons.tsx'
import { AssessmentResult } from './results/AssessmentResult.tsx'

interface AssessmentWizardProps {
  onExit: () => void
  onOpenHistory?: () => void
  onAssessmentComplete?: (
    payload: CkdPredictPayload,
    result: CkdPredictResponse
  ) => void
  initialMode?: 'deep' | 'quick'
  startAtQuestions?: boolean
  embedded?: boolean
}

type ConfirmDialogMode = 'exit' | 'restart' | null
type AssessmentMode = 'deep' | 'quick'

interface ClinicalMeta {
  shortCode: string
  displayLabel: string
  unitBadge: string
  summaryUnit: string
  referenceHint: string
  placeholder: string
  isOutOfRange: (raw: string) => boolean
}

const CLINICAL_FIELD_META: Record<CkdFieldName, ClinicalMeta> = {
  age: {
    shortCode: 'AGE',
    displayLabel: 'Tuổi',
    unitBadge: 'tuổi',
    summaryUnit: 'tuổi',
    referenceHint: 'Phạm vi hợp lệ: 1 – 110 tuổi',
    placeholder: 'VD: 52',
    isOutOfRange: () => false,
  },
  bp: {
    shortCode: 'BP',
    displayLabel: 'Huyết áp tâm trương',
    unitBadge: 'mmHg',
    summaryUnit: 'mmHg',
    referenceHint: 'Bình thường: 60 – 80 mmHg',
    placeholder: 'VD: 80',
    isOutOfRange: (raw) => {
      const res = validateField('bp', raw)
      if (!res.valid || typeof res.value !== 'number') return false
      return res.value < 60 || res.value > 80
    },
  },
  htn: {
    shortCode: 'HTN',
    displayLabel: 'Tăng huyết áp',
    unitBadge: '',
    summaryUnit: '',
    referenceHint: 'Tiền sử được bác sĩ chẩn đoán hoặc đang uống thuốc hạ áp',
    placeholder: '',
    isOutOfRange: (raw) => raw === 'yes',
  },
  dm: {
    shortCode: 'DM',
    displayLabel: 'Đái tháo đường',
    unitBadge: '',
    summaryUnit: '',
    referenceHint: 'Tiền sử tiểu đường hoặc rối loạn đường huyết',
    placeholder: '',
    isOutOfRange: (raw) => raw === 'yes',
  },
  sc: {
    shortCode: 'SC',
    displayLabel: 'Creatinine huyết thanh',
    unitBadge: 'mg/dL',
    summaryUnit: 'mg/dL',
    referenceHint: 'Bình thường: 0,6 – 1,2 mg/dL',
    placeholder: 'VD: 1.0',
    isOutOfRange: (raw) => {
      const res = validateField('sc', raw)
      if (!res.valid || typeof res.value !== 'number') return false
      return res.value < 0.6 || res.value > 1.2
    },
  },
  al: {
    shortCode: 'AL',
    displayLabel: 'Albumin niệu',
    unitBadge: 'mức 0–5',
    summaryUnit: '',
    referenceHint: 'Bình thường: Mức 0 (Âm tính)',
    placeholder: '',
    isOutOfRange: (raw) => {
      const res = validateField('al', raw)
      if (!res.valid || typeof res.value !== 'number') return false
      return res.value > 0
    },
  },
  bgr: {
    shortCode: 'BGR',
    displayLabel: 'Đường huyết ngẫu nhiên',
    unitBadge: 'mg/dL',
    summaryUnit: 'mg/dL',
    referenceHint: 'Bình thường: 70 – 140 mg/dL',
    placeholder: 'VD: 110',
    isOutOfRange: (raw) => {
      const res = validateField('bgr', raw)
      if (!res.valid || typeof res.value !== 'number') return false
      return res.value < 70 || res.value > 140
    },
  },
  hemo: {
    shortCode: 'HEMO',
    displayLabel: 'Huyết sắc tố Hemoglobin',
    unitBadge: 'g/dL',
    summaryUnit: 'g/dL',
    referenceHint: 'Bình thường: 12,0 – 17,5 g/dL',
    placeholder: 'VD: 13.8',
    isOutOfRange: (raw) => {
      const res = validateField('hemo', raw)
      if (!res.valid || typeof res.value !== 'number') return false
      return res.value < 12.0 || res.value > 17.5
    },
  },
}

const SUMMARY_DISPLAY_ORDER: readonly CkdFieldName[] = [
  'age',
  'bp',
  'htn',
  'dm',
  'sc',
  'al',
  'bgr',
  'hemo',
] as const

const ALBUMIN_LEVELS = [
  { value: '0', title: 'Mức 0', sub: 'Âm tính' },
  { value: '1', title: 'Mức 1', sub: 'Vết / nhẹ' },
  { value: '2', title: 'Mức 2', sub: 'Trung bình' },
  { value: '3', title: 'Mức 3', sub: 'Rõ' },
  { value: '4', title: 'Mức 4', sub: 'Cao' },
  { value: '5', title: 'Mức 5', sub: 'Rất cao' },
] as const

function formatSummaryDisplayValue(field: CkdFieldName, raw: string): string {
  const trimmed = raw.trim()
  if (trimmed === '') return '—'
  if (field === 'htn' || field === 'dm') {
    return trimmed === 'yes' ? 'Có' : 'Không'
  }
  if (field === 'al') {
    return `Mức ${trimmed}`
  }
  const unit = CLINICAL_FIELD_META[field].summaryUnit
  const viNum = trimmed.replace('.', ',')
  return unit ? `${viNum} ${unit}` : viNum
}

export function AssessmentWizard({
  onExit,
  onOpenHistory,
  onAssessmentComplete,
  initialMode = 'deep',
  embedded = false,
}: AssessmentWizardProps) {
  const [assessmentMode, setAssessmentMode] =
    useState<AssessmentMode>(initialMode)
  const [formValues, setFormValues] = useState<CkdFormValues>(
    INITIAL_CKD_FORM_VALUES
  )
  const [gender, setGender] = useState<BiologicalSex | ''>('')
  const [touched, setTouched] = useState<Partial<Record<CkdFieldName, boolean>>>(
    {}
  )
  const [submittedAttempted, setSubmittedAttempted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [submittedPayload, setSubmittedPayload] =
    useState<CkdPredictPayload | null>(null)
  const [predictionResult, setPredictionResult] =
    useState<CkdPredictResponse | null>(null)
  const [confirmDialogMode, setConfirmDialogMode] =
    useState<ConfirmDialogMode>(null)
  const [summaryInView, setSummaryInView] = useState(false)

  const resultHeadingRef = useRef<HTMLHeadingElement>(null)
  const dialogTriggerRef = useRef<HTMLElement | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const summaryCardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (predictionResult) {
      window.scrollTo({ top: 0, behavior: 'auto' })
      resultHeadingRef.current?.focus()
    }
  }, [predictionResult])

  useEffect(() => {
    if (
      assessmentMode !== 'deep' ||
      Boolean(predictionResult && submittedPayload) ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return
    }
    const target = summaryCardRef.current
    if (!target) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setSummaryInView(entry.isIntersecting)
      },
      { threshold: 0.12 }
    )
    observer.observe(target)
    return () => {
      observer.disconnect()
      setSummaryInView(false)
    }
  }, [assessmentMode, predictionResult, submittedPayload])

  const fieldErrors: CkdValidationErrors = useMemo(() => {
    const next: CkdValidationErrors = {}
    for (const field of CKD_FEATURE_ORDER) {
      if (!submittedAttempted && !touched[field]) continue
      const res = validateField(field, formValues[field])
      if (!res.valid) {
        next[field] = res.error
      }
    }
    return next
  }, [formValues, touched, submittedAttempted])

  const completedCount = useMemo(
    () =>
      CKD_FEATURE_ORDER.filter((field) => formValues[field].trim() !== '')
        .length,
    [formValues]
  )

  const hasAnyInput = completedCount > 0 || gender !== ''

  const abortInFlightRequest = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
  }

  const updateFieldValue = (field: CkdFieldName, value: string) => {
    setFormValues((prev) => ({ ...prev, [field]: value }))
    setApiError(null)
  }

  const markFieldTouched = (field: CkdFieldName) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }))
  }

  const applyPreset = (presetId: 'healthy' | 'high_risk') => {
    const preset = SAMPLE_PRESETS.find((item) => item.id === presetId)
    if (!preset) return
    abortInFlightRequest()
    setFormValues({ ...preset.values })
    setGender(presetId === 'healthy' ? 'female' : 'male')
    setTouched({})
    setSubmittedAttempted(false)
    setApiError(null)
  }

  const clearAllInputs = () => {
    abortInFlightRequest()
    setFormValues(INITIAL_CKD_FORM_VALUES)
    setGender('')
    setTouched({})
    setSubmittedAttempted(false)
    setApiError(null)
  }

  const handleRequestExit = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (!hasAnyInput && !isSubmitting && !predictionResult) {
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
    setIsSubmitting(false)
    setPredictionResult(null)
    setSubmittedPayload(null)
    setApiError(null)
    setTouched({})
    setSubmittedAttempted(false)
    setFormValues(INITIAL_CKD_FORM_VALUES)
    setGender('')

    if (mode === 'exit') {
      onExit()
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleCancelSubmit = () => {
    abortInFlightRequest()
    setIsSubmitting(false)
  }

  const handleAnalyzeSubmit = async (
    event?: React.FormEvent<HTMLFormElement>
  ) => {
    event?.preventDefault()
    if (isSubmitting) return

    setSubmittedAttempted(true)
    setApiError(null)

    const validation = normalizeAndValidateForm(formValues)
    if (!validation.valid) {
      const firstInvalid = SUMMARY_DISPLAY_ORDER.find(
        (field) => validation.errors[field]
      )
      if (firstInvalid) {
        const target =
          document.getElementById(`clinical-input-${firstInvalid}`) ??
          document.getElementById(`clinical-field-${firstInvalid}`)
        target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
        target?.focus()
      }
      return
    }

    abortInFlightRequest()
    const controller = new AbortController()
    abortControllerRef.current = controller
    setIsSubmitting(true)

    const apiPayload: CkdPredictPayload = gender
      ? { ...validation.payload, gender }
      : validation.payload
    const startedAt = Date.now()

    try {
      const result = await predictCkd(apiPayload, {
        signal: controller.signal,
      })

      const minTransitionMs = prefersReducedMotion() ? 0 : 450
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

      if (controller.signal.aborted) return

      setSubmittedPayload(validation.payload)
      setPredictionResult(result)
      onAssessmentComplete?.(validation.payload, result)
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof ApiError && err.code === 'ABORTED')
      ) {
        return
      }
      setApiError(
        err instanceof ApiError
          ? err.userMessage
          : 'Không thể hoàn tất việc phân tích lúc này. Vui lòng thử lại sau ít phút.'
      )
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
      if (!controller.signal.aborted) {
        setIsSubmitting(false)
      }
    }
  }

  const renderNumberInput = (field: Exclude<CkdFieldName, 'htn' | 'dm' | 'al'>) => {
    const cfg = ASSESSMENT_FIELD_MAP[field]
    const meta = CLINICAL_FIELD_META[field]
    const errorMsg = fieldErrors[field]
    const inputId = `clinical-input-${field}`

    return (
      <div id={`clinical-field-${field}`} className="clinical-field">
        <label htmlFor={inputId} className="clinical-field-label">
          <span>{meta.displayLabel}</span>
          <span className="clinical-field-code">{meta.shortCode}</span>
        </label>

        <div
          className={`clinical-input-wrap ${errorMsg ? 'has-error' : ''}`}
        >
          <input
            id={inputId}
            type="text"
            inputMode={cfg.inputMode ?? 'decimal'}
            autoComplete="off"
            placeholder={meta.placeholder}
            value={formValues[field]}
            aria-invalid={Boolean(errorMsg)}
            aria-describedby={
              errorMsg
                ? `${inputId}-error`
                : `${inputId}-ref`
            }
            disabled={isSubmitting}
            onChange={(e) => updateFieldValue(field, e.target.value)}
            onBlur={() => markFieldTouched(field)}
            className="clinical-input"
          />
          <span className="clinical-input-unit" aria-hidden="true">
            {meta.unitBadge}
          </span>
        </div>

        <p id={`${inputId}-ref`} className="clinical-ref-hint">
          {meta.referenceHint}
        </p>

        {errorMsg && (
          <p id={`${inputId}-error`} className="clinical-field-error" role="alert">
            {errorMsg}
          </p>
        )}
      </div>
    )
  }

  const renderYesNoToggle = (field: 'htn' | 'dm') => {
    const meta = CLINICAL_FIELD_META[field]
    const errorMsg = fieldErrors[field]
    const val = formValues[field]

    return (
      <div
        id={`clinical-field-${field}`}
        className="clinical-field"
        role="group"
        aria-labelledby={`clinical-label-${field}`}
      >
        <div id={`clinical-label-${field}`} className="clinical-field-label">
          <span>{meta.displayLabel}</span>
          <span className="clinical-field-code">{meta.shortCode}</span>
        </div>

        <div className={`clinical-toggle-group ${errorMsg ? 'has-error' : ''}`}>
          <button
            id={`clinical-input-${field}`}
            type="button"
            disabled={isSubmitting}
            aria-pressed={val === 'no'}
            className={`clinical-toggle-btn ${val === 'no' ? 'is-selected' : ''}`}
            onClick={() => {
              markFieldTouched(field)
              updateFieldValue(field, 'no')
            }}
          >
            Không
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            aria-pressed={val === 'yes'}
            className={`clinical-toggle-btn ${
              val === 'yes' ? 'is-selected is-selected-warn' : ''
            }`}
            onClick={() => {
              markFieldTouched(field)
              updateFieldValue(field, 'yes')
            }}
          >
            Có
          </button>
        </div>

        <p className="clinical-ref-hint">{meta.referenceHint}</p>

        {errorMsg && (
          <p className="clinical-field-error" role="alert">
            {errorMsg}
          </p>
        )}
      </div>
    )
  }

  const progressPct = Math.round((completedCount / CKD_FEATURE_ORDER.length) * 100)
  const isRestartDialog = confirmDialogMode === 'restart'
  const isResultView = Boolean(predictionResult && submittedPayload)

  const dialogProps = isRestartDialog
    ? {
        title: 'Bạn muốn nhập lại đánh giá mới?',
        description:
          'Toàn bộ 8 chỉ số và kết quả hiện tại sẽ được xóa để bạn nhập hồ sơ kiểm tra mới.',
        cancelLabel: 'Giữ kết quả hiện tại',
        confirmLabel: 'Xóa và kiểm tra mới',
      }
    : isResultView
      ? {
          title: 'Bạn muốn quay về trang chủ?',
          description:
            'Kết quả hiện tại chỉ lưu khi bạn chủ động bấm nút Lưu vào lịch sử theo dõi.',
          cancelLabel: 'Ở lại trang kết quả',
          confirmLabel: 'Quay về trang chủ',
        }
      : {}

  return (
    <div className={`clinical-shell ${embedded ? 'clinical-shell--embedded' : ''}`}>
      {!embedded && (
        <header className="wizard-topbar no-print">
          <div className="container wizard-topbar-inner">
            <div className="wizard-brand">
              <span className="brand-mark brand-mark--sm" aria-hidden="true">
                <img
                  src="/logo.png"
                  alt=""
                  width={28}
                  height={28}
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              </span>
              <div className="wizard-brand-text">
                <span className="wizard-brand-title">KidneyCare</span>
                <span className="wizard-brand-sub">Khai báo chỉ số lâm sàng</span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary wizard-exit-btn"
              onClick={handleRequestExit}
            >
              Thoát về trang chủ
            </button>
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

      {isResultView && predictionResult && submittedPayload ? (
        <div className="clinical-result-wrap">
          <AssessmentResult
            result={predictionResult}
            submittedPayload={submittedPayload}
            gender={gender || undefined}
            headingRef={resultHeadingRef}
            onRequestRestart={handleRequestRestart}
            onRequestExitHome={handleRequestExit}
            onOpenHistory={onOpenHistory}
          />
        </div>
      ) : (
        <div className="clinical-page">
          {/* A. Thanh Tiêu đề & Chuyển đổi Chế độ */}
          <div className="clinical-topbar no-print">
            <div className="clinical-topbar-title-group">
              <h1 className="clinical-title">Đánh giá nguy cơ bệnh thận mạn</h1>
              <p className="clinical-subtitle">
                {assessmentMode === 'deep'
                  ? 'Điền trực tiếp 8 chỉ số từ phiếu khám để hệ thống phân tích nguy cơ và ước tính eGFR.'
                  : 'Chọn nhanh triệu chứng và tiền sử cá nhân khi bạn chưa có phiếu xét nghiệm.'}
              </p>
            </div>

            <div className="clinical-topbar-controls">
              <div
                className="clinical-segmented"
                role="tablist"
                aria-label="Chọn chế độ đánh giá"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={assessmentMode === 'deep'}
                  disabled={isSubmitting}
                  className={`clinical-seg-btn ${
                    assessmentMode === 'deep' ? 'is-active' : ''
                  }`}
                  onClick={() => setAssessmentMode('deep')}
                >
                  Phân tích 8 chỉ số xét nghiệm
                </button>
                <button
                  type="button"
                  id="btn-switch-quick-mode"
                  role="tab"
                  aria-selected={assessmentMode === 'quick'}
                  disabled={isSubmitting}
                  className={`clinical-seg-btn ${
                    assessmentMode === 'quick' ? 'is-active' : ''
                  }`}
                  onClick={() => setAssessmentMode('quick')}
                >
                  Sàng lọc nhanh triệu chứng
                </button>
              </div>
            </div>
          </div>

          {assessmentMode === 'quick' ? (
            <QuickScreeningFlow
              onSwitchToDeepAssessment={() => {
                setAssessmentMode('deep')
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              onOpenHistory={onOpenHistory}
            />
          ) : (
            <form
              id="clinical-intake-form"
              onSubmit={handleAnalyzeSubmit}
              noValidate
              className="clinical-form-root"
            >
              {/* Hàng thao tác nạp dữ liệu mẫu tinh gọn */}
              <div className="clinical-preset-row no-print">
                <span className="clinical-preset-hint">Điền thử nhanh:</span>
                <div className="clinical-preset-actions">
                  <button
                    type="button"
                    data-preset-id="healthy"
                    disabled={isSubmitting}
                    className="clinical-ghost-btn"
                    onClick={() => applyPreset('healthy')}
                  >
                    <CheckCircleIcon size={15} />
                    <span>Nạp mẫu: Khỏe mạnh</span>
                  </button>
                  <button
                    type="button"
                    data-preset-id="high_risk"
                    disabled={isSubmitting}
                    className="clinical-ghost-btn clinical-ghost-btn--warn"
                    onClick={() => applyPreset('high_risk')}
                  >
                    <HeartPulseIcon size={15} />
                    <span>Nạp mẫu: Nguy cơ cao</span>
                  </button>
                  {hasAnyInput && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      className="clinical-ghost-btn clinical-ghost-btn--muted"
                      onClick={clearAllInputs}
                    >
                      <CloseIcon size={14} />
                      <span>Xóa trắng</span>
                    </button>
                  )}
                </div>
              </div>

              {/* B. Bố cục 2 cột bất đối xứng (8/4) */}
              <div className="clinical-grid">
                <div className="clinical-main">
                  {/* Nhóm 1: Thông tin nền & Huyết áp */}
                  <section className="clinical-card" aria-labelledby="group-1-title">
                    <div className="clinical-card-head">
                      <span className="clinical-step-tag">Nhóm 1</span>
                      <h2 id="group-1-title" className="clinical-card-title">
                        Thông tin nền &amp; Huyết áp
                      </h2>
                    </div>

                    <div className="clinical-fields-grid">
                      {renderNumberInput('age')}
                      {renderNumberInput('bp')}
                    </div>

                    <div className="clinical-gender-row">
                      <div className="clinical-field-label">
                        <span>Giới tính sinh học</span>
                        <span className="clinical-field-opt">
                          Tùy chọn · Dùng tính eGFR (CKD-EPI 2021)
                        </span>
                      </div>
                      <div
                        className="clinical-toggle-group clinical-toggle-group--compact"
                        role="group"
                        aria-label="Giới tính sinh học"
                      >
                        <button
                          id="gender-option-male"
                          type="button"
                          disabled={isSubmitting}
                          aria-pressed={gender === 'male'}
                          className={`clinical-toggle-btn ${
                            gender === 'male' ? 'is-selected' : ''
                          }`}
                          onClick={() =>
                            setGender((prev) => (prev === 'male' ? '' : 'male'))
                          }
                        >
                          Nam
                        </button>
                        <button
                          id="gender-option-female"
                          type="button"
                          disabled={isSubmitting}
                          aria-pressed={gender === 'female'}
                          className={`clinical-toggle-btn ${
                            gender === 'female' ? 'is-selected' : ''
                          }`}
                          onClick={() =>
                            setGender((prev) =>
                              prev === 'female' ? '' : 'female'
                            )
                          }
                        >
                          Nữ
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* Nhóm 2: Tiền sử bệnh lý nền */}
                  <section className="clinical-card" aria-labelledby="group-2-title">
                    <div className="clinical-card-head">
                      <span className="clinical-step-tag">Nhóm 2</span>
                      <h2 id="group-2-title" className="clinical-card-title">
                        Tiền sử bệnh lý nền
                      </h2>
                    </div>

                    <div className="clinical-fields-grid">
                      {renderYesNoToggle('htn')}
                      {renderYesNoToggle('dm')}
                    </div>
                  </section>

                  {/* Nhóm 3: Chỉ số xét nghiệm máu & nước tiểu */}
                  <section className="clinical-card" aria-labelledby="group-3-title">
                    <div className="clinical-card-head">
                      <span className="clinical-step-tag clinical-step-tag--sky">
                        Nhóm 3
                      </span>
                      <h2 id="group-3-title" className="clinical-card-title">
                        Chỉ số xét nghiệm máu &amp; nước tiểu
                      </h2>
                    </div>

                    <div className="clinical-fields-grid">
                      {renderNumberInput('sc')}
                      {renderNumberInput('bgr')}
                      {renderNumberInput('hemo')}
                    </div>

                    <div id="clinical-field-al" className="clinical-field clinical-al-block">
                      <div className="clinical-field-label">
                        <span>Albumin niệu</span>
                        <span className="clinical-field-code">AL · Thang 0–5</span>
                      </div>

                      <div
                        className={`clinical-al-grid ${fieldErrors.al ? 'has-error' : ''}`}
                        role="radiogroup"
                        aria-label="Mức Albumin niệu từ 0 đến 5"
                      >
                        {ALBUMIN_LEVELS.map((lvl, idx) => {
                          const selected = formValues.al === lvl.value
                          return (
                            <button
                              key={lvl.value}
                              id={idx === 0 ? 'clinical-input-al' : undefined}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              disabled={isSubmitting}
                              className={`clinical-al-pill ${
                                selected ? 'is-selected' : ''
                              } ${
                                selected && lvl.value !== '0'
                                  ? 'is-selected-warn'
                                  : ''
                              }`}
                              onClick={() => {
                                markFieldTouched('al')
                                updateFieldValue('al', lvl.value)
                              }}
                            >
                              <span className="clinical-al-title">{lvl.title}</span>
                              <span className="clinical-al-sub">{lvl.sub}</span>
                            </button>
                          )
                        })}
                      </div>

                      <p className="clinical-ref-hint">
                        {CLINICAL_FIELD_META.al.referenceHint}
                      </p>

                      {fieldErrors.al && (
                        <p className="clinical-field-error" role="alert">
                          {fieldErrors.al}
                        </p>
                      )}
                    </div>
                  </section>

                  {apiError && (
                    <div className="clinical-api-error" role="alert">
                      <strong>Không thể phân tích lúc này:</strong> {apiError}
                    </div>
                  )}
                </div>

                {/* Cột phụ bên phải (Sticky Live Clinical Summary Card) */}
                <aside className="clinical-aside" aria-label="Tóm tắt khai báo lâm sàng">
                  <div ref={summaryCardRef} className="clinical-summary-card">
                    <div className="clinical-summary-head">
                      <h2 className="clinical-summary-title">Tóm tắt hồ sơ</h2>
                      <span className="clinical-progress-badge">
                        {completedCount} / {CKD_FEATURE_ORDER.length} chỉ số đã nhập
                      </span>
                    </div>

                    <div
                      className="clinical-progress-track"
                      role="progressbar"
                      aria-valuenow={completedCount}
                      aria-valuemin={0}
                      aria-valuemax={CKD_FEATURE_ORDER.length}
                      aria-label="Tiến độ nhập 8 chỉ số lâm sàng"
                    >
                      <div
                        className="clinical-progress-fill"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <ul className="clinical-summary-list">
                      {SUMMARY_DISPLAY_ORDER.map((field) => {
                        const raw = formValues[field]
                        const filled = raw.trim() !== ''
                        const meta = CLINICAL_FIELD_META[field]
                        const outOfRange = filled && meta.isOutOfRange(raw)
                        const hasError = Boolean(fieldErrors[field])

                        return (
                          <li key={field} className="clinical-summary-item">
                            <span className="clinical-summary-name">
                              {meta.displayLabel}{' '}
                              <span className="clinical-summary-code">
                                ({meta.shortCode})
                              </span>
                            </span>

                            <span
                              className={`clinical-summary-val ${
                                !filled
                                  ? 'is-empty'
                                  : hasError
                                    ? 'is-error'
                                    : ''
                              }`}
                            >
                              {outOfRange && !hasError && (
                                <span
                                  className="clinical-amber-dot"
                                  title="Ngoài ngưỡng tham chiếu thông thường"
                                  aria-label="Ngoài ngưỡng tham chiếu"
                                />
                              )}
                              <span>{formatSummaryDisplayValue(field, raw)}</span>
                            </span>
                          </li>
                        )
                      })}
                    </ul>

                    {gender && (
                      <div className="clinical-summary-sex">
                        <span>Giới tính tính eGFR:</span>
                        <strong>{gender === 'female' ? 'Nữ' : 'Nam'}</strong>
                      </div>
                    )}

                    <div className="clinical-summary-cta-wrap">
                      <button
                        id="clinical-submit-btn"
                        type="submit"
                        disabled={isSubmitting}
                        className="clinical-submit-btn"
                      >
                        {isSubmitting ? (
                          <>
                            <span className="clinical-btn-spinner" aria-hidden="true" />
                            <span>Đang phân tích dữ liệu...</span>
                          </>
                        ) : (
                          <>
                            <span>Phân tích &amp; Dự báo nguy cơ</span>
                            <ArrowRightIcon size={18} />
                          </>
                        )}
                      </button>

                      {isSubmitting && (
                        <button
                          type="button"
                          className="clinical-cancel-btn"
                          onClick={handleCancelSubmit}
                        >
                          Hủy phân tích
                        </button>
                      )}
                    </div>

                    <p className="clinical-summary-note">
                      <ShieldCheckIcon size={15} />
                      <span>
                        Dữ liệu chỉ dùng để phân tích tham khảo, không thay thế chẩn đoán của
                        bác sĩ.
                      </span>
                    </p>
                  </div>
                </aside>
              </div>

              {/* Thanh nút cố định đáy màn hình trên Mobile (< 1024px) */}
              <div
                className={`clinical-mobile-submit-bar no-print ${
                  summaryInView && assessmentMode === 'deep' ? 'is-hidden' : ''
                }`.trim()}
                aria-hidden={summaryInView && assessmentMode === 'deep'}
              >
                <div className="clinical-mobile-submit-meta">
                  <span className="clinical-mobile-submit-count">
                    {completedCount}/8 chỉ số
                  </span>
                  <span className="clinical-mobile-submit-sub">Đã sẵn sàng kiểm tra</span>
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting || (summaryInView && assessmentMode === 'deep')}
                  tabIndex={summaryInView && assessmentMode === 'deep' ? -1 : undefined}
                  className="clinical-submit-btn clinical-submit-btn--mobile"
                >
                  <span>
                    {isSubmitting ? 'Đang phân tích...' : 'Phân tích & Dự báo nguy cơ'}
                  </span>
                  {!isSubmitting && <ArrowRightIcon size={17} />}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
