/** Thông báo nổi (toast) dùng chung toàn app: gọi `toast('...')` ở bất kỳ đâu, <Toasts /> sẽ hiển thị. */
import { useSyncExternalStore } from 'react'

let toasts = []
let nextId = 1
const listeners = new Set()
const emit = () => listeners.forEach((fn) => fn())

/**
 * @param {string} message
 * @param {{type?: 'info'|'ok'|'error', duration?: number, action?: {label: string, onClick: Function}}} [options]
 *   duration = 0: giữ đến khi người dùng bấm.
 */
export function toast(message, { type = 'info', duration = 2600, action } = {}) {
  const id = nextId++
  toasts = [...toasts.slice(-2), { id, message, type, action }]
  emit()
  if (duration) setTimeout(() => dismissToast(id), duration)
  return id
}

export function dismissToast(id) {
  if (!toasts.some((t) => t.id === id)) return
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useToasts() {
  return useSyncExternalStore(subscribe, () => toasts, () => toasts)
}
