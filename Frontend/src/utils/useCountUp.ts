import { useEffect, useRef, useState } from 'react'

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

interface UseCountUpOptions {
  durationMs?: number
  decimals?: number
  startFromZero?: boolean
}

export function useCountUp(
  target: number,
  options?: UseCountUpOptions
): number {
  const durationMs = options?.durationMs ?? 1000
  const decimals = options?.decimals ?? 0
  const startFromZero = options?.startFromZero ?? true

  const [displayValue, setDisplayValue] = useState<number>(() =>
    prefersReducedMotion() || !startFromZero ? target : 0
  )
  const currentRef = useRef<number>(displayValue)

  useEffect(() => {
    if (prefersReducedMotion() || durationMs <= 0) {
      const frameId = window.requestAnimationFrame(() => {
        currentRef.current = target
        setDisplayValue(target)
      })
      return () => window.cancelAnimationFrame(frameId)
    }

    const from = currentRef.current
    if (from === target) return

    const factor = Math.pow(10, decimals)
    let startTime: number | null = null
    let frameId = 0

    const tick = (now: number) => {
      if (startTime === null) {
        startTime = now
      }
      const elapsed = now - startTime
      const progress = Math.min(1, elapsed / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)

      if (progress >= 1) {
        currentRef.current = target
        setDisplayValue(target)
        return
      }

      const nextVal =
        Math.round((from + (target - from) * eased) * factor) / factor
      currentRef.current = nextVal
      setDisplayValue(nextVal)
      frameId = window.requestAnimationFrame(tick)
    }

    frameId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frameId)
  }, [target, durationMs, decimals])

  return displayValue
}
