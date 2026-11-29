import { useState } from 'react'
import { useAuth } from '../../context/authContextValue.ts'
import { ApiError } from '../../services/apiClient.ts'
import {
  predictQuickScreening,
  saveHistoryRecord,
} from '../../services/ckdApi.ts'
import type {
  QuickScreeningPayload,
  QuickScreeningResponse,
} from '../../types/ckd.ts'
import { ArrowRightIcon, ShieldCheckIcon } from '../Icons.tsx'

interface QuickScreeningFlowProps {
  onBackToModeSelect: () => void
  onSwitchToDeepAssessment: () => void
  onOpenHistory?: () => void
}

interface ToggleQuestion {
  key: keyof Omit<QuickScreeningPayload, 'age'>
  label: string
  hint: string
}

const QUICK_TOGGLES: readonly ToggleQuestion[] = [
  {
    key: 'htn',
    label: 'Có tiền sử tăng huyết áp?',
    hint: 'Đã từng được bác sĩ chẩn đoán cao huyết áp hoặc đang uống thuốc hạ áp.',
  },
  {
    key: 'dm',
    label: 'Có tiền sử tiểu đường?',
    hint: 'Đã từng được bác sĩ chẩn đoán đái tháo đường hoặc rối loạn đường huyết.',
  },
  {
    key: 'bp_high',
    label: 'Huyết áp đo gần đây thường ở mức cao?',
    hint: 'Ví dụ mức trên thường từ 140 mmHg trở lên khi nghỉ ngơi.',
  },
  {
    key: 'edema',
    label: 'Có dấu hiệu phù chân hoặc sưng mắt cá chân?',
    hint: 'Bàn chân, mắt cá hoặc mi mắt sưng húp hơn bình thường.',
  },
  {
    key: 'fatigue',
    label: 'Cảm thấy mệt mỏi kéo dài bất thường?',
    hint: 'Uể oải, hụt hơi hoặc giảm sức bền kéo dài nhiều tuần.',
  },
  {
    key: 'poor_appetite',
    label: 'Chán ăn hoặc buồn nôn kéo dài?',
    hint: 'Ăn không ngon miệng, nhạt miệng hoặc dễ buồn nôn buổi sáng.',
  },
] as const

const INITIAL_QUICK_FORM: QuickScreeningPayload = {
  age: 40,
  bp_high: false,
  htn: false,
  dm: false,
  edema: false,
  fatigue: false,
  poor_appetite: false,
}

export function QuickScreeningFlow({
  onBackToModeSelect,
  onSwitchToDeepAssessment,
  onOpenHistory,
}: QuickScreeningFlowProps) {
  const { user, token, openAuthModal } = useAuth()
  const [form, setForm] = useState<QuickScreeningPayload>(INITIAL_QUICK_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<QuickScreeningResponse | null>(null)
  const [savingHistory, setSavingHistory] = useState(false)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  const handleToggle = (key: keyof Omit<QuickScreeningPayload, 'age'>) => {
    setForm((prev) => ({ ...prev, [key]: !prev[key] }))
    setResult(null)
    setError(null)
    setSavedNotice(null)
  }

  const fillQuickPreset = (preset: 'low' | 'elevated') => {
    setError(null)
    setSavedNotice(null)
    setResult(null)
    if (preset === 'low') {
      setForm({
        age: 26,
        bp_high: false,
        htn: false,
        dm: false,
        edema: false,
        fatigue: false,
        poor_appetite: false,
      })
    } else {
      setForm({
        age: 68,
        bp_high: true,
        htn: true,
        dm: true,
        edema: true,
        fatigue: true,
        poor_appetite: false,
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return

    setSubmitting(true)
    setError(null)
    setSavedNotice(null)
    try {
      const response = await predictQuickScreening(form)
      setResult(response)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.userMessage
          : 'Không thể hoàn tất sàng lọc nhanh. Vui lòng thử lại.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleSaveToHistory = async () => {
    if (!result || savingHistory) return
    setSavingHistory(true)
    try {
      const normalizedScore = Number(
        (result.score_points / Math.max(result.max_points, 1)).toFixed(3)
      )
      await saveHistoryRecord(
        {
          mode: 'quick_screening',
          predicted_group: result.screening_level,
          score: normalizedScore,
          model_version: result.mode,
          label: `Kiểm tra nhanh (${result.score_points}/${result.max_points} điểm)`,
          summary: {
            age: form.age,
            htn: form.htn,
            dm: form.dm,
            edema: form.edema,
            fatigue: form.fatigue,
            poor_appetite: form.poor_appetite,
            bp_high: form.bp_high,
          },
        },
        { authToken: token }
      )
      setSavedNotice(
        user
          ? `Đã lưu kết quả kiểm tra nhanh vào tài khoản ${user.full_name}.`
          : 'Đã lưu tạm ở chế độ dùng thử. Đăng nhập để lưu trữ và theo dõi biểu đồ sức khỏe dài hạn trên mọi thiết bị.'
      )
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.userMessage
          : 'Không thể lưu kết quả này lúc này. Vui lòng thử lại.'
      )
    } finally {
      setSavingHistory(false)
    }
  }

  const quickSummaryCopy = result
    ? result.screening_level === 'elevated'
      ? {
          title: 'Bạn nên sớm đi khám và làm xét nghiệm kiểm tra thận',
          message: `Bạn đang có ${result.score_points}/${result.max_points} điểm từ các dấu hiệu và bệnh nền liên quan. Vì chưa có kết quả xét nghiệm máu và nước tiểu, bạn nên đến cơ sở y tế để bác sĩ kiểm tra trực tiếp sớm nhé.`,
        }
      : result.screening_level === 'moderate'
        ? {
            title: 'Bạn có một vài dấu hiệu cần lưu ý theo dõi thêm',
            message: `Bảng hỏi ghi nhận ${result.score_points}/${result.max_points} điểm từ tuổi tác hoặc bệnh sử liên quan. Bạn nên theo dõi huyết áp đều đặn và sắp xếp khám sức khỏe định kỳ cùng bác sĩ.`,
          }
        : {
            title: 'Hiện tại ghi nhận ít dấu hiệu nguy cơ',
            message: `Các thông tin bạn chọn ghi nhận ${result.score_points}/${result.max_points} điểm, chưa thấy dấu hiệu đáng lo ngại rõ rệt. Bạn vẫn nên giữ thói quen ăn uống lành mạnh và kiểm tra sức khỏe định kỳ.`,
          }
    : null

  return (
    <section
      className="wizard-panel view-transition-enter"
      aria-labelledby="quick-screening-heading"
    >
      <div className="quick-badge-row">
        <span className="quick-mode-pill">
          <ShieldCheckIcon size={16} />
          <span>Kiểm tra nhanh qua triệu chứng · Chưa cần phiếu xét nghiệm</span>
        </span>
      </div>

      <h1 id="quick-screening-heading" tabIndex={-1} className="wizard-heading">
        Kiểm tra nhanh qua triệu chứng (Chưa cần phiếu xét nghiệm)
      </h1>
      <p className="wizard-lead">
        Dành cho bạn khi chưa có phiếu xét nghiệm máu hoặc nước tiểu. Chỉ cần chọn vài thông
        tin sức khỏe thường gặp để nhận gợi ý có nên đi khám chuyên khoa sớm hay không.
      </p>

      <div className="preset-bar" role="group" aria-label="Dùng thử bằng ví dụ mẫu">
        <span className="preset-bar-label">Xem thử nhanh:</span>
        <button
          type="button"
          className="preset-btn"
          onClick={() => fillQuickPreset('low')}
        >
          Dùng thử: Ví dụ ít dấu hiệu
        </button>
        <button
          type="button"
          className="preset-btn preset-btn--elevated"
          onClick={() => fillQuickPreset('elevated')}
        >
          Dùng thử: Ví dụ nhiều dấu hiệu
        </button>
      </div>

      <form onSubmit={handleSubmit} className="quick-form">
        <div className="quick-age-box">
          <div className="wizard-label-row">
            <label htmlFor="quick-age-input" className="wizard-field-label">
              Độ tuổi hiện tại
            </label>
            <span className="wizard-field-unit">{form.age} tuổi</span>
          </div>
          <div className="quick-age-controls">
            <input
              id="quick-age-input"
              type="number"
              min={1}
              max={110}
              value={form.age}
              onChange={(e) => {
                const next = Math.max(1, Math.min(110, Number(e.target.value) || 1))
                setForm((prev) => ({ ...prev, age: next }))
                setResult(null)
              }}
              className="wizard-input quick-age-number"
            />
            <input
              type="range"
              min={1}
              max={110}
              step={1}
              value={form.age}
              aria-label="Thanh trượt độ tuổi"
              className="wizard-slider"
              onChange={(e) => {
                setForm((prev) => ({ ...prev, age: Number(e.target.value) }))
                setResult(null)
              }}
            />
          </div>
        </div>

        <div className="quick-toggles-list">
          {QUICK_TOGGLES.map((item) => {
            const active = form[item.key]
            return (
              <div key={item.key} className="quick-toggle-row">
                <div className="quick-toggle-info">
                  <span className="quick-toggle-title">{item.label}</span>
                  <span className="quick-toggle-hint">{item.hint}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  aria-label={item.label}
                  className={`quick-switch ${active ? 'is-on' : ''}`}
                  onClick={() => handleToggle(item.key)}
                >
                  <span className="quick-switch-thumb" aria-hidden="true" />
                  <span className="quick-switch-text">
                    {active ? 'Có' : 'Không'}
                  </span>
                </button>
              </div>
            )
          })}
        </div>

        {error && (
          <div className="wizard-error" role="alert">
            {error}
          </div>
        )}

        <div className="wizard-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onBackToModeSelect}
          >
            Chọn chế độ khác
          </button>
          <div className="wizard-actions-right">
            <button
              id="quick-screening-submit-btn"
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              <span>{submitting ? 'Đang kiểm tra...' : 'Xem kết quả kiểm tra nhanh'}</span>
              <ArrowRightIcon size={20} />
            </button>
          </div>
        </div>
      </form>

      {result && quickSummaryCopy && (
        <section
          id="quick-screening-result"
          className={`quick-result-box quick-result-box--${result.screening_level} reveal-block`}
          aria-live="polite"
        >
          <div className="quick-result-header">
            <span className="quick-result-pill">
              Mức ghi nhận dấu hiệu: {result.score_points} / {result.max_points} điểm (Kiểm
              tra sơ bộ qua triệu chứng)
            </span>
            <h2 className="quick-result-title">{quickSummaryCopy.title}</h2>
          </div>

          <p className="quick-result-message">{quickSummaryCopy.message}</p>

          <div className="quick-result-cols">
            <div>
              <h3 className="quick-result-sub">Những điểm bạn đã chọn</h3>
              <ul className="quick-result-list">
                {result.highlighted_factors.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="quick-result-sub">Lời khuyên chăm sóc tiếp theo</h3>
              <ul className="quick-result-list">
                {result.recommendations.map((rec) => (
                  <li key={rec}>{rec}</li>
                ))}
              </ul>
            </div>
          </div>

          <p className="quick-result-disclaimer" role="note">
            <strong>Lưu ý y khoa:</strong> Kết quả kiểm tra nhanh dựa trên triệu chứng và
            tiền sử cá nhân để gợi ý bước chăm sóc tiếp theo, không thay thế việc thăm
            khám và xét nghiệm của bác sĩ.
          </p>

          {savedNotice && (
            <div className="wizard-ready-notice" role="status">
              <span>{savedNotice}</span>
              {user && onOpenHistory ? (
                <button
                  type="button"
                  className="inline-link-btn"
                  onClick={onOpenHistory}
                >
                  Xem lịch sử theo dõi
                </button>
              ) : (
                !user && (
                  <button
                    type="button"
                    className="inline-link-btn"
                    onClick={() =>
                      openAuthModal(
                        'login',
                        'Đăng nhập để lưu trữ và theo dõi biểu đồ sức khỏe dài hạn trên mọi thiết bị.'
                      )
                    }
                  >
                    Đăng nhập ngay
                  </button>
                )
              )}
            </div>
          )}

          <div className="quick-result-footer">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={savingHistory}
              onClick={handleSaveToHistory}
            >
              {savingHistory
                ? 'Đang lưu...'
                : 'Lưu kết quả này để theo dõi sức khỏe về sau'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onSwitchToDeepAssessment}
            >
              <span>Đã có phiếu xét nghiệm? Chuyển sang phân tích 8 chỉ số</span>
              <ArrowRightIcon size={18} />
            </button>
          </div>
        </section>
      )}
    </section>
  )
}
