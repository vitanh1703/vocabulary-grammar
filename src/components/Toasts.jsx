import { dismissToast, useToasts } from '../lib/toast'

export default function Toasts() {
  const toasts = useToasts()
  return (
    <div className="toast-layer" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast is-${t.type}`}
          role={t.type === 'error' ? 'alert' : 'status'}
          onClick={() => dismissToast(t.id)}
        >
          <span>{t.message}</span>
          {t.action && (
            <button className="toast-action" onClick={() => t.action.onClick()}>
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
