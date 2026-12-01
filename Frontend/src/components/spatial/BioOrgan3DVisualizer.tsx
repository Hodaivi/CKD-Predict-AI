import { useEffect, useId, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../utils/useCountUp.ts'
import './Spatial3D.css'

interface BioOrgan3DVisualizerProps {
  variant?: 'hero' | 'analyzing'
}

export function BioOrgan3DVisualizer({
  variant = 'hero',
}: BioOrgan3DVisualizerProps) {
  const uid = useId().replace(/:/g, '')
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)
  const allowParallaxRef = useRef(true)

  useEffect(() => {
    const isCoarse =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches
    allowParallaxRef.current = !prefersReducedMotion() && !isCoarse && variant === 'hero'
  }, [variant])

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!allowParallaxRef.current || paused) return
    const stage = stageRef.current
    const scene = sceneRef.current
    if (!stage || !scene) return

    const rect = stage.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const rx = (0.5 - (event.clientY - rect.top) / rect.height) * 14
    const ry = ((event.clientX - rect.left) / rect.width - 0.5) * 14
    scene.style.setProperty('--bio-rx', `${rx.toFixed(2)}deg`)
    scene.style.setProperty('--bio-ry', `${ry.toFixed(2)}deg`)
  }

  const handlePointerLeave = () => {
    const scene = sceneRef.current
    if (!scene) return
    scene.style.setProperty('--bio-rx', '0deg')
    scene.style.setProperty('--bio-ry', '0deg')
  }

  const isAnalyzing = variant === 'analyzing'

  return (
    <div
      ref={stageRef}
      className={`bio-3d-stage ${isAnalyzing ? 'bio-3d-stage--analyzing' : ''} ${
        paused ? 'is-paused' : ''
      }`.trim()}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div ref={sceneRef} className="bio-3d-scene">
        <div className="bio-3d-glow-halo" aria-hidden="true" />

        {/* Quỹ đạo không gian 3D */}
        <div className="bio-3d-orbit bio-3d-orbit--outer" aria-hidden="true">
          <div className="bio-3d-orbit-rotor">
            <span className="bio-3d-particle" />
          </div>
        </div>
        <div className="bio-3d-orbit bio-3d-orbit--inner" aria-hidden="true">
          <div className="bio-3d-orbit-rotor">
            <span className="bio-3d-particle bio-3d-particle--secondary" />
          </div>
        </div>

        {/* Lõi sinh học 3D nhiều tầng */}
        <div className="bio-3d-core">
          <svg
            viewBox="0 0 240 220"
            className="bio-3d-svg"
            role={isAnalyzing ? undefined : 'img'}
            aria-hidden={isAnalyzing ? true : undefined}
            aria-label={
              isAnalyzing
                ? undefined
                : 'Mô hình 3D minh họa đôi thận khỏe mạnh đang tuần hoàn ổn định'
            }
          >
            <defs>
              <radialGradient id={`coreHalo-${uid}`} cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
                <stop offset="65%" stopColor="#ccfbf1" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#0d9488" stopOpacity="0.06" />
              </radialGradient>
              <linearGradient id={`organMain-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#2dd4bf" />
                <stop offset="52%" stopColor="#0d9488" />
                <stop offset="100%" stopColor="#065f46" />
              </linearGradient>
              <linearGradient id={`organHighlight-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Nền cầu kính sinh học */}
            <circle
              cx="120"
              cy="110"
              r="88"
              fill={`url(#coreHalo-${uid})`}
              stroke="rgba(13, 148, 136, 0.24)"
              strokeWidth="1.5"
            />
            <circle
              cx="120"
              cy="110"
              r="72"
              fill="none"
              stroke="rgba(6, 95, 70, 0.16)"
              strokeDasharray="4 6"
              strokeWidth="1.25"
            />

            {/* Mạch tuần hoàn trung tâm */}
            <path
              d="M120 44v58m0-14-24 10m24-10 24 10"
              fill="none"
              stroke="#e11d48"
              strokeOpacity="0.48"
              strokeWidth="6"
              strokeLinecap="round"
            />

            {/* Thận trái 3D */}
            <path
              d="M102 88c0-27-23-38-41-21-22 20-22 61 2 77 21 15 41-3 37-21-2-10-15-10-13-21 1-6 15-5 15-14Z"
              fill={`url(#organMain-${uid})`}
              stroke="#064e3b"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            <path
              d="M72 78c-10 7-14 21-12 31"
              fill="none"
              stroke={`url(#organHighlight-${uid})`}
              strokeWidth="4.5"
              strokeLinecap="round"
            />

            {/* Thận phải 3D */}
            <path
              d="M138 88c0-27 23-38 41-21 22 20 22 61-2 77-21 15-41-3-37-21 2-10 15-10 13-21-1-6-15-5-15-14Z"
              fill={`url(#organMain-${uid})`}
              stroke="#064e3b"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            <path
              d="M168 78c10 7 14 21 12 31"
              fill="none"
              stroke={`url(#organHighlight-${uid})`}
              strokeWidth="4.5"
              strokeLinecap="round"
            />

            {/* Niệu quản cân bằng */}
            <path
              d="M95 107c20 4 17 30 17 62m33-62c-20 4-17 30-17 62"
              fill="none"
              stroke="#d97706"
              strokeOpacity="0.58"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Các thẻ thông tin nổi lớp trục Z (chỉ ở Hero) */}
        {!isAnalyzing && (
          <>
            <div className="bio-3d-chip bio-3d-chip--top" aria-hidden="true">
              <span className="bio-3d-chip-dot" />
              <span>Lọc máu cân bằng</span>
            </div>
            <div className="bio-3d-chip bio-3d-chip--bottom" aria-hidden="true">
              <span className="bio-3d-chip-dot bio-3d-chip-dot--sky" />
              <span>Theo dõi 8 chỉ số</span>
            </div>
          </>
        )}
      </div>

      {!isAnalyzing && (
        <button
          type="button"
          className="bio-3d-status-toggle"
          aria-pressed={paused}
          aria-label={
            paused
              ? 'Nhấn để tiếp tục chuyển động minh họa sinh học'
              : 'Nhấn để tạm dừng chuyển động minh họa sinh học'
          }
          onClick={() => setPaused((prev) => !prev)}
        >
          <span
            className={`bio-3d-status-dot ${paused ? 'is-paused' : ''}`}
            aria-hidden="true"
          />
          <span>
            {paused ? 'Đã tạm dừng chuyển động' : 'Nhịp sinh học ổn định'}
          </span>
        </button>
      )}
    </div>
  )
}
