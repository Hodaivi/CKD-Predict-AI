import { useEffect, useState, type CSSProperties } from 'react'
import type { FactorContribution } from '../../types/ckd.ts'
import { prefersReducedMotion } from '../../utils/useCountUp.ts'

interface FactorImpactChartProps {
  factors: FactorContribution[]
  method?: string
  className?: string
}

export function FactorImpactChart({ factors, className }: FactorImpactChartProps) {
  const [expanded, setExpanded] = useState<boolean>(() => prefersReducedMotion())

  useEffect(() => {
    if (expanded) return
    const timer = window.setTimeout(() => {
      setExpanded(true)
    }, 950)
    return () => window.clearTimeout(timer)
  }, [expanded])

  if (!factors || factors.length === 0) return null

  const maxPercent = Math.max(
    1,
    ...factors.map((f) => Math.max(0, f.impact_percent))
  )

  const increaseFactors = factors.filter((f) => f.direction === 'increase')
  const protectiveFactors = factors.filter((f) => f.direction !== 'increase')

  const renderFactorItem = (factor: FactorContribution, index: number) => {
    const widthPct = Math.max(
      6,
      Math.round((factor.impact_percent / maxPercent) * 100)
    )
    const dirClass =
      factor.direction === 'increase'
        ? 'is-increase'
        : factor.direction === 'decrease'
          ? 'is-decrease'
          : 'is-neutral'
    const dirLabel =
      factor.direction === 'increase'
        ? 'Tăng nguy cơ'
        : factor.direction === 'decrease'
          ? 'Giúp giảm nguy cơ'
          : 'Ít ảnh hưởng'
    const plainExplanation =
      factor.direction === 'increase'
        ? `${factor.label_vi} (${factor.value_display}) góp phần làm tăng mức độ lưu ý trong lần kiểm tra này.`
        : factor.direction === 'decrease'
          ? `${factor.label_vi} (${factor.value_display}) đang ở mức tích cực, giúp kéo mức độ nguy cơ xuống thấp hơn.`
          : `${factor.label_vi} (${factor.value_display}) hầu như không làm thay đổi mức độ nguy cơ.`

    return (
      <li key={factor.feature} className="factor-bar-item">
        <div className="factor-bar-top">
          <div className="factor-title-group">
            <span className="factor-name">{factor.label_vi}</span>
            <span className="factor-value-chip">{factor.value_display}</span>
          </div>
          <div className="factor-meta-group">
            <span className={`factor-dir-badge ${dirClass}`}>{dirLabel}</span>
            <span className="factor-pct">
              {String(factor.impact_percent).replace('.', ',')}%
            </span>
          </div>
        </div>

        <div className="factor-track" aria-hidden="true">
          <div
            className={`factor-fill ${dirClass}`}
            style={
              {
                '--factor-width': `${widthPct}%`,
                transitionDelay: `${index * 90}ms`,
              } as CSSProperties
            }
          />
        </div>

        <p className="factor-explain-text">{plainExplanation}</p>
      </li>
    )
  }

  return (
    <section
      id="result-factors-section"
      className={`result-surface factor-card ${className ?? ''}`.trim()}
      aria-labelledby="result-factors-heading"
    >
      <div className="factors-header">
        <div>
          <h2 id="result-factors-heading" className="result-section-heading">
            Các yếu tố ảnh hưởng chính
          </h2>
          <p className="result-section-sub">
            Phân tách giữa chỉ số làm tăng lưu ý và chỉ số đang giúp bảo vệ thận của bạn.
          </p>
        </div>

        <div className="factors-legend" aria-hidden="true">
          <span className="factors-legend-item">
            <span className="factors-legend-dot is-increase" />
            <span>Tăng nguy cơ</span>
          </span>
          <span className="factors-legend-item">
            <span className="factors-legend-dot is-decrease" />
            <span>Giảm nguy cơ</span>
          </span>
        </div>
      </div>

      <div className="factor-groups-wrap">
        {increaseFactors.length > 0 && (
          <div className="factor-group">
            <p className="factor-group-label is-increase">Yếu tố làm tăng nguy cơ</p>
            <ul className={`factor-bar-list ${expanded ? 'is-expanded' : ''}`}>
              {increaseFactors.map((factor, idx) => renderFactorItem(factor, idx))}
            </ul>
          </div>
        )}

        {increaseFactors.length > 0 && protectiveFactors.length > 0 && (
          <div className="factor-group-divider" aria-hidden="true" />
        )}

        {protectiveFactors.length > 0 && (
          <div className="factor-group">
            <p className="factor-group-label is-decrease">
              Yếu tố bảo vệ / giúp giảm nguy cơ
            </p>
            <ul className={`factor-bar-list ${expanded ? 'is-expanded' : ''}`}>
              {protectiveFactors.map((factor, idx) =>
                renderFactorItem(factor, increaseFactors.length + idx)
              )}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
