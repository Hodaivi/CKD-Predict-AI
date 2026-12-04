import { useEffect, useId, useState, type CSSProperties } from 'react'
import { prefersReducedMotion, useCountUp } from '../../utils/useCountUp.ts'
import './Spatial3D.css'

interface VolumetricRiskDial3DProps {
  score: number // 0..1
  threshold: number // 0.35
  scoreValueId?: string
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

export function VolumetricRiskDial3D({
  score,
  threshold,
  scoreValueId,
}: VolumetricRiskDial3DProps) {
  const uid = useId().replace(/:/g, '')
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
  const thInner = polarToCartesian(cx, cy, r - 17, thresholdAngle)
  const thOuter = polarToCartesian(cx, cy, r + 15, thresholdAngle)

  const riskPercent = Number((clampedScore * 100).toFixed(1))
  const riskPercentText = riskPercent.toFixed(1).replace('.', ',')
  const animatedPercent = useCountUp(riskPercent, { durationMs: 1000, decimals: 1 })
  const animatedPercentText = animatedPercent.toFixed(1).replace('.', ',')

  const levelMeta =
    clampedScore < clampedThreshold
      ? {
          tone: 'low' as const,
          label: 'Mức độ nguy cơ thấp (Chỉ số ổn định)',
          badgeClass: 'gauge-zone-pill--low',
          strokeColor: '#059669',
          strokeLight: '#34d399',
        }
      : clampedScore < 0.65
        ? {
            tone: 'mid' as const,
            label: 'Mức độ cần lưu ý (Nên theo dõi thêm)',
            badgeClass: 'gauge-zone-pill--mid',
            strokeColor: '#d97706',
            strokeLight: '#fbbf24',
          }
        : {
            tone: 'high' as const,
            label: 'Có dấu hiệu nguy cơ cao (Cần đi khám chuyên khoa)',
            badgeClass: 'gauge-zone-pill--high',
            strokeColor: '#e11d48',
            strokeLight: '#fb7185',
          }

  const gaugeArcStyle = {
    '--gauge-circumference': `${arcLength.toFixed(2)}`,
    '--gauge-target-offset': `${targetOffset.toFixed(2)}`,
  } as CSSProperties

  const needleGroupStyle = {
    '--needle-angle': `${targetAngleDeg.toFixed(2)}deg`,
  } as CSSProperties

  return (
    <div className="dial-3d-wrap">
      <div className="dial-3d-svg-shell">
        <div
          className={`dial-3d-ambient-glow dial-3d-ambient-glow--${levelMeta.tone}`}
          aria-hidden="true"
        />

        <svg
          viewBox="0 0 320 180"
          className="dial-3d-svg"
          role="img"
          aria-label={`Biểu đồ đồng hồ 3D mức độ nguy cơ ước tính ${riskPercentText}%`}
        >
          <defs>
            <linearGradient id={`dialWell-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#cbd5e1" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#f8fafc" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id={`dialBevel-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={levelMeta.strokeLight} />
              <stop offset="100%" stopColor={levelMeta.strokeColor} />
            </linearGradient>
            <filter id={`needleShadow-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#0f172a" floodOpacity="0.28" />
            </filter>
          </defs>

          {/* Rãnh đổ bóng âm 3D bên dưới cung tròn */}
          <path
            d={describeArc(cx, cy, r, 0, 1)}
            fill="none"
            stroke={`url(#dialWell-${uid})`}
            strokeWidth="28"
            strokeLinecap="round"
          />

          {/* 3 dải màu phân tầng trên rãnh */}
          <path
            d={describeArc(cx, cy, r, 0, 0.35)}
            fill="none"
            stroke="#059669"
            strokeOpacity="0.22"
            strokeWidth="22"
            strokeLinecap="butt"
          />
          <path
            d={describeArc(cx, cy, r, 0.35, 0.65)}
            fill="none"
            stroke="#d97706"
            strokeOpacity="0.22"
            strokeWidth="22"
            strokeLinecap="butt"
          />
          <path
            d={describeArc(cx, cy, r, 0.65, 1)}
            fill="none"
            stroke="#e11d48"
            strokeOpacity="0.22"
            strokeWidth="22"
            strokeLinecap="butt"
          />

          {/* Cung khối 3D quét mượt từ 0% tới giá trị thực */}
          <path
            d={describeArc(cx, cy, r, 0, 1)}
            fill="none"
            stroke={`url(#dialBevel-${uid})`}
            strokeWidth="22"
            strokeLinecap="butt"
            strokeDasharray={arcLength.toFixed(2)}
            className={`gauge-active-arc ${swept ? 'is-swept' : ''}`}
            style={gaugeArcStyle}
          />

          {/* Đường viền sáng phản chiếu mép trên cung tròn */}
          <path
            d={describeArc(cx, cy, r + 8, 0, 1)}
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.52"
            strokeWidth="2"
            strokeDasharray={((Math.PI * (r + 8))).toFixed(2)}
            className={`gauge-active-arc ${swept ? 'is-swept' : ''}`}
            style={
              {
                '--gauge-circumference': `${(Math.PI * (r + 8)).toFixed(2)}`,
                '--gauge-target-offset': `${(Math.PI * (r + 8) * (1 - clampedScore)).toFixed(2)}`,
              } as CSSProperties
            }
          />

          {/* Vạch mốc cần lưu ý */}
          <line
            x1={thInner.x}
            y1={thInner.y}
            x2={thOuter.x}
            y2={thOuter.y}
            stroke="#0f172a"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Kim chỉ thị 3D có đổ bóng */}
          <g
            className={`dial-3d-needle-group ${swept ? 'is-swept' : ''}`}
            style={needleGroupStyle}
            filter={`url(#needleShadow-${uid})`}
          >
            <polygon
              points={`${cx},${cy - 4.5} ${cx - (r - 12)},${cy} ${cx},${cy + 4.5}`}
              fill="#0f172a"
            />
          </g>

          {/* Trục tâm nổi 3D */}
          <circle cx={cx} cy={cy} r="11" fill="#065f46" stroke="#ffffff" strokeWidth="3.5" />
          <circle cx={cx} cy={cy} r="4" fill="#ccfbf1" />

          {/* Nhãn thang đo */}
          <text x="20" y="170" className="gauge-svg-label">
            Thấp
          </text>
          <text
            x={thOuter.x - 20}
            y={Math.max(18, thOuter.y - 8)}
            className="gauge-svg-threshold"
          >
            Mốc lưu ý
          </text>
          <text x="272" y="170" className="gauge-svg-label">
            Cao
          </text>
        </svg>

        <div className="dial-3d-readout">
          <span id={scoreValueId} className="dial-3d-score-big">
            {animatedPercentText}%
          </span>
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
