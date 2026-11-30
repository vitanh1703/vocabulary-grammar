/**
 * Điều hướng SPA tối giản bằng hash (#/vocab, #/grammar/cau-dieu-kien...).
 * Dùng hash để chạy được trên mọi host tĩnh (Cloudflare Pages, nginx, GitHub Pages) và khi offline,
 * nút Back của Android/trình duyệt hoạt động tự nhiên.
 */
import { useSyncExternalStore } from 'react'

const ROUTES = [
  { re: /^\/home$/, name: 'home', tab: 'home' },
  { re: /^\/vocab$/, name: 'vocab', tab: 'vocab' },
  { re: /^\/vocab\/([\w-]+)$/, name: 'vocab-deck', tab: 'vocab' },
  { re: /^\/vocab\/([\w-]+)\/(flashcard|quiz|reverse|guess|review)$/, name: 'vocab-mode', tab: 'vocab', session: true },
  { re: /^\/grammar$/, name: 'grammar', tab: 'grammar' },
  { re: /^\/grammar\/([\w-]+)$/, name: 'grammar-session', tab: 'grammar', session: true },
  { re: /^\/review$/, name: 'review', tab: 'review' },
  { re: /^\/review\/vocab(?:\/(again|hard|known))?$/, name: 'review-vocab', tab: 'review', session: true },
  { re: /^\/review\/grammar$/, name: 'review-grammar', tab: 'review', session: true },
  { re: /^\/settings$/, name: 'settings', tab: 'settings' },
]

function currentPath() {
  const raw = window.location.hash.replace(/^#/, '')
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

function subscribe(fn) {
  window.addEventListener('hashchange', fn)
  return () => window.removeEventListener('hashchange', fn)
}

/** @returns {{name: string, tab: string, session?: boolean, params: string[], path: string}} */
export function useRoute() {
  const path = useSyncExternalStore(subscribe, currentPath, () => '/home')
  for (const r of ROUTES) {
    const m = r.re.exec(path)
    if (m) return { name: r.name, tab: r.tab, session: !!r.session, params: m.slice(1), path }
  }
  return { name: 'not-found', tab: 'home', params: [], path }
}

export function navigate(path, { replace = false } = {}) {
  if (replace) window.location.replace(`#${path}`)
  else window.location.hash = path
}
