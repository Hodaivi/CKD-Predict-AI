import type { AssessmentFieldConfig } from '../../config/assessmentFields.ts'
import type { IndicatorGuideContent } from '../../config/indicatorGuides.ts'
import { InfoCircleIcon } from '../Icons.tsx'
import { IndicatorGuide } from './IndicatorGuide.tsx'
import { TermTooltip } from './TermTooltip.tsx'

interface NumberFieldProps {
  field: AssessmentFieldConfig
  guide: IndicatorGuideContent
  value: string
  error?: string
  warning?: string
  warningError?: string
  warningConfirmed: boolean
  uciConfirmed: boolean
  uciError?: string
  isUnknown: boolean
  onChange: (nextValue: string) => void
  onConfirmWarningChange: (confirmed: boolean) => void
  onUciConfirmChange: (confirmed: boolean) => void
  onToggleUnknown: () => void
}

export function NumberField({
  field,
  guide,
  value,
  error,
  warning,
  warningError,
  warningConfirmed,
  uciConfirmed,
  uciError,
  isUnknown,
  onChange,
  onConfirmWarningChange,
  onUciConfirmChange,
  onToggleUnknown,
}: NumberFieldProps) {
  const inputId = `input-${field.name}`
  const sliderId = `slider-${field.name}`
  const unitId = `unit-${field.name}`
  const helperId = `helper-${field.name}`
  const rangeId = `range-${field.name}`
  const refRangeId = `ref-range-${field.name}`
  const errorId = `error-${field.name}`
  const uciErrorId = `uci-error-${field.name}`

  const describedByParts = [helperId, rangeId]
  if (field.unit) describedByParts.push(unitId)
  if (field.referenceRangeNote) describedByParts.push(refRangeId)
  if (error) describedByParts.push(errorId)
  const describedBy = describedByParts.join(' ')

  const sliderCfg = field.sliderConfig
  const parsedNumeric = Number(value.trim().replace(',', '.'))
  const hasValidSliderPos =
    sliderCfg !== undefined &&
    value.trim() !== '' &&
    Number.isFinite(parsedNumeric) &&
    parsedNumeric >= sliderCfg.min &&
    parsedNumeric <= sliderCfg.max
  const sliderValue = sliderCfg
    ? hasValidSliderPos
      ? parsedNumeric
      : sliderCfg.min
    : 0

  return (
    <div className="wizard-field-block">
      {/* 2. Hướng dẫn ngắn, dễ hiểu (hiện trước ô nhập) */}
      <p id={helperId} className="wizard-helper wizard-helper--top">
        {field.helperText}
      </p>
      <p id={rangeId} className="wizard-range-note wizard-range-note--top">
        {field.rangeNote}
      </p>

      {/* 3. Điều khiển nhập liệu, Tooltip (?) & Slider trực quan */}
      <div className="wizard-field-group">
        <div className="wizard-label-row">
          <div className="wizard-label-with-tip">
            <label htmlFor={inputId} className="wizard-field-label">
              {field.inputLabel}
            </label>
            <TermTooltip
              term={field.shortLabel}
              explanation={field.plainTooltip}
            />
          </div>
          {field.unit && (
            <span id={unitId} className="wizard-field-unit" translate="no">
              Đơn vị: {field.unit}
            </span>
          )}
        </div>

        {/* Chỉ đánh dấu aria-invalid khi bản thân giá trị nhập không hợp lệ */}
        <input
          id={inputId}
          name={field.name}
          type="text"
          inputMode={field.inputMode}
          autoComplete="off"
          placeholder={field.placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className="wizard-input"
        />

        {sliderCfg && (
          <div className="wizard-slider-box">
            <div className="wizard-slider-header">
              <label htmlFor={sliderId} className="wizard-slider-label">
                Thanh kéo nhanh (tùy chọn):
              </label>
              <span className="wizard-slider-val" aria-hidden="true">
                {value.trim() !== '' && Number.isFinite(parsedNumeric)
                  ? `${value} ${field.unit ?? ''}`
                  : 'Chưa kéo / chưa nhập'}
              </span>
            </div>
            <input
              id={sliderId}
              type="range"
              min={sliderCfg.min}
              max={sliderCfg.max}
              step={sliderCfg.step}
              value={sliderValue}
              aria-label={`Thanh trượt chọn nhanh ${field.shortLabel}`}
              className="wizard-slider"
              onChange={(e) => onChange(e.target.value)}
            />
            <div className="wizard-slider-bounds" aria-hidden="true">
              <span>{sliderCfg.min}</span>
              <span>
                {sliderCfg.max} {field.unit ?? ''}
              </span>
            </div>
          </div>
        )}

        {field.referenceRangeNote && (
          <p id={refRangeId} className="wizard-ref-range">
            {field.referenceRangeNote}
          </p>
        )}
      </div>

      {error && (
        <p id={errorId} className="wizard-error" role="alert">
          {error}
        </p>
      )}

      {warning && !isUnknown && (
        <div className="wizard-warning-box" role="status">
          <div className="wizard-warning-title">
            Cần kiểm tra lại cách viết số thập phân
          </div>
          <p className="wizard-warning-text">{warning}</p>
          <label className="wizard-confirm-label">
            <input
              id={`confirm-warning-${field.name}`}
              type="checkbox"
              className="wizard-confirm-checkbox"
              checked={warningConfirmed}
              onChange={(e) => onConfirmWarningChange(e.target.checked)}
            />
            <span>Tôi xác nhận con số này đúng với kết quả trên phiếu khám của tôi.</span>
          </label>
          {warningError && (
            <p className="wizard-confirm-error" role="alert">
              {warningError}
            </p>
          )}
        </div>
      )}

      {/* Xác nhận riêng cho chỉ số huyết áp đơn */}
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
              Tôi xác nhận đây là một con số huyết áp duy nhất đúng theo phiếu khám hoặc ví
              dụ minh họa (không tự tách đôi hoặc tự quy đổi).
            </span>
          </label>
          {uciError && (
            <p id={uciErrorId} className="wizard-confirm-error" role="alert">
              {uciError}
            </p>
          )}
        </div>
      )}

      {/* 4. Hướng dẫn tra cứu mở rộng */}
      <IndicatorGuide key={field.name} guide={guide} shortLabel={field.shortLabel} />

      {/* 5. Không biết chỉ số này */}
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
            <strong>Đã ghi nhận bạn chưa có chỉ số này:</strong> Để hệ thống đưa ra phân tích
            chính xác và an toàn, bạn cần bổ sung đầy đủ 8 chỉ số trên phiếu khám trước
            khi đi tiếp. Nếu chưa có phiếu, bạn có thể chuyển sang mục Kiểm tra nhanh qua
            triệu chứng.
          </div>
        )}
      </div>
    </div>
  )
}
