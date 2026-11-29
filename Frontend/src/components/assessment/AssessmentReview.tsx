import {
  ASSESSMENT_FIELD_MAP,
  CKD_FEATURE_ORDER,
} from '../../config/assessmentFields.ts'
import type {
  BiologicalSex,
  CkdFieldName,
  CkdFormValues,
  CkdValidationErrors,
} from '../../types/ckd.ts'
import { validateField } from '../../utils/validation.ts'
import { HeartPulseIcon } from '../Icons.tsx'

interface AssessmentReviewProps {
  animClassName?: string
  formValues: CkdFormValues
  gender?: BiologicalSex
  unknownFields: Partial<Record<CkdFieldName, boolean>>
  confirmedWarnings: Partial<Record<CkdFieldName, boolean>>
  uciConfirmed: Partial<Record<CkdFieldName, boolean>>
  finalConfirmed: boolean
  finalConfirmError?: string
  reviewErrors: CkdValidationErrors
  isSubmitting: boolean
  apiError: string | null
  apiNotice: string | null
  headingRef: React.RefObject<HTMLHeadingElement | null>
  onEditField: (fieldName: CkdFieldName, stepIndex: number) => void
  onFinalConfirmChange: (checked: boolean) => void
  onBackToLastQuestion: () => void
  onConfirmSubmit: () => void
  onCancelSubmit: () => void
}

function formatVietnameseDecimal(num: number): string {
  // Giữ nguyên độ chính xác số thực tế, không làm tròn, không thêm dấu phân cách hàng nghìn
  return String(num).replace('.', ',')
}

interface FormattedReviewEntry {
  primaryDisplay: string
  originalInput?: string
  normalizedDisplay?: string
  needsWarningConfirm: boolean
  warningConfirmed: boolean
  needsUciConfirm: boolean
  uciConfirmed: boolean
}

function getFormattedEntry(
  fieldName: CkdFieldName,
  formValues: CkdFormValues,
  unknownFields: Partial<Record<CkdFieldName, boolean>>,
  confirmedWarnings: Partial<Record<CkdFieldName, boolean>>,
  uciConfirmed: Partial<Record<CkdFieldName, boolean>>
): FormattedReviewEntry {
  const cfg = ASSESSMENT_FIELD_MAP[fieldName]

  if (unknownFields[fieldName]) {
    return {
      primaryDisplay: 'Chưa có thông tin (Tôi không biết)',
      needsWarningConfirm: false,
      warningConfirmed: false,
      needsUciConfirm: false,
      uciConfirmed: false,
    }
  }

  const raw = formValues[fieldName].trim()
  if (raw === '') {
    return {
      primaryDisplay: 'Chưa nhập',
      needsWarningConfirm: false,
      warningConfirmed: false,
      needsUciConfirm: Boolean(cfg.requiresUciCompatibilityConfirm),
      uciConfirmed: Boolean(uciConfirmed[fieldName]),
    }
  }

  if (cfg.kind === 'yes_no') {
    const lower = raw.toLowerCase()
    const display =
      lower === 'yes' ? 'Có' : lower === 'no' ? 'Không' : raw
    return {
      primaryDisplay: display,
      needsWarningConfirm: false,
      warningConfirmed: false,
      needsUciConfirm: false,
      uciConfirmed: false,
    }
  }

  const res = validateField(fieldName, raw)
  if (!res.valid) {
    return {
      primaryDisplay: raw,
      needsWarningConfirm: false,
      warningConfirmed: false,
      needsUciConfirm: Boolean(cfg.requiresUciCompatibilityConfirm),
      uciConfirmed: Boolean(uciConfirmed[fieldName]),
    }
  }

  if (fieldName === 'al') {
    return {
      primaryDisplay: `Mức ${res.value}`,
      needsWarningConfirm: false,
      warningConfirmed: false,
      needsUciConfirm: true,
      uciConfirmed: Boolean(uciConfirmed.al),
    }
  }

  const numVal = typeof res.value === 'number' ? res.value : Number(res.value)
  const unitSuffix = cfg.unit ? ` ${cfg.unit}` : ''
  const formattedNumber = formatVietnameseDecimal(numVal)
  const primaryDisplay = `${formattedNumber}${unitSuffix}`

  if (res.warning) {
    return {
      primaryDisplay,
      originalInput: raw,
      normalizedDisplay: primaryDisplay,
      needsWarningConfirm: true,
      warningConfirmed: Boolean(confirmedWarnings[fieldName]),
      needsUciConfirm: Boolean(cfg.requiresUciCompatibilityConfirm),
      uciConfirmed: Boolean(uciConfirmed[fieldName]),
    }
  }

  return {
    primaryDisplay,
    needsWarningConfirm: false,
    warningConfirmed: false,
    needsUciConfirm: Boolean(cfg.requiresUciCompatibilityConfirm),
    uciConfirmed: Boolean(uciConfirmed[fieldName]),
  }
}

export function AssessmentReview({
  animClassName,
  formValues,
  gender,
  unknownFields,
  confirmedWarnings,
  uciConfirmed,
  finalConfirmed,
  finalConfirmError,
  reviewErrors,
  isSubmitting,
  apiError,
  apiNotice,
  headingRef,
  onEditField,
  onFinalConfirmChange,
  onBackToLastQuestion,
  onConfirmSubmit,
  onCancelSubmit,
}: AssessmentReviewProps) {
  const basicFields = CKD_FEATURE_ORDER.filter(
    (name) => ASSESSMENT_FIELD_MAP[name].group === 'personal_and_bp'
  )
  const labFields = CKD_FEATURE_ORDER.filter(
    (name) => ASSESSMENT_FIELD_MAP[name].group === 'lab_results'
  )

  const renderGroup = (
    title: string,
    fieldNames: CkdFieldName[],
    includeGenderRow = false
  ) => (
    <div className="review-group">
      <h2 className="review-group-title">{title}</h2>
      <ul className="wizard-review-list">
        {includeGenderRow && (
          <li className="wizard-review-item">
            <div className="wizard-review-main">
              <div className="wizard-review-meta">
                <span className="wizard-review-label">Giới tính sinh học</span>
                <span className="wizard-review-value">
                  {gender === 'female'
                    ? 'Nữ'
                    : gender === 'male'
                      ? 'Nam'
                      : 'Chưa chọn'}
                </span>
              </div>
              <button
                id="edit-btn-gender"
                type="button"
                className="wizard-review-edit-btn"
                aria-label="Sửa thông tin Giới tính sinh học"
                disabled={isSubmitting}
                onClick={() => onEditField('age', 0)}
              >
                Sửa
              </button>
            </div>
          </li>
        )}
        {fieldNames.map((fieldName) => {
          const cfg = ASSESSMENT_FIELD_MAP[fieldName]
          const stepIndex = CKD_FEATURE_ORDER.indexOf(fieldName)
          const entry = getFormattedEntry(
            fieldName,
            formValues,
            unknownFields,
            confirmedWarnings,
            uciConfirmed
          )

          return (
            <li key={fieldName} className="wizard-review-item">
              <div className="wizard-review-main">
                <div className="wizard-review-meta">
                  <span className="wizard-review-label">{cfg.shortLabel}</span>

                  {entry.originalInput ? (
                    <div className="wizard-review-normalized">
                      <span className="wizard-review-subvalue">
                        Giá trị nhập: {entry.originalInput}
                      </span>
                      <span className="wizard-review-value">
                        Giá trị dùng để phân tích: {entry.normalizedDisplay}
                      </span>
                    </div>
                  ) : (
                    <span className="wizard-review-value">
                      {entry.primaryDisplay}
                    </span>
                  )}

                  {entry.needsWarningConfirm && (
                    <span
                      className={`wizard-review-status ${
                        entry.warningConfirmed
                          ? 'wizard-review-status--ok'
                          : 'wizard-review-status--pending'
                      }`}
                    >
                      {entry.warningConfirmed
                        ? 'Đã xác nhận đúng con số'
                        : 'Cần xác nhận lại định dạng số'}
                    </span>
                  )}

                  {entry.needsUciConfirm && (
                    <span
                      className={`wizard-review-status ${
                        entry.uciConfirmed
                          ? 'wizard-review-status--ok'
                          : 'wizard-review-status--pending'
                      }`}
                    >
                      {entry.uciConfirmed
                        ? 'Đã xác nhận đúng phiếu khám'
                        : 'Cần xác nhận lại thông tin'}
                    </span>
                  )}
                </div>

                <button
                  id={`edit-btn-${fieldName}`}
                  type="button"
                  className="wizard-review-edit-btn"
                  aria-label={`Sửa thông tin ${cfg.shortLabel}`}
                  disabled={isSubmitting}
                  onClick={() => onEditField(fieldName, stepIndex)}
                >
                  Sửa
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )

  const firstError = Object.values(reviewErrors)[0] || finalConfirmError

  return (
    <section
      className={`wizard-panel ${animClassName ?? ''}`.trim()}
      aria-labelledby="wizard-review-heading"
    >
      <h1
        id="wizard-review-heading"
        ref={headingRef}
        tabIndex={-1}
        className="wizard-heading"
      >
        Kiểm tra lại 8 chỉ số bạn đã nhập
      </h1>
      <p className="wizard-lead">
        Bạn hãy xem lướt lại một lần cho chính xác trước khi xem kết quả phân tích. Có thể
        bấm Sửa ở bất kỳ dòng nào nếu muốn điều chỉnh.
      </p>

      <div className="review-groups">
        {renderGroup('Thông tin cơ bản', basicFields, true)}
        {renderGroup('Kết quả xét nghiệm', labFields)}
      </div>

      <div
        className={`wizard-final-confirm ${
          finalConfirmError ? 'wizard-uci-box--needs-confirm' : ''
        }`}
      >
        <label className="wizard-uci-label">
          <input
            id="confirm-final-review"
            type="checkbox"
            className="wizard-confirm-checkbox"
            checked={finalConfirmed}
            disabled={isSubmitting}
            aria-describedby={finalConfirmError ? 'final-confirm-error' : undefined}
            onChange={(e) => onFinalConfirmChange(e.target.checked)}
          />
          <span>
            Tôi đã kiểm tra lại các chỉ số và hiểu rằng kết quả chỉ mang tính tham khảo,
            không thay thế việc khám trực tiếp với bác sĩ.
          </span>
        </label>
        {finalConfirmError && (
          <p id="final-confirm-error" className="wizard-confirm-error" role="alert">
            {finalConfirmError}
          </p>
        )}
      </div>

      {firstError && !finalConfirmError && (
        <div className="wizard-error" role="alert">
          {firstError}
        </div>
      )}

      {isSubmitting && (
        <div
          id="api-loading-panel"
          className="wizard-loading-panel"
          role="status"
          aria-live="polite"
        >
          <div className="wizard-loading-header">
            <span className="wizard-analyzing-emblem" aria-hidden="true">
              <span className="wizard-spinner" />
              <span className="wizard-analyzing-heart">
                <HeartPulseIcon size={20} />
              </span>
            </span>
            <div>
              <p className="wizard-loading-title">
                Đang tổng hợp các chỉ số và đối chiếu mức độ an toàn...
              </p>
              <p className="wizard-loading-sub">
                Hệ thống đang phân tích 8 chỉ số sức khỏe thận và tính toán độ lọc cầu
                thận (eGFR) cho bạn.
              </p>
            </div>
          </div>
          <div className="wizard-analyzing-bar" aria-hidden="true">
            <div className="wizard-analyzing-bar-fill" />
          </div>
          <div className="wizard-loading-actions">
            <button
              id="cancel-submit-btn"
              type="button"
              className="btn btn-secondary wizard-cancel-submit-btn"
              onClick={onCancelSubmit}
            >
              Hủy yêu cầu
            </button>
          </div>
        </div>
      )}

      {!isSubmitting && apiError && (
        <div id="api-error-banner" className="wizard-error" role="alert">
          <p className="wizard-api-error-text">{apiError}</p>
          <p className="wizard-api-error-hint">
            Các chỉ số bạn đã nhập vẫn được giữ nguyên trên màn hình để bạn yên tâm kiểm
            tra hoặc thử lại.
          </p>
        </div>
      )}

      {!isSubmitting && !apiError && apiNotice && (
        <div id="api-cancel-notice" className="wizard-ready-notice" role="status">
          {apiNotice}
        </div>
      )}

      <div className="wizard-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={isSubmitting}
          onClick={onBackToLastQuestion}
        >
          Quay lại câu 8
        </button>
        <div className="wizard-actions-right">
          <button
            id="submit-assessment-btn"
            type="button"
            className="btn btn-primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            onClick={onConfirmSubmit}
          >
            {isSubmitting ? 'Đang phân tích...' : 'Xem kết quả phân tích'}
          </button>
        </div>
      </div>
    </section>
  )
}
