import type { AssessmentFieldConfig } from '../../config/assessmentFields.ts'
import type { IndicatorGuideContent } from '../../config/indicatorGuides.ts'
import { IndicatorGuide } from './IndicatorGuide.tsx'
import { TermTooltip } from './TermTooltip.tsx'

interface YesNoFieldProps {
  field: AssessmentFieldConfig
  guide: IndicatorGuideContent
  value: string
  error?: string
  isUnknown: boolean
  onSelectValue: (nextValue: 'yes' | 'no') => void
  onSelectUnknown: () => void
}

export function YesNoField({
  field,
  guide,
  value,
  error,
  isUnknown,
  onSelectValue,
  onSelectUnknown,
}: YesNoFieldProps) {
  const helperId = `helper-${field.name}`
  const rangeId = `range-${field.name}`
  const errorId = `error-${field.name}`
  const describedBy = `${helperId} ${rangeId}${error ? ` ${errorId}` : ''}`

  const options = field.options ?? [
    { value: 'yes', label: 'Có' },
    { value: 'no', label: 'Không' },
  ]

  return (
    <div className="wizard-field-block">
      {/* 2. Hướng dẫn ngắn, dễ hiểu */}
      <p id={helperId} className="wizard-helper wizard-helper--top">
        {field.helperText}
      </p>
      <p id={rangeId} className="wizard-range-note wizard-range-note--top">
        {field.rangeNote}
      </p>

      {/* 3. Điều khiển lựa chọn */}
      <div className="wizard-field-group">
        <fieldset
          className="wizard-fieldset"
          aria-describedby={describedBy}
          aria-invalid={Boolean(error)}
        >
          <legend className="wizard-legend wizard-legend--with-tip">
            <span>{field.inputLabel}:</span>
            <TermTooltip
              term={field.shortLabel}
              explanation={field.plainTooltip}
            />
          </legend>

          <div className="wizard-yesno-grid">
            {options.map((opt) => {
              const checked = !isUnknown && value === opt.value
              return (
                <label
                  key={opt.value}
                  className={`wizard-radio-card ${checked ? 'is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name={field.name}
                    value={opt.value}
                    checked={checked}
                    onChange={() => onSelectValue(opt.value as 'yes' | 'no')}
                    className="wizard-radio-input"
                  />
                  <span>{opt.label}</span>
                </label>
              )
            })}

            <label
              className={`wizard-radio-card wizard-radio-card--unknown ${
                isUnknown ? 'is-selected' : ''
              }`}
            >
              <input
                type="radio"
                name={field.name}
                value="unknown"
                checked={isUnknown}
                onChange={onSelectUnknown}
                className="wizard-radio-input"
              />
              <span>Tôi không biết</span>
            </label>
          </div>
        </fieldset>
      </div>

      {error && (
        <p id={errorId} className="wizard-error" role="alert">
          {error}
        </p>
      )}

      {/* 4. Hướng dẫn mở rộng */}
      <IndicatorGuide key={field.name} guide={guide} shortLabel={field.shortLabel} />

      {/* 5. Trạng thái chưa biết */}
      {isUnknown && (
        <div className="wizard-unknown-guide" role="status">
          <strong>Đã ghi nhận bạn chưa chắc chắn thông tin này:</strong> Hệ thống không
          tự chọn &ldquo;Không&rdquo; thay cho bạn. Bạn nên xem lại sổ khám bệnh hoặc hỏi
          thêm ý kiến bác sĩ trước khi tiếp tục.
        </div>
      )}
    </div>
  )
}
