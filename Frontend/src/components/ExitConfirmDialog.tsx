import { useEffect, useRef } from 'react'

interface ExitConfirmDialogProps {
  open: boolean
  title?: string
  description?: string
  cancelLabel?: string
  confirmLabel?: string
  onCancel: () => void
  onConfirm: () => void
}

export function ExitConfirmDialog({
  open,
  title = 'Bạn muốn thoát và xóa các thông tin vừa nhập?',
  description = 'Các chỉ số bạn vừa điền chưa được lưu lại. Nếu thoát ngay lúc này, những thông tin đang nhập trên màn hình sẽ bị xóa.',
  cancelLabel = 'Tiếp tục nhập liệu',
  confirmLabel = 'Xác nhận thoát và xóa dữ liệu',
  onCancel,
  onConfirm,
}: ExitConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cancelBtnRef = useRef<HTMLButtonElement>(null)
  const confirmBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      if (!dialog.open) {
        dialog.showModal()
      }
      cancelBtnRef.current?.focus()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return

    const first = cancelBtnRef.current
    const last = confirmBtnRef.current
    if (!first || !last) return

    if (event.shiftKey) {
      if (document.activeElement === first || document.activeElement === dialogRef.current) {
        event.preventDefault()
        last.focus()
      }
    } else if (document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="wizard-exit-dialog"
      aria-labelledby="exit-dialog-title"
      aria-describedby="exit-dialog-desc"
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      onKeyDown={handleKeyDown}
    >
      <h2 id="exit-dialog-title" className="wizard-exit-dialog-title">
        {title}
      </h2>
      <p id="exit-dialog-desc" className="wizard-exit-dialog-desc">
        {description}
      </p>
      <div className="wizard-exit-dialog-actions">
        <button
          ref={cancelBtnRef}
          type="button"
          className="btn btn-primary"
          onClick={onCancel}
        >
          {cancelLabel}
        </button>
        <button
          ref={confirmBtnRef}
          type="button"
          className="btn btn-secondary"
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
