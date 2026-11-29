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

  return (
    <section
      id="result-factors-section"
      className={`result-card ${className ?? ''}`.trim()}
      aria-labelledby="result-factors-heading"
    >
      <div className="factors-header">
        <div>
          <h2 id="result-factors-heading" className="result-section-heading">
            Các chỉ số ảnh hưởng chính đến kết quả của bạn
          </h2>
          <p className="result-section-sub">
            Những thông số nổi bật nhất góp phần tạo nên đánh giá lần này từ 8 chỉ số bạn
            đã cung cấp.
          </p>
        </div>
      </div>

      <ul className={`factor-bar-list ${expanded ? 'is-expanded' : ''}`}>
        {factors.map((factor, index) => {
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
              ? 'Làm tăng nguy cơ'
              : factor.direction === 'decrease'
                ? 'Giúp giảm nguy cơ'
                : 'Ít ảnh hưởng'
          const plainExplanation =
            factor.direction === 'increase'
              ? `${factor.label_vi} (${factor.value_display}) là yếu tố góp phần làm tăng mức độ nguy cơ trong lần kiểm tra này.`
              : factor.direction === 'decrease'
                ? `${factor.label_vi} (${factor.value_display}) đang ở mức tích cực, giúp giữ mức độ nguy cơ ở hướng thấp hơn.`
                : `${factor.label_vi} (${factor.value_display}) hầu như không làm thay đổi mức độ nguy cơ của bạn.`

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
        })}
      </ul>
    </section>
  )
}
