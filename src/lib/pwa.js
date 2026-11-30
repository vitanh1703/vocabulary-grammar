/**
 * PWA: đăng ký Service Worker (học offline), báo khi có bản cập nhật,
 * và nút "Cài đặt ứng dụng" (Android/Chrome) hoặc hướng dẫn trên iOS.
 */
import { useSyncExternalStore } from 'react'

let deferredPrompt = null
let reloadOnControllerChange = false
let version = 0 // tăng mỗi khi trạng thái cài đặt/offline đổi → React vẽ lại
const listeners = new Set()

function notify() {
  version++
  listeners.forEach((fn) => fn())
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // tự hiện nút cài đặt trong mục Cài đặt thay vì banner mặc định
    deferredPrompt = e
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })
}

/** Chỉ gọi ở bản build (production) — khi dev, Service Worker sẽ cache nhầm file đang sửa. */
export function registerServiceWorker({ onUpdateReady } = {}) {
  if (!('serviceWorker' in navigator)) return
  if (isStandalone()) navigator.storage?.persist?.().catch(() => {})

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadOnControllerChange) window.location.reload()
    notify()
  })

  const register = async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js')
      const offerUpdate = (worker) => {
        if (!worker || !navigator.serviceWorker.controller) return // lần cài đầu tiên: không cần hỏi
        onUpdateReady?.(() => {
          reloadOnControllerChange = true
          worker.postMessage({ type: 'SKIP_WAITING' })
        })
      }
      offerUpdate(reg.waiting)
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') offerUpdate(worker)
          if (worker.state === 'activated') notify()
        })
      })
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {})
      })
    } catch (err) {
      console.warn('[PWA] Không đăng ký được Service Worker:', err)
    }
  }

  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Hook: vẽ lại khi có thể cài app / đã cài / Service Worker sẵn sàng. */
export function usePwaState() {
  useSyncExternalStore(subscribe, () => version, () => version)
  return {
    canInstall: !!deferredPrompt,
    standalone: isStandalone(),
    ios: isIOS(),
    offline: offlineStatus(),
  }
}

export async function promptInstall() {
  if (!deferredPrompt) return false
  const prompt = deferredPrompt
  deferredPrompt = null
  prompt.prompt()
  const choice = await prompt.userChoice.catch(() => null)
  notify()
  return choice?.outcome === 'accepted'
}

export function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
}

export function isIOS() {
  const ua = navigator.userAgent || ''
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/** 'ready' | 'pending' | 'dev' | 'unsupported' */
function offlineStatus() {
  if (!('serviceWorker' in navigator)) return 'unsupported'
  if (import.meta.env.DEV) return 'dev'
  return navigator.serviceWorker.controller ? 'ready' : 'pending'
}
