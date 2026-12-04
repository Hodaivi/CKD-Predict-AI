import type { ReactNode } from 'react'

export type FigmaIconName =
  | 'heart'
  | 'grid'
  | 'check'
  | 'chart'
  | 'book'
  | 'shield'
  | 'arrow'
  | 'lab'
  | 'clock'
  | 'leaf'
  | 'drop'
  | 'print'
  | 'plus'
  | 'menu'
  | 'close'

interface FigmaIconProps {
  name: FigmaIconName
  className?: string
  size?: number
}

const ICON_PATHS: Record<FigmaIconName, ReactNode> = {
  heart: (
    <>
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
      <path d="m3 12 5 0 2-4 4 8 2-4h5" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="2" />
      <rect x="14" y="3" width="7" height="7" rx="2" />
      <rect x="3" y="14" width="7" height="7" rx="2" />
      <rect x="14" y="14" width="7" height="7" rx="2" />
    </>
  ),
  check: (
    <>
      <rect x="5" y="4" width="15" height="18" rx="3" />
      <path d="M9 4V2h6v2M9 12l2 2 5-5M9 18h6" />
    </>
  ),
  chart: (
    <>
      <path d="M4 3v17h17M7 14l4-5 4 3 5-7" />
      <path d="M16 5h4v4" />
    </>
  ),
  book: (
    <path d="M12 5c-3-3-8-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-2-1-6-2-9 1ZM12 5v15" />
  ),
  shield: (
    <>
      <path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6Z" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),
  arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
  lab: (
    <>
      <path d="M9 3h6M10 3v7L4 19c-.5 1 0 2 2 2h12c2 0 2.5-1 2-2l-6-9V3M7 15h10" />
      <path d="M10 18h.01M14 17h.01" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  leaf: <path d="M20 3C8 2 2 7 5 15c8 5 16-1 15-12ZM3 21 15 9" />,
  drop: (
    <path d="M12 2S4 11 4 15a8 8 0 0 0 16 0c0-4-8-13-8-13ZM8 15c0 2 1 3 3 4" />
  ),
  print: (
    <>
      <path d="M7 8V3h10v5M7 17H4V9h16v8h-3" />
      <path d="M7 14h10v7H7Z" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
}

/**
 * Bộ icon y tế xuất từ Figma Make.
 */
export function FigmaIcon({ name, className = '', size = 24 }: FigmaIconProps) {
  return (
    <svg
      width={size}
      height={size}
      className={className}
      style={{ flexShrink: 0 }}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICON_PATHS[name]}
    </svg>
  )
}
