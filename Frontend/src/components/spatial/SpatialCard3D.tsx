import { useEffect, useRef, type ReactNode } from 'react'
import { prefersReducedMotion } from '../../utils/useCountUp.ts'
import './Spatial3D.css'

type GlowColor = 'emerald' | 'sky' | 'amber' | 'rose'

interface SpatialCard3DBaseProps {
  children: ReactNode
  as?: 'div' | 'section' | 'article' | 'button'
  maxTiltDeg?: number
  glowColor?: GlowColor
  stretch?: boolean
  interactive?: boolean
  className?: string
  bodyClassName?: string
  id?: string
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
  onClick?: (event: React.MouseEvent<HTMLElement>) => void
  'aria-labelledby'?: string
  'aria-label'?: string
  'data-home-mode'?: string
}

export function SpatialCard3D({
  children,
  as = 'div',
  maxTiltDeg = 6,
  glowColor = 'emerald',
  stretch = false,
  interactive = true,
  className = '',
  bodyClassName = '',
  id,
  type = 'button',
  disabled = false,
  onClick,
  'aria-labelledby': ariaLabelledBy,
  'aria-label': ariaLabel,
  'data-home-mode': dataHomeMode,
}: SpatialCard3DBaseProps) {
  const divRef = useRef<HTMLDivElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const articleRef = useRef<HTMLElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const targetTiltRef = useRef({ rx: 0, ry: 0, sx: 50, sy: 50, opacity: 0 })
  const currentTiltRef = useRef({ rx: 0, ry: 0 })
  const frameRef = useRef<number>(0)
  const motionEnabledRef = useRef(true)

  const getBodyElement = (): HTMLElement | null => {
    if (as === 'button') return buttonRef.current
    if (as === 'section') return sectionRef.current
    if (as === 'article') return articleRef.current
    return divRef.current
  }

  useEffect(() => {
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches

    motionEnabledRef.current = interactive && !prefersReducedMotion() && !isCoarsePointer

    return () => {
      if (frameRef.current) {
        window.cancelAnimationFrame(frameRef.current)
      }
    }
  }, [interactive])

  const startLoop = () => {
    if (frameRef.current) return

    const step = () => {
      const el = getBodyElement()
      if (!el) {
        frameRef.current = 0
        return
      }

      const target = targetTiltRef.current
      const cur = currentTiltRef.current
      cur.rx += (target.rx - cur.rx) * 0.16
      cur.ry += (target.ry - cur.ry) * 0.16

      el.style.setProperty('--rx', `${cur.rx.toFixed(2)}deg`)
      el.style.setProperty('--ry', `${cur.ry.toFixed(2)}deg`)
      el.style.setProperty('--sheen-x', `${target.sx.toFixed(1)}%`)
      el.style.setProperty('--sheen-y', `${target.sy.toFixed(1)}%`)
      el.style.setProperty('--sheen-opacity', String(target.opacity))

      const settled =
        Math.abs(target.rx - cur.rx) < 0.03 &&
        Math.abs(target.ry - cur.ry) < 0.03

      if (settled && target.opacity === 0) {
        cur.rx = 0
        cur.ry = 0
        el.style.setProperty('--rx', '0deg')
        el.style.setProperty('--ry', '0deg')
        frameRef.current = 0
        return
      }

      if (settled) {
        frameRef.current = 0
        return
      }

      frameRef.current = window.requestAnimationFrame(step)
    }

    frameRef.current = window.requestAnimationFrame(step)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!motionEnabledRef.current || disabled) return
    const el = getBodyElement()
    if (!el) return

    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const relX = (event.clientX - rect.left) / rect.width
    const relY = (event.clientY - rect.top) / rect.height

    targetTiltRef.current = {
      rx: (0.5 - relY) * 2 * maxTiltDeg,
      ry: (relX - 0.5) * 2 * maxTiltDeg,
      sx: relX * 100,
      sy: relY * 100,
      opacity: 1,
    }
    startLoop()
  }

  const handlePointerLeave = () => {
    targetTiltRef.current = {
      ...targetTiltRef.current,
      rx: 0,
      ry: 0,
      opacity: 0,
    }
    if (motionEnabledRef.current) {
      startLoop()
    }
  }

  const sheenClass =
    glowColor === 'emerald'
      ? 'spatial-card-sheen'
      : `spatial-card-sheen spatial-card-sheen--${glowColor}`

  const innerContent = (
    <>
      <span className={sheenClass} aria-hidden="true" />
      <div className="spatial-card-content">{children}</div>
    </>
  )

  const sharedBodyClass = `spatial-card-body ${
    as === 'button' ? 'spatial-card-body--button' : ''
  } ${bodyClassName}`.trim()

  const outerClass = `spatial-card-outer ${
    stretch ? 'spatial-card-outer--stretch' : ''
  } ${className}`.trim()

  return (
    <div className={outerClass}>
      {as === 'button' ? (
        <button
          ref={buttonRef}
          id={id}
          type={type}
          disabled={disabled}
          className={sharedBodyClass}
          aria-labelledby={ariaLabelledBy}
          aria-label={ariaLabel}
          data-home-mode={dataHomeMode}
          onClick={onClick}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        >
          {innerContent}
        </button>
      ) : as === 'section' ? (
        <section
          ref={sectionRef}
          id={id}
          className={sharedBodyClass}
          aria-labelledby={ariaLabelledBy}
          aria-label={ariaLabel}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        >
          {innerContent}
        </section>
      ) : as === 'article' ? (
        <article
          ref={articleRef}
          id={id}
          className={sharedBodyClass}
          aria-labelledby={ariaLabelledBy}
          aria-label={ariaLabel}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        >
          {innerContent}
        </article>
      ) : (
        <div
          ref={divRef}
          id={id}
          className={sharedBodyClass}
          aria-labelledby={ariaLabelledBy}
          aria-label={ariaLabel}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        >
          {innerContent}
        </div>
      )}
    </div>
  )
}
