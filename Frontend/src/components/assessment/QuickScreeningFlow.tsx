import { useEffect, useMemo, useRef, useState } from 'react'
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
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  ClockIcon,
  CloseIcon,
  HeartPulseIcon,
  InfoCircleIcon,
  ShieldCheckIcon,
} from '../Icons.tsx'

interface QuickScreeningFlowProps {
  onSwitchToDeepAssessment: () => void
  onOpenHistory?: () => void
}

interface ToggleQuestion {
  key: keyof Omit<QuickScreeningPayload, 'age'>
  label: string
  shortLabel: string
  hint: string
  icon: 'heart' | 'info' | 'pulse' | 'alert' | 'clock'
}

const QUICK_TOGGLES: readonly ToggleQuestion[] = [
  {
    key: 'htn',
    label: 'Tiền sử tăng huyết áp',
    shortLabel: 'Tăng huyết áp',
    hint: 'Đã từng được bác sĩ chẩn đoán cao huyết áp hoặc đang uống thuốc hạ áp.',
    icon: 'heart',
  },
  {
    key: 'dm',
    label: 'Tiền sử tiểu đường',
    shortLabel: 'Tiểu đường',
    hint: 'Đã từng được bác sĩ chẩn đoán đái tháo đường hoặc rối loạn đường huyết.',
    icon: 'info',
  },
  {
    key: 'bp_high',
    label: 'Huyết áp đo gần đây thường cao',
    shortLabel: 'Huyết áp cao gần đây',
    hint: 'Ví dụ mức trên thường từ 140 mmHg trở lên khi nghỉ ngơi.',
    icon: 'pulse',
  },
  {
    key: 'edema',
    label: 'Phù chân hoặc sưng mắt cá chân',
    shortLabel: 'Phù chân / mắt cá',
    hint: 'Bàn chân, mắt cá hoặc mi mắt sưng húp hơn bình thường.',
    icon: 'alert',
  },
  {
    key: 'fatigue',
    label: 'Mệt mỏi kéo dài bất thường',
    shortLabel: 'Mệt mỏi kéo dài',
    hint: 'Uể oải, hụt hơi hoặc giảm sức bền kéo dài nhiều tuần.',
    icon: 'clock',
  },
  {
    key: 'poor_appetite',
    label: 'Chán ăn hoặc buồn nôn kéo dài',
    shortLabel: 'Chán ăn / buồn nôn',
    hint: 'Ăn không ngon miệng, nhạt miệng hoặc dễ buồn nôn buổi sáng.',
    icon: 'info',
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

function renderSymptomIcon(icon: ToggleQuestion['icon']) {
  if (icon === 'heart') return <HeartPulseIcon size={18} />
  if (icon === 'pulse') return <HeartPulseIcon size={18} />
  if (icon === 'alert') return <AlertTriangleIcon size={18} />
  if (icon === 'clock') return <ClockIcon size={18} />
  return <InfoCircleIcon size={18} />
}

export function QuickScreeningFlow({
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
  const [summaryInView, setSummaryInView] = useState(false)
  const summaryCardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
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
    }
  }, [])

  const selectedToggles = useMemo(
    () => QUICK_TOGGLES.filter((item) => form[item.key]),
    [form]
  )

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

  const resetQuickForm = () => {
    setForm(INITIAL_QUICK_FORM)
    setResult(null)
    setError(null)
    setSavedNotice(null)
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
      requestAnimationFrame(() => {
        document
          .getElementById('quick-screening-result')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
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

  const hasQuickChanges =
    form.age !== INITIAL_QUICK_FORM.age || selectedToggles.length > 0
  const symptomProgressPct = Math.round(
    (selectedToggles.length / QUICK_TOGGLES.length) * 100
  )

  return (
    <form onSubmit={handleSubmit} className="clinical-form-root">
      {/* Nạp ví dụ mẫu gọn gàng */}
      <div className="clinical-preset-row no-print">
        <span className="clinical-preset-hint">Điền thử nhanh:</span>
        <div className="clinical-preset-actions">
          <button
            type="button"
            disabled={submitting}
            className="clinical-ghost-btn"
            onClick={() => fillQuickPreset('low')}
          >
            <CheckCircleIcon size={15} />
            <span>Nạp mẫu: Ít dấu hiệu</span>
          </button>
          <button
            type="button"
            disabled={submitting}
            className="clinical-ghost-btn clinical-ghost-btn--warn"
            onClick={() => fillQuickPreset('elevated')}
          >
            <HeartPulseIcon size={15} />
            <span>Nạp mẫu: Nhiều dấu hiệu</span>
          </button>
          {hasQuickChanges && (
            <button
              type="button"
              disabled={submitting}
              className="clinical-ghost-btn clinical-ghost-btn--muted"
              onClick={resetQuickForm}
            >
              <CloseIcon size={14} />
              <span>Đặt lại</span>
            </button>
          )}
        </div>
      </div>

      {/* Lưới 2 cột 8/4 đồng bộ với Form 8 chỉ số */}
      <div className="clinical-grid">
        <div className="clinical-main">
          {/* Nhóm 1: Độ tuổi */}
          <section className="clinical-card" aria-labelledby="quick-age-heading">
            <div className="clinical-card-head">
              <span className="clinical-step-tag">Bước 1</span>
              <h2 id="quick-age-heading" className="clinical-card-title">
                Độ tuổi hiện tại
              </h2>
            </div>

            <div className="clinical-quick-age-row">
              <div className="clinical-input-wrap clinical-input-wrap--compact">
                <input
                  id="quick-age-input"
                  type="number"
                  min={1}
                  max={110}
                  value={form.age}
                  onChange={(e) => {
                    const next = Math.max(
                      1,
                      Math.min(110, Number(e.target.value) || 1)
                    )
                    setForm((prev) => ({ ...prev, age: next }))
                    setResult(null)
                  }}
                  className="clinical-input"
                />
                <span className="clinical-input-unit" aria-hidden="true">
                  tuổi
                </span>
              </div>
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
            <p className="clinical-ref-hint">
              Kéo thanh trượt hoặc nhập trực tiếp số tuổi tròn năm (1 – 110 tuổi).
            </p>
          </section>

          {/* Nhóm 2: Thẻ chọn triệu chứng lâm sàng */}
          <section className="clinical-card" aria-labelledby="quick-symptoms-heading">
            <div className="clinical-card-head">
              <span className="clinical-step-tag clinical-step-tag--sky">Bước 2</span>
              <h2 id="quick-symptoms-heading" className="clinical-card-title">
                Triệu chứng &amp; Tiền sử cá nhân (chọn các mục bạn đang có)
              </h2>
            </div>

            <div className="clinical-quick-grid">
              {QUICK_TOGGLES.map((item) => {
                const active = form[item.key]
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={active}
                    className={`clinical-quick-card ${active ? 'is-selected' : ''}`}
                    onClick={() => handleToggle(item.key)}
                  >
                    <div className="clinical-quick-card-top">
                      <span className="clinical-quick-icon" aria-hidden="true">
                        {renderSymptomIcon(item.icon)}
                      </span>
                      <span
                        className={`clinical-quick-pill ${active ? 'is-on' : ''}`}
                      >
                        {active ? 'Đã chọn' : 'Không'}
                      </span>
                    </div>
                    <span className="clinical-quick-title">{item.label}</span>
                    <span className="clinical-quick-hint">{item.hint}</span>
                  </button>
                )
              })}
            </div>
          </section>

          {error && (
            <div className="clinical-api-error" role="alert">
              <strong>Không thể đánh giá lúc này:</strong> {error}
            </div>
          )}

          {result && quickSummaryCopy && (
            <section
              id="quick-screening-result"
              className={`quick-result-box quick-result-box--${result.screening_level} reveal-block`}
              aria-live="polite"
            >
              <div className="quick-result-header">
                <span className="quick-result-pill">
                  Mức ghi nhận dấu hiệu: {result.score_points} / {result.max_points} điểm
                  (Kiểm tra sơ bộ qua triệu chứng)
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
                <strong>Lưu ý y khoa:</strong> Kết quả kiểm tra nhanh dựa trên triệu chứng
                và tiền sử cá nhân để gợi ý bước chăm sóc tiếp theo, không thay thế việc
                thăm khám và xét nghiệm của bác sĩ.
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
                    : 'Lưu kết quả này để theo dõi về sau'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onSwitchToDeepAssessment}
                >
                  <span>Đã có phiếu xét nghiệm? Phân tích 8 chỉ số</span>
                  <ArrowRightIcon size={18} />
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Cột phụ bên phải: Tóm tắt Sàng lọc nhanh */}
        <aside className="clinical-aside" aria-label="Tóm tắt sàng lọc triệu chứng">
          <div ref={summaryCardRef} className="clinical-summary-card">
            <div className="clinical-summary-head">
              <h2 className="clinical-summary-title">Tóm tắt sàng lọc</h2>
              <span className="clinical-progress-badge">
                {selectedToggles.length} / {QUICK_TOGGLES.length} dấu hiệu
              </span>
            </div>

            <div className="clinical-progress-track" aria-hidden="true">
              <div
                className="clinical-progress-fill"
                style={{
                  width: `${Math.max(12, symptomProgressPct)}%`,
                }}
              />
            </div>

            <ul className="clinical-summary-list">
              <li className="clinical-summary-item">
                <span className="clinical-summary-name">Độ tuổi hiện tại</span>
                <span className="clinical-summary-val">{form.age} tuổi</span>
              </li>
              {QUICK_TOGGLES.map((item) => {
                const active = form[item.key]
                return (
                  <li key={item.key} className="clinical-summary-item">
                    <span className="clinical-summary-name">{item.shortLabel}</span>
                    <span
                      className={`clinical-summary-val ${
                        active ? '' : 'is-empty'
                      }`}
                    >
                      {active && (
                        <span
                          className="clinical-amber-dot"
                          aria-hidden="true"
                        />
                      )}
                      <span>{active ? 'Có' : 'Không'}</span>
                    </span>
                  </li>
                )
              })}
            </ul>

            <div className="clinical-summary-cta-wrap">
              <button
                id="quick-screening-submit-btn"
                type="submit"
                disabled={submitting}
                className="clinical-submit-btn"
              >
                <span>
                  {submitting ? 'Đang kiểm tra...' : 'Xem kết quả sàng lọc nhanh'}
                </span>
                {!submitting && <ArrowRightIcon size={18} />}
              </button>
            </div>

            <p className="clinical-summary-note">
              <ShieldCheckIcon size={15} />
              <span>
                Dữ liệu chỉ dùng để phân tích tham khảo, không thay thế chẩn đoán của bác
                sĩ.
              </span>
            </p>
          </div>
        </aside>
      </div>

      {/* Thanh nút cố định đáy trên Mobile */}
      <div
        className={`clinical-mobile-submit-bar no-print ${
          summaryInView ? 'is-hidden' : ''
        }`.trim()}
        aria-hidden={summaryInView}
      >
        <div className="clinical-mobile-submit-meta">
          <span className="clinical-mobile-submit-count">
            {form.age} tuổi · {selectedToggles.length}/6 dấu hiệu
          </span>
          <span className="clinical-mobile-submit-sub">Sàng lọc nhanh không dùng ML</span>
        </div>
        <button
          type="submit"
          disabled={submitting || summaryInView}
          tabIndex={summaryInView ? -1 : undefined}
          className="clinical-submit-btn clinical-submit-btn--mobile"
        >
          <span>{submitting ? 'Đang kiểm tra...' : 'Xem kết quả'}</span>
          {!submitting && <ArrowRightIcon size={17} />}
        </button>
      </div>
    </form>
  )
}
