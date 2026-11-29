import { useEffect, useId, useState } from 'react'

interface TermTooltipProps {
  term: string
  explanation?: string
}

export function TermTooltip({ term, explanation }: TermTooltipProps) {
  const [open, setOpen] = useState(false)
  const popoverId = useId()

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!explanation) return null

  return (
    <span className="term-tooltip-wrap">
      <button
        type="button"
        className="term-tooltip-btn"
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={`Giải thích thuật ngữ ${term}`}
        title={`Giải thích ${term}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        ?
      </button>
      {open && (
        <span id={popoverId} className="term-tooltip-popover" role="note">
          <strong>{term}:</strong> {explanation}
        </span>
      )}
    </span>
  )
}
