/**
 * Phát âm bằng Web Speech API (window.speechSynthesis).
 * Hỗ trợ giọng Anh-Mỹ (en-US) và Anh-Anh (en-GB); tự chọn giọng tự nhiên nhất có trên máy.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { getState } from './store'
import { toast } from './toast'

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
let voices = []
let current = null // giữ tham chiếu để Chrome không thu hồi utterance trước khi đọc xong
const voiceListeners = new Set()

function refreshVoices() {
  voices = synth ? synth.getVoices() : []
  voiceListeners.forEach((fn) => fn())
}

if (synth) {
  refreshVoices()
  if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', refreshVoices)
  else synth.onvoiceschanged = refreshVoices
}

export const isSupported = () => !!synth && typeof window.SpeechSynthesisUtterance === 'function'

function onVoicesChanged(fn) {
  voiceListeners.add(fn)
  return () => voiceListeners.delete(fn)
}

/** Danh sách giọng tải không đồng bộ — hook này vẽ lại component khi danh sách có/đổi. */
export function useVoices() {
  return useSyncExternalStore(onVoicesChanged, () => voices, () => voices)
}

// Giọng tự nhiên thường gặp trên Chrome/Edge/Safari/Android, ưu tiên theo thứ tự
const PREFERRED = [/natural/i, /google/i, /siri/i, /premium|enhanced/i, /samantha/i, /daniel/i, /aria|jenny|guy/i, /libby|sonia|ryan/i]
const normLang = (lang) => String(lang || '').replace('_', '-').toLowerCase()

export function pickVoice(lang) {
  if (!voices.length) return null
  const target = normLang(lang)
  let pool = voices.filter((v) => normLang(v.lang) === target)
  if (!pool.length) pool = voices.filter((v) => normLang(v.lang).startsWith('en'))
  if (!pool.length) return null

  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  const score = (v) => {
    let s = 0
    const rank = PREFERRED.findIndex((re) => re.test(v.name))
    if (rank >= 0) s += 20 - rank
    if (v.localService) s += offline ? 50 : 1 // khi offline chỉ giọng cài sẵn trên máy mới đọc được
    else if (offline) s -= 100
    if (v.default) s += 1
    return s
  }
  return pool.slice().sort((a, b) => score(b) - score(a))[0]
}

export function voiceLabel(lang) {
  const v = pickVoice(lang)
  return v ? `${v.name} (${v.lang})` : ''
}

/** Bỏ ký hiệu markdown trước khi đọc. */
const plain = (text) => String(text).replace(/\*\*|[*`]/g, '').trim()

/**
 * Đọc văn bản theo cài đặt (giọng, tốc độ). Trả về false nếu trình duyệt không hỗ trợ.
 * @param {string} text
 * @param {{onstart?: Function, onend?: Function}} [handlers]
 */
export function speak(text, { onstart, onend } = {}) {
  if (!isSupported() || !text) return false
  const { accent, rate } = getState().settings
  try {
    synth.cancel()
    if (synth.paused) synth.resume()
    const u = new SpeechSynthesisUtterance(plain(text))
    u.lang = accent
    u.rate = rate
    const voice = pickVoice(accent)
    if (voice) u.voice = voice
    u.onstart = () => onstart?.()
    u.onend = u.onerror = () => {
      if (current === u) current = null
      onend?.()
    }
    current = u
    synth.speak(u)
    return true
  } catch {
    return false
  }
}

export function stopSpeaking() {
  if (synth && (synth.speaking || synth.pending)) synth.cancel()
}

/**
 * Hook cho các nút loa: `say(text, key)` đọc và đánh dấu nút `key` đang phát (để hiện hiệu ứng).
 * Tự dừng đọc khi component bị gỡ.
 */
export function useSpeaker() {
  const [speakingKey, setSpeakingKey] = useState(null)

  const say = useCallback((text, key = 'default') => {
    if (!isSupported()) {
      toast('Thiết bị này không hỗ trợ phát âm.', { type: 'error' })
      return false
    }
    const ok = speak(text, {
      onstart: () => setSpeakingKey(key),
      onend: () => setSpeakingKey((k) => (k === key ? null : k)),
    })
    return ok
  }, [])

  useEffect(() => () => stopSpeaking(), [])

  return { say, speakingKey }
}
