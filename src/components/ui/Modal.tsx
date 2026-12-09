import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface ModalProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  /** 居中弹窗的最大宽度 */
  maxWidth?: number
  /** center：桌面/平板居中弹窗；bottom：移动端底部抽屉 */
  position?: 'center' | 'bottom'
}

/**
 * 全站统一弹窗底座。
 * 之前各页面各自手写 fixed 遮罩 + Esc 未处理 + 背景可滚动，
 * 这里统一处理遮罩、Esc 关闭、滚动锁定和层级。
 */
export default function Modal({
  open,
  onClose,
  children,
  maxWidth = 384,
  position = 'center',
}: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      className={`modal-layer ${
        position === 'bottom' ? 'modal-layer-bottom' : 'modal-layer-center'
      }`}
    >
      <div className="modal-backdrop" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className="modal-panel"
        style={{
          maxWidth: position === 'bottom' ? '100%' : maxWidth,
          borderRadius: position === 'bottom' ? '16px 16px 0 0' : 12,
        }}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
