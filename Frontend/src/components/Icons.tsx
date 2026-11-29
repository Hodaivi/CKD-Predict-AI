import type { SVGProps } from 'react'

interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number
}

function createIconProps(size: number, className?: string) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    className,
  }
}

export function HeartPulseIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      <path d="M3.22 12H9.5l1.5-3 2 6 1.5-3h6.28" />
    </svg>
  )
}

export function ShieldCheckIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

export function ClipboardListIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M12 11h4" />
      <path d="M12 16h4" />
      <path d="M8 11h.01" />
      <path d="M8 16h.01" />
    </svg>
  )
}

export function DocumentSearchIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <circle cx="11.5" cy="14.5" r="2.5" />
      <path d="M13.3 16.3 15 18" />
    </svg>
  )
}

export function ArrowRightIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  )
}

export function CheckCircleIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

export function InfoCircleIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  )
}

export function ClockIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

export function LockClosedIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

export function AlertTriangleIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  )
}

export function MenuIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <line x1="4" x2="20" y1="6" y2="6" />
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="20" y1="18" y2="18" />
    </svg>
  )
}

export function CloseIcon({ size = 24, className, ...rest }: IconProps) {
  return (
    <svg {...createIconProps(size, className)} {...rest}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  )
}
