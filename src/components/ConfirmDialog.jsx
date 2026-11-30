import { useEffect, useEffectEvent, useRef } from 'react'

export default function ConfirmDialog({ title, message, okText = 'Đồng ý', cancelText = 'Huỷ', danger = false, onConfirm, onCancel }) {
  const okRef = useRef(null)
  const onEscape = useEffectEvent(() => onCancel())

  useEffect(() => {
    const previous = document.activeElement
    okRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onEscape()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [])

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        className={`panel ${danger ? 'is-danger' : ''}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby="dialog-message"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-head" id="dialog-title">
          {title}
          <button className="panel-close" onClick={onCancel} aria-label="Đóng">
            ×
          </button>
        </div>
        <div className="panel-body" id="dialog-message">
          {message}
        </div>
        <div className="panel-actions">
          <button className="btn is-ghost" onClick={onCancel}>
            {cancelText}
          </button>
          <button ref={okRef} className={`btn ${danger ? 'is-danger' : 'is-primary'}`} onClick={onConfirm}>
            {okText}
          </button>
        </div>
      </div>
    </div>
  )
}
