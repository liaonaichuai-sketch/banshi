import Modal from './Modal'

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  onConfirm: () => void
  onCancel: () => void
  confirmText?: string
  cancelText?: string
  danger?: boolean
}

/**
 * 统一确认弹窗。
 * 书籍/章节页面之前各自手写了 3 个几乎一样的弹窗，现在全部复用这一个。
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  onConfirm,
  onCancel,
  confirmText = '确认',
  cancelText = '取消',
  danger = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel}>
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      <p className="mb-6" style={{ color: 'var(--color-text-secondary)' }}>
        {message}
      </p>
      <div className="flex gap-3 justify-end">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>
          {cancelText}
        </button>
        <button
          type="button"
          className={`btn btn-sm ${danger ? 'btn-danger' : 'btn-primary'}`}
          onClick={onConfirm}
        >
          {confirmText}
        </button>
      </div>
    </Modal>
  )
}
