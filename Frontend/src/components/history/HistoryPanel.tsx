import { useEffect, useState } from 'react'
import { useAuth } from '../../context/authContextValue.ts'
import { ApiError } from '../../services/apiClient.ts'
import {
  clearAllHistory,
  deleteHistoryRecord,
  fetchHistory,
} from '../../services/ckdApi.ts'
import type { HistoryRecord } from '../../types/ckd.ts'
import { FigmaIcon } from '../FigmaIcons.tsx'
import { CloseIcon } from '../Icons.tsx'
import './HistoryPanel.css'

interface HistoryPanelProps {
  onClose: () => void
  onStartNewAssessment?: () => void
  embedded?: boolean
}

type HistoryMetric = 'dual' | 'risk' | 'creatinine' | 'bp'

function formatDateTimeVi(iso: string): string {
  try {
    const dt = new Date(iso)
    if (Number.isNaN(dt.getTime())) return iso
    return dt.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

function getFriendlyGroupLabel(group: string): string {
  if (group === 'ckd') return 'Có dấu hiệu nguy cơ cao'
  if (group === 'non_ckd') return 'Mức độ nguy cơ thấp'
  if (group === 'elevated') return 'Nên đi khám sớm'
  if (group === 'moderate') return 'Cần theo dõi thêm'
  return 'Ít dấu hiệu nguy cơ'
}

function getNumericSummaryField(
  rec: HistoryRecord,
  key: 'sc' | 'bp' | 'egfr_value'
): number | null {
  const val = rec.summary?.[key]
  return typeof val === 'number' && Number.isFinite(val) ? val : null
}

interface DeltaMetricCardData {
  id: string
  label: string
  currentText: string
  previousText: string
  deltaText: string
  tone: 'improved' | 'worsened' | 'neutral' | 'empty'
}

function formatViNum(val: number, decimals = 1): string {
  return String(Number(val.toFixed(decimals))).replace('.', ',')
}

function buildComparisonMetrics(recordsDesc: HistoryRecord[]): DeltaMetricCardData[] {
  const latest = recordsDesc[0]
  const previous = recordsDesc[1]
  const latestRisk = Number((latest.score * 100).toFixed(1))
  const prevRisk = Number((previous.score * 100).toFixed(1))
  const riskDiff = Number((latestRisk - prevRisk).toFixed(1))

  const riskCard: DeltaMetricCardData = {
    id: 'risk',
    label: 'Xác suất nguy cơ CKD',
    currentText: `${latestRisk.toFixed(1).replace('.', ',')}%`,
    previousText: `Trước: ${prevRisk.toFixed(1).replace('.', ',')}%`,
    deltaText:
      Math.abs(riskDiff) < 0.05
        ? '→ Không đổi (0%)'
        : riskDiff < 0
          ? `↓ Giảm ${Math.abs(riskDiff).toFixed(1).replace('.', ',')}%`
          : `↑ Tăng ${riskDiff.toFixed(1).replace('.', ',')}%`,
    tone: Math.abs(riskDiff) < 0.05 ? 'neutral' : riskDiff < 0 ? 'improved' : 'worsened',
  }

  const egfrRecords = recordsDesc.filter(
    (r) => getNumericSummaryField(r, 'egfr_value') !== null
  )
  let egfrCard: DeltaMetricCardData
  if (egfrRecords.length >= 2) {
    const cur = getNumericSummaryField(egfrRecords[0], 'egfr_value')!
    const prev = getNumericSummaryField(egfrRecords[1], 'egfr_value')!
    const diff = cur - prev
    egfrCard = {
      id: 'egfr',
      label: 'Chỉ số lọc cầu thận eGFR',
      currentText: `${formatViNum(cur, 1)} mL/phút`,
      previousText: `Trước: ${formatViNum(prev, 1)} mL/phút`,
      deltaText:
        Math.abs(diff) < 0.1
          ? '→ Ổn định'
          : diff > 0
            ? `↑ Tăng ${formatViNum(diff, 1)} (cải thiện)`
            : `↓ Giảm ${formatViNum(Math.abs(diff), 1)}`,
      tone: Math.abs(diff) < 0.1 ? 'neutral' : diff > 0 ? 'improved' : 'worsened',
    }
  } else {
    const single = egfrRecords[0]
      ? getNumericSummaryField(egfrRecords[0], 'egfr_value')
      : null
    egfrCard = {
      id: 'egfr',
      label: 'Chỉ số lọc cầu thận eGFR',
      currentText: single !== null ? `${formatViNum(single, 1)} mL/phút` : 'Chưa có',
      previousText: 'Cần ≥ 2 lần đo có eGFR',
      deltaText: 'Chưa đủ dữ liệu so sánh',
      tone: 'empty',
    }
  }

  const scRecords = recordsDesc.filter((r) => getNumericSummaryField(r, 'sc') !== null)
  let scCard: DeltaMetricCardData
  if (scRecords.length >= 2) {
    const cur = getNumericSummaryField(scRecords[0], 'sc')!
    const prev = getNumericSummaryField(scRecords[1], 'sc')!
    const diff = cur - prev
    scCard = {
      id: 'sc',
      label: 'Creatinine huyết thanh (SC)',
      currentText: `${formatViNum(cur, 2)} mg/dL`,
      previousText: `Trước: ${formatViNum(prev, 2)} mg/dL`,
      deltaText:
        Math.abs(diff) < 0.01
          ? '→ Ổn định'
          : diff < 0
            ? `↓ Giảm ${formatViNum(Math.abs(diff), 2)} mg/dL`
            : `↑ Tăng ${formatViNum(diff, 2)} mg/dL`,
      tone: Math.abs(diff) < 0.01 ? 'neutral' : diff < 0 ? 'improved' : 'worsened',
    }
  } else {
    const single = scRecords[0] ? getNumericSummaryField(scRecords[0], 'sc') : null
    scCard = {
      id: 'sc',
      label: 'Creatinine huyết thanh (SC)',
      currentText: single !== null ? `${formatViNum(single, 2)} mg/dL` : 'Chưa có',
      previousText: 'Cần ≥ 2 lần đo xét nghiệm',
      deltaText: 'Chưa đủ dữ liệu so sánh',
      tone: 'empty',
    }
  }

  return [riskCard, egfrCard, scCard]
}

export function HistoryPanel({
  onClose,
  onStartNewAssessment,
  embedded = false,
}: HistoryPanelProps) {
  const { user, token, openAuthModal } = useAuth()
  const [records, setRecords] = useState<HistoryRecord[]>([])
  const [loadedForToken, setLoadedForToken] = useState<string | null | undefined>(
    undefined
  )
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | 'all' | null>(null)
  const [metric, setMetric] = useState<HistoryMetric>('dual')
  const [confirmClear, setConfirmClear] = useState(false)

  const currentTokenKey = token ?? null
  const loading = Boolean(currentTokenKey) && loadedForToken !== currentTokenKey

  useEffect(() => {
    if (!token) {
      return
    }
    let active = true
    ;(async () => {
      try {
        const data = await fetchHistory({ authToken: token })
        if (active) {
          setRecords(data.records)
          setError(null)
          setConfirmClear(false)
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.userMessage
              : 'Không thể tải lịch sử theo dõi lúc này. Vui lòng thử lại.'
          )
        }
      } finally {
        if (active) {
          setLoadedForToken(token)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [token, user?.id])

  const visibleRecords = token ? records : []

  const handleDeleteOne = async (id: number) => {
    if (busyId !== null) return
    setBusyId(id)
    setError(null)
    try {
      await deleteHistoryRecord(id, { authToken: token })
      setRecords((prev) => prev.filter((r) => r.id !== id))
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.userMessage
          : 'Không thể xóa bản ghi lịch sử.'
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleClearAll = async () => {
    if (busyId !== null || records.length === 0) return
    setBusyId('all')
    setError(null)
    try {
      await clearAllHistory({ authToken: token })
      setRecords([])
      setConfirmClear(false)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.userMessage
          : 'Không thể xóa toàn bộ lịch sử.'
      )
    } finally {
      setBusyId(null)
    }
  }

  // Sắp xếp từ cũ -> mới để vẽ biểu đồ xu hướng từ trái sang phải
  const chronological = [...visibleRecords].reverse()
  const comparisonMetrics =
    visibleRecords.length >= 2 ? buildComparisonMetrics(visibleRecords) : []

  const chartEntries = chronological
    .map((rec, idx) => {
      if (metric === 'creatinine') {
        const sc = getNumericSummaryField(rec, 'sc')
        return sc !== null ? { rec, idx, value: sc } : null
      }
      if (metric === 'bp') {
        const bp = getNumericSummaryField(rec, 'bp')
        return bp !== null ? { rec, idx, value: bp } : null
      }
      return { rec, idx, value: Math.max(0, Math.min(1, rec.score)) }
    })
    .filter(
      (item): item is { rec: HistoryRecord; idx: number; value: number } => item !== null
    )

  const chartW = 640
  const chartH = 190
  const padX = 52
  const padY = 26
  const plotW = chartW - padX * 2
  const plotH = chartH - padY * 2

  const maxEgfrScale = Math.max(
    120,
    ...chronological
      .map((rec) => getNumericSummaryField(rec, 'egfr_value') ?? 0)
      .map((val) => val * 1.1)
  )

  const maxScale =
    metric === 'creatinine'
      ? Math.max(2, ...chartEntries.map((e) => e.value * 1.15))
      : metric === 'bp'
        ? Math.max(160, ...chartEntries.map((e) => e.value * 1.1))
        : 1

  const thresholdY =
    metric === 'risk' || metric === 'dual'
      ? padY + (1 - 0.35) * plotH
      : metric === 'creatinine'
        ? padY + (1 - Math.min(1, 1.3 / maxScale)) * plotH
        : padY + (1 - Math.min(1, 130 / maxScale)) * plotH

  const points = chartEntries.map((entry, idx) => {
    const x =
      chartEntries.length === 1
        ? padX + plotW / 2
        : padX + (idx / (chartEntries.length - 1)) * plotW
    const ratio = Math.max(0, Math.min(1, entry.value / maxScale))
    const y = padY + (1 - ratio) * plotH
    const labelText =
      metric === 'risk' || metric === 'dual'
        ? `${(entry.value * 100).toFixed(1).replace('.', ',')}%`
        : metric === 'creatinine'
          ? `${String(Number(entry.value.toFixed(2))).replace('.', ',')}`
          : `${Math.round(entry.value)}`
    return { x, y, labelText, rec: entry.rec, rawValue: entry.value }
  })

  const egfrDualPoints =
    metric === 'dual'
      ? chronological
          .map((rec, idx) => {
            const egfr = getNumericSummaryField(rec, 'egfr_value')
            if (egfr === null) return null
            const x =
              chronological.length === 1
                ? padX + plotW / 2
                : padX + (idx / (chronological.length - 1)) * plotW
            const y = padY + (1 - Math.max(0, Math.min(1, egfr / maxEgfrScale))) * plotH
            return { x, y, egfr, rec }
          })
          .filter(
            (pt): pt is { x: number; y: number; egfr: number; rec: HistoryRecord } =>
              pt !== null
          )
      : []

  const egfrPolylinePoints = egfrDualPoints
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ')

  const polylinePoints = points
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ')
  const baselineY = chartH - padY
  const areaPoints =
    points.length > 1
      ? `${points[0].x.toFixed(1)},${baselineY.toFixed(1)} ${polylinePoints} ${points[points.length - 1].x.toFixed(1)},${baselineY.toFixed(1)}`
      : ''

  const metricSubtitle =
    metric === 'dual'
      ? 'Theo dõi song song Xác suất nguy cơ (%) và eGFR (mL/min/1,73m²) theo thời gian'
      : metric === 'risk'
        ? 'Mức độ nguy cơ ước tính (%) · Đường nét đứt là mốc cần lưu ý'
        : metric === 'creatinine'
          ? 'Chỉ số Creatinine máu (mg/dL) qua các lần có phiếu xét nghiệm'
          : 'Chỉ số huyết áp (mmHg) qua các lần đã lưu'

  const content = (
    <div className={`history-panel ${embedded ? 'history-panel--embedded' : ''}`}>
      <div className="history-header">
        <div>
          <span className="history-eyebrow">Mỗi lần kiểm tra là một bước chăm sóc</span>
          <h1 id="history-heading" className="wizard-heading history-title">
            Lịch sử theo dõi sức khỏe thận
          </h1>
          <p className="wizard-lead history-lead">
            Hiển thị các lần kiểm tra mà bạn đã chủ động lưu lại trên thiết bị này. Bạn có
            thể xóa từng mục hoặc xóa toàn bộ bất kỳ lúc nào.
          </p>
        </div>

        <div className="history-header-actions">
          {embedded && onStartNewAssessment ? (
            <button
              type="button"
              className="btn btn-primary history-new-btn"
              onClick={onStartNewAssessment}
            >
              <FigmaIcon name="plus" size={18} />
              <span>Kiểm tra mới</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary history-close-btn"
              onClick={onClose}
              aria-label="Đóng màn hình lịch sử"
            >
              <CloseIcon size={18} />
              <span>Quay lại</span>
            </button>
          )}
        </div>
      </div>

      {!user && (
        <div className="guest-auth-nudge" role="note">
          <span>
            Vui lòng đăng nhập để xem và lưu trữ hồ sơ sức khỏe của riêng bạn.
          </span>
          <button
            type="button"
            className="btn btn-primary guest-auth-nudge-btn"
            onClick={() =>
              openAuthModal(
                'login',
                'Vui lòng đăng nhập hoặc tạo tài khoản miễn phí để xem hồ sơ sức khỏe của riêng bạn.'
              )
            }
          >
            Đăng nhập
          </button>
        </div>
      )}

      {error && (
        <div className="wizard-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <p className="history-empty-text">Đang mở sổ theo dõi sức khỏe của bạn...</p>
      ) : visibleRecords.length === 0 ? (
        <div className="history-empty-box">
          <div className="history-empty-content">
            <div className="history-empty-icon" aria-hidden="true">
              <FigmaIcon name="chart" size={30} />
            </div>
            <h2 className="history-empty-heading">
              Hành trình theo dõi bắt đầu từ lần đầu tiên
            </h2>
            <p className="history-empty-text">
              Bạn chưa lưu kết quả kiểm tra nào. Sau khi xem kết quả phân tích, hãy bấm
              nút Lưu để theo dõi diễn biến sức khỏe qua biểu đồ thời gian.
            </p>
            {onStartNewAssessment && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={onStartNewAssessment}
              >
                Bắt đầu kiểm tra mới
              </button>
            )}
          </div>

          {/* Đồ họa minh họa biểu đồ xu hướng mờ tinh tế */}
          <div className="history-empty-visual" aria-hidden="true">
            <svg
              viewBox="0 0 280 136"
              className="history-empty-chart-svg"
              fill="none"
            >
              <defs>
                <linearGradient id="emptyTrendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0d9488" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#0d9488" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              <line x1="16" y1="30" x2="264" y2="30" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="16" y1="68" x2="264" y2="68" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="16" y1="106" x2="264" y2="106" stroke="#cbd5e1" strokeWidth="1" />
              <path
                d="M28 84 C68 78, 92 48, 128 56 C164 64, 198 34, 250 38 L250 106 L28 106 Z"
                fill="url(#emptyTrendFill)"
              />
              <path
                d="M28 84 C68 78, 92 48, 128 56 C164 64, 198 34, 250 38"
                stroke="#0d9488"
                strokeOpacity="0.55"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="28" cy="84" r="4.5" fill="#ffffff" stroke="#0d9488" strokeWidth="2" strokeOpacity="0.7" />
              <circle cx="128" cy="56" r="4.5" fill="#ffffff" stroke="#0d9488" strokeWidth="2" strokeOpacity="0.7" />
              <circle cx="192" cy="41" r="4.5" fill="#ffffff" stroke="#0d9488" strokeWidth="2" strokeOpacity="0.7" />
              <circle cx="250" cy="38" r="5" fill="#0d9488" fillOpacity="0.75" stroke="#ffffff" strokeWidth="2" />
            </svg>
            <span className="history-empty-visual-caption">
              Biểu đồ xu hướng sẽ hiển thị tại đây
            </span>
          </div>
        </div>
      ) : (
        <>
          {comparisonMetrics.length > 0 && (
            <section
              className="history-compare-card"
              aria-labelledby="history-compare-heading"
            >
              <div className="history-compare-head">
                <div>
                  <h2 id="history-compare-heading" className="result-section-heading">
                    So sánh với lần kiểm tra trước
                  </h2>
                  <p className="history-compare-sub">
                    Lần mới nhất ({formatDateTimeVi(visibleRecords[0].created_at)}) so với
                    lần trước ({formatDateTimeVi(visibleRecords[1].created_at)})
                  </p>
                </div>
              </div>

              <div className="history-delta-grid">
                {comparisonMetrics.map((item) => (
                  <div key={item.id} className="history-delta-card">
                    <span className="history-delta-label">{item.label}</span>
                    <strong className="history-delta-current">{item.currentText}</strong>
                    <div className="history-delta-meta">
                      <span className="history-delta-prev">{item.previousText}</span>
                      <span className={`history-delta-pill is-${item.tone}`}>
                        {item.deltaText}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="history-chart-card">
            <div className="history-chart-top">
              <div>
                <h2 className="result-section-heading">
                  Sức khỏe của bạn qua thời gian ({visibleRecords.length} lần đã lưu)
                </h2>
                <span className="history-chart-sub">{metricSubtitle}</span>
              </div>

              <div
                role="tablist"
                aria-label="Chỉ số biểu đồ"
                className="history-metric-tabs"
              >
                {(
                  [
                    { id: 'dual', label: 'Nguy cơ & eGFR' },
                    { id: 'risk', label: 'Mức nguy cơ' },
                    { id: 'creatinine', label: 'Creatinine' },
                    { id: 'bp', label: 'Huyết áp' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={metric === tab.id}
                    className={`history-metric-tab ${
                      metric === tab.id ? 'is-active' : ''
                    }`}
                    onClick={() => setMetric(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {metric === 'dual' && (
              <div className="history-dual-legend" aria-label="Chú giải biểu đồ song song">
                <span className="history-legend-item">
                  <span className="history-legend-swatch is-teal" aria-hidden="true" />
                  <span>Xác suất nguy cơ CKD (%) — trục trái</span>
                </span>
                <span className="history-legend-item">
                  <span className="history-legend-swatch is-sky" aria-hidden="true" />
                  <span>Chỉ số eGFR (mL/min/1,73m²) — trục phải</span>
                </span>
              </div>
            )}

            {points.length === 0 ? (
              <p className="history-empty-metric">
                Chưa có bản ghi xét nghiệm 8 chỉ số nào chứa thông số{' '}
                {metric === 'creatinine' ? 'Creatinine' : 'Huyết áp'}. Hãy chuyển sang tab
                Mức nguy cơ để xem đầy đủ các lần kiểm tra.
              </p>
            ) : (
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="history-chart-svg"
                role="img"
                aria-label="Biểu đồ theo dõi diễn biến sức khỏe thận qua các lần đã lưu"
              >
                <defs>
                  <linearGradient id="historyAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0d9488" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#0d9488" stopOpacity="0.01" />
                  </linearGradient>
                </defs>
                {/* Trục & đường gióng */}
                <line
                  x1={padX}
                  y1={padY}
                  x2={padX}
                  y2={chartH - padY}
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                />
                <line
                  x1={padX}
                  y1={chartH - padY}
                  x2={chartW - padX}
                  y2={chartH - padY}
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                />

                {metric === 'risk' || metric === 'dual' ? (
                  <>
                    <text x="12" y={padY + 5} className="history-axis-text">
                      100%
                    </text>
                    <text x="8" y={thresholdY + 4} className="history-axis-text">
                      35%
                    </text>
                    <text x="16" y={chartH - padY + 4} className="history-axis-text">
                      0%
                    </text>
                  </>
                ) : (
                  <>
                    <text x="8" y={padY + 5} className="history-axis-text">
                      {metric === 'creatinine'
                        ? String(Number(maxScale.toFixed(1))).replace('.', ',')
                        : Math.round(maxScale)}
                    </text>
                    <text x="14" y={chartH - padY + 4} className="history-axis-text">
                      0
                    </text>
                  </>
                )}

                {metric === 'dual' && (
                  <>
                    <line
                      x1={chartW - padX}
                      y1={padY}
                      x2={chartW - padX}
                      y2={chartH - padY}
                      stroke="#bae6fd"
                      strokeWidth="1.5"
                    />
                    <text x={chartW - padX + 6} y={padY + 5} className="history-axis-text">
                      {Math.round(maxEgfrScale)}
                    </text>
                    <text x={chartW - padX + 6} y={chartH - padY + 4} className="history-axis-text">
                      0
                    </text>
                  </>
                )}

                {/* Đường mốc tham khảo */}
                <line
                  x1={padX}
                  y1={thresholdY}
                  x2={chartW - padX}
                  y2={thresholdY}
                  stroke="#d97706"
                  strokeWidth="1.5"
                  strokeDasharray="6 4"
                />

                {/* Vùng gradient & Đường xu hướng chính */}
                {points.length > 1 && (
                  <>
                    <polygon fill="url(#historyAreaGrad)" points={areaPoints} />
                    <polyline
                      fill="none"
                      stroke="#0f766e"
                      strokeWidth="3"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={polylinePoints}
                    />
                  </>
                )}

                {/* Đường xu hướng eGFR song song (chế độ Nguy cơ & eGFR) */}
                {metric === 'dual' && egfrDualPoints.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="2.5"
                    strokeDasharray="5 3"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={egfrPolylinePoints}
                  />
                )}

                {metric === 'dual' &&
                  egfrDualPoints.map((pt) => (
                    <g key={`egfr-${pt.rec.id}`}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="5"
                        fill="#0284c7"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y={Math.min(chartH - padY - 6, pt.y + 16)}
                        textAnchor="middle"
                        className="history-egfr-point-label"
                      >
                        eGFR {formatViNum(pt.egfr, 0)}
                      </text>
                    </g>
                  ))}

                {/* Các điểm */}
                {points.map((pt, i) => (
                  <g key={pt.rec.id}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="6"
                      fill={
                        (metric === 'risk' || metric === 'dual') && pt.rec.score >= 0.35
                          ? '#d97706'
                          : '#0f766e'
                      }
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      dx={
                        i === 0 && points.length > 1
                          ? 6
                          : i === points.length - 1 && points.length > 1
                            ? -6
                            : 0
                      }
                      y={Math.max(15, pt.y - 11)}
                      textAnchor={
                        i === 0 && points.length > 1
                          ? 'start'
                          : i === points.length - 1 && points.length > 1
                            ? 'end'
                            : 'middle'
                      }
                      className="history-point-label"
                    >
                      #{i + 1}: {pt.labelText}
                    </text>
                  </g>
                ))}
              </svg>
            )}
          </div>

          <div className="history-list-header">
            <h2 className="result-section-heading">Bảng tổng hợp các lần kiểm tra</h2>
            <div className="history-clear-group">
              {!confirmClear ? (
                <button
                  id="clear-all-history-btn"
                  type="button"
                  className="btn btn-secondary history-clear-btn"
                  disabled={busyId !== null}
                  onClick={() => setConfirmClear(true)}
                >
                  Xóa toàn bộ lịch sử
                </button>
              ) : (
                <div className="history-confirm-clear-row">
                  <span className="history-confirm-clear-text">
                    Xóa tất cả trên thiết bị này?
                  </span>
                  <button
                    id="confirm-clear-all-history-btn"
                    type="button"
                    className="btn history-confirm-yes-btn"
                    disabled={busyId !== null}
                    onClick={handleClearAll}
                  >
                    {busyId === 'all' ? 'Đang xóa...' : 'Có, xóa tất cả'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary history-clear-btn"
                    disabled={busyId !== null}
                    onClick={() => setConfirmClear(false)}
                  >
                    Giữ lại
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="history-table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th scope="col">Thời gian</th>
                  <th scope="col">Hình thức</th>
                  <th scope="col">Chỉ số chính</th>
                  <th scope="col">Ước tính</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleRecords.map((rec) => {
                  const sc = getNumericSummaryField(rec, 'sc')
                  const bp = getNumericSummaryField(rec, 'bp')
                  const riskPct = (rec.score * 100).toFixed(1).replace('.', ',')
                  const groupLabel = getFriendlyGroupLabel(rec.predicted_group)
                  const metricDetail =
                    sc !== null || bp !== null
                      ? [
                          sc !== null
                            ? `Creatinine ${String(sc).replace('.', ',')} mg/dL`
                            : null,
                          bp !== null ? `Huyết áp ${Math.round(bp)} mmHg` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : rec.label
                  return (
                    <tr key={rec.id} className="history-table-row">
                      <td>{formatDateTimeVi(rec.created_at)}</td>
                      <td>
                        <span className="history-mode-badge">
                          {rec.mode === 'deep_ml'
                            ? 'Phân tích 8 chỉ số'
                            : 'Kiểm tra nhanh'}
                        </span>
                      </td>
                      <td>
                        <div className="history-cell-main">{rec.label}</div>
                        {metricDetail !== rec.label && (
                          <div className="history-cell-sub">{metricDetail}</div>
                        )}
                      </td>
                      <td>
                        <strong>{riskPct}%</strong>
                        <div className="history-cell-sub">{groupLabel}</div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="wizard-review-edit-btn"
                          disabled={busyId !== null}
                          onClick={() => handleDeleteOne(rec.id)}
                          aria-label={`Xóa bản ghi ${rec.label}`}
                        >
                          {busyId === rec.id ? '...' : 'Xóa'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )

  if (embedded) {
    return content
  }

  return (
    <div className="history-shell">
      <div className="container history-container">{content}</div>
    </div>
  )
}
