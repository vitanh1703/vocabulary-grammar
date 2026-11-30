import { useEffect, useSyncExternalStore } from 'react'

const darkQuery = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-color-scheme: dark)') : null

/** Màu nền theo mùa, giống dự án Cờ Caro / Cờ Tỉ Phú. */
export function getDefaultSeason(d = new Date()) {
  const m = d.getMonth() + 1
  const md = m * 100 + d.getDate()
  if (md >= 121 && md <= 220) return 'tet'
  if (md >= 421 && md <= 505) return 'reunification'
  if (md >= 911 && md <= 1005) return 'mid_autumn'
  if (md >= 1020 && md <= 1031) return 'halloween'
  if (md >= 1211 && md <= 1231) return 'christmas'
  if (m <= 3) return 'spring'
  if (m <= 7) return 'summer'
  if (m <= 10) return 'autumn'
  return 'winter'
}

function subscribeSystem(fn) {
  darkQuery?.addEventListener?.('change', fn)
  return () => darkQuery?.removeEventListener?.('change', fn)
}

const systemDark = () => !!darkQuery?.matches

/**
 * Áp dụng theme lên <html data-theme data-seasonal-theme> và màu thanh trạng thái.
 * @param {'light'|'dark'|'system'} preference
 * @returns {'light'|'dark'} theme đang dùng
 */
export function useAppliedTheme(preference) {
  const isSystemDark = useSyncExternalStore(subscribeSystem, systemDark, () => false)
  const mode = preference === 'system' ? (isSystemDark ? 'dark' : 'light') : preference

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = mode
    root.dataset.seasonalTheme = getDefaultSeason()
    const top = getComputedStyle(root).getPropertyValue('--sky-top').trim()
    if (top) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', top)
  }, [mode])

  return mode
}
