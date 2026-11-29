import { useEffect, useState, type CSSProperties } from 'react'
import { prefersReducedMotion, useCountUp } from '../../utils/useCountUp.ts'

interface RiskGaugeChartProps {
  score: number // 0..1
  threshold: number // 0.35
}

function polarToCartesian(
  cx: number,
  cy: number,
  r: number,
  angleDeg: number
): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy - r * Math.sin(rad),
  }
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startRatio: number,
  endRatio: number
): string {
  const startAngle = 180 - startRatio * 180
  const endAngle = 180 - endRatio * 180
  const start = polarToCartesian(cx, cy, r, startAngle)
  const end = polarToCartesian(cx, cy, r, endAngle)
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

export function RiskGaugeChart({ score, threshold }: RiskGaugeChartProps) {
  const clampedScore = Math.max(0, Math.min(1, score))
  const clampedThreshold = Math.max(0, Math.min(1, threshold))

  const cx = 160
  const cy = 152
  const r = 112

  const arcLength = Math.PI * r
  const targetOffset = arcLength * (1 - clampedScore)
  const targetAngleDeg = clampedScore * 180

  const [swept, setSwept] = useState<boolean>(() => prefersReducedMotion())

  useEffect(() => {
    if (swept) return
    let frame2 = 0
    const frame1 = window.requestAnimationFrame(() => {
      frame2 = window.requestAnimationFrame(() => {
        setSwept(true)
      })
    })
    return () => {
      window.cancelAnimationFrame(frame1)
      if (frame2) window.cancelAnimationFrame(frame2)
    }
  }, [swept])

  const thresholdAngle = 180 - clampedThreshold * 180
  const thInner = polarToCartesian(cx, cy, r - 16, thresholdAngle)
  const thOuter = polarToCartesian(cx, cy, r + 14, thresholdAngle)

  const riskPercent = Math.round(clampedScore * 100)
  const animatedPercent = useCountUp(riskPercent, { durationMs: 1000, decimals: 0 })

  const levelMeta =
    clampedScore < clampedThreshold
      ? {
          label: 'Mức độ nguy cơ thấp (Chỉ số ổn định)',
          badgeClass: 'gauge-zone-pill--low',
          strokeColor: '#1f7a5c',
        }
      : clampedScore < 0.65
        ? {
            label: 'Mức độ cần lưu ý (Nên theo dõi thêm)',
            badgeClass: 'gauge-zone-pill--mid',
            strokeColor: '#c5822a',
          }
        : {
            label: 'Có dấu hiệu nguy cơ cao (Cần đi khám chuyên khoa)',
            badgeClass: 'gauge-zone-pill--high',
            strokeColor: '#b84a39',
          }

  const gaugeArcStyle = {
    '--gauge-circumference': `${arcLength.toFixed(2)}`,
    '--gauge-target-offset': `${targetOffset.toFixed(2)}`,
  } as CSSProperties

  const needleGroupStyle = {
    '--needle-angle': `${targetAngleDeg.toFixed(2)}deg`,
  } as CSSProperties

  return (
    <div className="gauge-card">
      <div className="gauge-svg-wrap">
        <svg
          viewBox="0 0 320 182"
          className="gauge-svg"
          role="img"
          aria-label={`Biểu đồ đồng hồ mức độ nguy cơ ước tính ${riskPercent}%`}
        >
          {/* 3 vùng màu Editorial Clinical Calm: Thấp, Cần theo dõi, Nguy cơ cao */}
          <path
            d={describeArc(cx, cy, r, 0, 0.35)}
            fill="none"
            stroke="#1f7a5c"
            strokeOpacity="0.28"
            strokeWidth="22"
            strokeLinecap="butt"
          />
          <path
            d={describeArc(cx, cy, r, 0.35, 0.65)}
            fill="none"
            stroke="#c5822a"
            strokeOpacity="0.28"
            strokeWidth="22"
            strokeLinecap="butt"
          />
          <path
            d={describeArc(cx, cy, r, 0.65, 1)}
            fill="none"
            stroke="#b84a39"
            strokeOpacity="0.28"
            strokeWidth="22"
            strokeLinecap="butt"
          />

          {/* Cung tròn quét mượt từ 0% tới đúng tỷ lệ thực tế */}
          <path
            d={describeArc(cx, cy, r, 0, 1)}
            fill="none"
            stroke={levelMeta.strokeColor}
            strokeWidth="22"
            strokeLinecap="butt"
            strokeDasharray={arcLength.toFixed(2)}
            className={`gauge-active-arc ${swept ? 'is-swept' : ''}`}
            style={gaugeArcStyle}
          />

          {/* Vạch mốc cần lưu ý */}
          <line
            x1={thInner.x}
            y1={thInner.y}
            x2={thOuter.x}
            y2={thOuter.y}
            stroke="#162421"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Kim chỉ mức độ hiện tại quay mượt từ 0deg */}
          <g
            className={`gauge-needle-group ${swept ? 'is-swept' : ''}`}
            style={needleGroupStyle}
          >
            <line
              x1={cx}
              y1={cy}
              x2={cx - (r - 12)}
              y2={cy}
              stroke="#162421"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
          <circle cx={cx} cy={cy} r="9" fill="#0f5c56" stroke="#ffffff" strokeWidth="3" />

          {/* Nhãn thang đo thân thiện */}
          <text x="20" y="172" className="gauge-svg-label">
            Thấp
          </text>
          <text
            x={thOuter.x - 20}
            y={Math.max(18, thOuter.y - 8)}
            className="gauge-svg-threshold"
          >
            Mốc lưu ý
          </text>
          <text x="272" y="172" className="gauge-svg-label">
            Cao
          </text>
        </svg>

        <div className="gauge-readout">
          <span className="gauge-score-big">{animatedPercent}%</span>
          <span className="gauge-score-caption">Mức độ nguy cơ ước tính</span>
          <span className={`gauge-zone-pill ${levelMeta.badgeClass}`}>
            {levelMeta.label}
          </span>
        </div>
      </div>

      <div className="gauge-legend" aria-hidden="true">
        <span className="gauge-legend-item">
          <span className="gauge-dot gauge-dot--low" /> Nguy cơ thấp
        </span>
        <span className="gauge-legend-item">
          <span className="gauge-dot gauge-dot--mid" /> Cần theo dõi
        </span>
        <span className="gauge-legend-item">
          <span className="gauge-dot gauge-dot--high" /> Nguy cơ cao
        </span>
      </div>
    </div>
  )
}
