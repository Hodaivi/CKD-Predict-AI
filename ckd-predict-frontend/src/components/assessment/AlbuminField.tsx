import type { AssessmentFieldConfig } from '../../config/assessmentFields.ts'
import type { IndicatorGuideContent } from '../../config/indicatorGuides.ts'
import { InfoCircleIcon } from '../Icons.tsx'
import { IndicatorGuide } from './IndicatorGuide.tsx'
import { TermTooltip } from './TermTooltip.tsx'

interface AlbuminFieldProps {
  field: AssessmentFieldConfig
  guide: IndicatorGuideContent
  value: string
  error?: string
  uciConfirmed: boolean
  uciError?: string
  isUnknown: boolean
  onChange: (nextValue: string) => void
  onUciConfirmChange: (confirmed: boolean) => void
  onToggleUnknown: () => void
}

export function AlbuminField({
  field,
  guide,
  value,
  error,
  uciConfirmed,
  uciError,
  isUnknown,
  onChange,
  onUciConfirmChange,
  onToggleUnknown,
}: AlbuminFieldProps) {
  const unitId = `unit-${field.name}`
  const helperId = `helper-${field.name}`
  const rangeId = `range-${field.name}`
  const errorId = `error-${field.name}`
  const uciErrorId = `uci-error-${field.name}`

  const describedByParts = [helperId, rangeId]
  if (field.unit) describedByParts.push(unitId)
  if (error) describedByParts.push(errorId)
  const describedBy = describedByParts.join(' ')

  const options = field.options ?? []

  return (
    <div className="wizard-field-block">
      {/* 2. Hướng dẫn ngắn, dễ hiểu */}
      <p id={helperId} className="wizard-helper wizard-helper--top">
        {field.helperText}
      </p>
      <p id={rangeId} className="wizard-range-note wizard-range-note--top">
        {field.rangeNote}
      </p>

      {/* 3. Điều khiển lựa chọn & đơn vị */}
      <div className="wizard-field-group">
        <fieldset
          className="wizard-fieldset"
          aria-describedby={describedBy}
          aria-invalid={Boolean(error)}
        >
          <div className="wizard-label-row">
            <div className="wizard-label-with-tip">
              <legend className="wizard-legend">{field.inputLabel}</legend>
              <TermTooltip
                term={field.shortLabel}
                explanation={field.plainTooltip}
              />
            </div>
            {field.unit && (
              <span id={unitId} className="wizard-field-unit" translate="no">
                Thang: {field.unit}
              </span>
            )}
          </div>

          {field.referenceRangeNote && (
            <p className="wizard-ref-range wizard-ref-range--inline">
              {field.referenceRangeNote}
            </p>
          )}

          <div className="wizard-albumin-grid">
            {options.map((opt) => {
              const checked = !isUnknown && value === opt.value
              return (
                <label
                  key={opt.value}
                  className={`wizard-albumin-card ${checked ? 'is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name={field.name}
                    value={opt.value}
                    checked={checked}
                    onChange={(e) => onChange(e.target.value)}
                    className="wizard-radio-input"
                  />
                  <span className="wizard-albumin-label">{opt.label}</span>
                </label>
              )
            })}
          </div>
        </fieldset>
      </div>

      {error && (
        <p id={errorId} className="wizard-error" role="alert">
          {error}
        </p>
      )}

      {field.requiresUciCompatibilityConfirm && !isUnknown && (
        <div
          className={`wizard-uci-box ${
            uciError ? 'wizard-uci-box--needs-confirm' : ''
          }`}
        >
          <label className="wizard-uci-label">
            <input
              id={`confirm-uci-${field.name}`}
              type="checkbox"
              className="wizard-confirm-checkbox"
              checked={uciConfirmed}
              aria-describedby={uciError ? uciErrorId : undefined}
              onChange={(e) => onUciConfirmChange(e.target.checked)}
            />
            <span>
              Tôi xác nhận mức đạm (Albumin) nước tiểu này ghi đúng theo thang 0 – 5 trên
              phiếu khám hoặc ví dụ minh họa (không tự quy đổi từ dấu cộng).
            </span>
          </label>
          {uciError && (
            <p id={uciErrorId} className="wizard-confirm-error" role="alert">
              {uciError}
            </p>
          )}
        </div>
      )}

      {/* 4. Hướng dẫn mở rộng */}
      <IndicatorGuide key={field.name} guide={guide} shortLabel={field.shortLabel} />

      {/* 5. Trạng thái chưa biết */}
      <div className="wizard-unknown-row">
        <button
          type="button"
          className="wizard-unknown-btn"
          aria-pressed={isUnknown}
          onClick={onToggleUnknown}
        >
          <InfoCircleIcon size={18} />
          <span>Tôi không biết chỉ số này</span>
        </button>

        {isUnknown && (
          <div className="wizard-unknown-guide" role="status">
            <strong>Đã ghi nhận bạn chưa có mức Albumin (0 – 5):</strong> Điều này hoàn
            toàn bình thường nếu phiếu xét nghiệm của bạn không dùng thang đo này. Hệ
            thống không tự điền mặc định và không tự quy đổi. Bạn nên hỏi lại nhân viên y
            tế để được giải thích rõ hơn.
          </div>
        )}
      </div>
    </div>
  )
}
