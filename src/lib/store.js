/**
 * Trạng thái ứng dụng & lưu trữ localStorage (không có backend).
 *
 * Lưu: cài đặt, tiến độ từ vựng (SRS kiểu Leitner), kết quả ngữ pháp và nhật ký ngày học (streak).
 * State là bất biến: mỗi thay đổi tạo object mới để React (useSyncExternalStore) vẽ lại đúng lúc.
 * Các hàm chọn dữ liệu (selector) nhận `st` để dùng được trong lúc render.
 */
import { useEffect, useState, useSyncExternalStore } from 'react'

export const STORAGE_KEY = 'vg:v1'
const DAY_MS = 86400000
/** Số ngày chờ đến lần ôn tiếp theo theo "hộp" Leitner 0..6. */
export const INTERVALS = [0, 1, 3, 7, 14, 30, 60]
const MAX_BOX = INTERVALS.length - 1
export const RATINGS = ['again', 'hard', 'known']
const ACTIVITY_KEEP_DAYS = 120
const SAFE_ID = /^[\w-]{1,120}$/
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/

export const DEFAULT_SETTINGS = Object.freeze({ theme: 'system', accent: 'en-US', rate: 0.9, autoSpeak: false })

// ---------------------------------------------------------------------------
// Ngày giờ (theo giờ địa phương của máy)
// ---------------------------------------------------------------------------

export function dayKey(ts = Date.now()) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function startOfDay(ts = Date.now()) {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function addDays(ts, n) {
  const d = new Date(startOfDay(ts))
  d.setDate(d.getDate() + n)
  return d.getTime()
}

export function daysBetween(from, to) {
  return Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS)
}

// ---------------------------------------------------------------------------
// Làm sạch dữ liệu (cho cả localStorage lẫn file nhập vào)
// ---------------------------------------------------------------------------

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const finite = (v, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const clampInt = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(finite(v, lo))))

function emptyState(settings = DEFAULT_SETTINGS) {
  return { version: 1, settings: { ...settings }, vocab: {}, grammar: {}, activity: {} }
}

function sanitize(input) {
  if (!isObj(input)) return null
  const out = emptyState()

  const s = isObj(input.settings) ? input.settings : {}
  if (['system', 'light', 'dark'].includes(s.theme)) out.settings.theme = s.theme
  if (['en-US', 'en-GB'].includes(s.accent)) out.settings.accent = s.accent
  if (typeof s.rate === 'number' && Number.isFinite(s.rate)) out.settings.rate = Math.min(1.5, Math.max(0.5, s.rate))
  if (typeof s.autoSpeak === 'boolean') out.settings.autoSpeak = s.autoSpeak

  for (const [id, v] of Object.entries(isObj(input.vocab) ? input.vocab : {})) {
    if (!SAFE_ID.test(id) || !isObj(v) || !RATINGS.includes(v.status)) continue
    out.vocab[id] = {
      status: v.status,
      box: clampInt(v.box, 0, MAX_BOX),
      due: finite(v.due),
      reviews: clampInt(v.reviews, 0, 1e6),
      last: finite(v.last),
    }
  }

  for (const [id, v] of Object.entries(isObj(input.grammar) ? input.grammar : {})) {
    if (!SAFE_ID.test(id) || !isObj(v)) continue
    out.grammar[id] = {
      attempts: clampInt(v.attempts, 0, 1e6),
      correct: v.correct === true,
      everCorrect: v.everCorrect === true,
      last: finite(v.last),
    }
  }

  for (const [day, n] of Object.entries(isObj(input.activity) ? input.activity : {})) {
    if (DAY_KEY.test(day) && finite(n) > 0) out.activity[day] = Math.floor(n)
  }
  return out
}

// ---------------------------------------------------------------------------
// Đọc / ghi / đăng ký theo dõi
// ---------------------------------------------------------------------------

const listeners = new Set()
let storageOk = true

function load() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY)
    return (raw && sanitize(JSON.parse(raw))) || emptyState()
  } catch {
    return emptyState()
  }
}

let state = load()

function commit(next) {
  state = next
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state))
    storageOk = true
  } catch {
    storageOk = false // chế độ riêng tư / hết dung lượng: vẫn chạy được, chỉ không lưu
  }
  listeners.forEach((fn) => fn())
}

if (typeof window !== 'undefined') {
  // Đồng bộ khi mở app ở nhiều tab
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return
    state = load()
    listeners.forEach((fn) => fn())
  })
}

export const getState = () => state
export const isStorageOk = () => storageOk

export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Hook React: trả về state hiện tại và vẽ lại component khi state đổi. */
export function useStore() {
  return useSyncExternalStore(subscribe, getState, getState)
}

/** Thời điểm "bây giờ" dùng khi render (giữ render thuần): cập nhật mỗi 30 giây và mỗi khi tiến độ đổi. */
export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const id = setInterval(tick, intervalMs)
    const off = subscribe(tick)
    return () => {
      clearInterval(id)
      off()
    }
  }, [intervalMs])
  return now
}

export function updateSettings(patch) {
  const { settings } = sanitize({ ...state, settings: { ...state.settings, ...patch } })
  commit({ ...state, settings })
}

function withActivity(activity, now) {
  const key = dayKey(now)
  const oldest = dayKey(addDays(now, -ACTIVITY_KEEP_DAYS))
  const next = { [key]: (activity[key] || 0) + 1 }
  for (const [day, n] of Object.entries(activity)) if (day !== key && day >= oldest) next[day] = n
  return next
}

// ---------------------------------------------------------------------------
// Từ vựng (SRS)
// ---------------------------------------------------------------------------

function computeNext(prev, rating, now) {
  let box
  if (rating === 'again') box = 0
  else if (rating === 'hard') box = 1
  else if (!prev) box = 2 // thuộc ngay từ lần đầu gặp
  else if (prev.status === 'known' && prev.due > now) box = prev.box // ôn sớm: không tăng hộp
  else box = Math.min(prev.box + 1, MAX_BOX)
  if (rating === 'known') box = Math.max(box, 1)
  return { box, due: rating === 'again' ? now : addDays(now, INTERVALS[box]) }
}

/** Đánh giá một từ: "again" (Chưa nhớ) | "hard" (Hơi nhớ) | "known" (Đã thuộc). */
export function rateWord(id, rating, now = Date.now()) {
  if (!RATINGS.includes(rating)) return
  const prev = state.vocab[id]
  const { box, due } = computeNext(prev, rating, now)
  commit({
    ...state,
    vocab: { ...state.vocab, [id]: { status: rating, box, due, reviews: (prev?.reviews || 0) + 1, last: now } },
    activity: withActivity(state.activity, now),
  })
}

/**
 * Kết quả luyện tập (trắc nghiệm, trắc nghiệm đảo, đoán từ): sai → đánh dấu "Chưa nhớ" để từ vào danh sách ôn;
 * đúng → không đổi lịch SRS (chỉ thẻ ghi nhớ mới quyết định "Đã thuộc"), chỉ tính là đã học hôm nay.
 */
export function recordPractice(id, correct, now = Date.now()) {
  if (!correct) {
    rateWord(id, 'again', now)
    return
  }
  commit({ ...state, activity: withActivity(state.activity, now) })
}

/** Số ngày đến lần ôn kế tiếp nếu chọn mức đánh giá này (0 = ôn lại ngay). */
export function previewDays(st, id, rating, now = Date.now()) {
  if (rating === 'again') return 0
  return daysBetween(now, computeNext(st.vocab[id], rating, now).due)
}

export const statusOf = (st, id) => st.vocab[id]?.status || 'new'

export function isDue(st, id, now = Date.now()) {
  const p = st.vocab[id]
  return !!p && p.due <= now
}

export const dueWords = (st, words, now = Date.now()) => words.filter((w) => isDue(st, w.id, now))
export const wordsByStatus = (st, words, status) => words.filter((w) => statusOf(st, w.id) === status)

export function countByStatus(st, words) {
  const counts = { new: 0, again: 0, hard: 0, known: 0 }
  for (const w of words) counts[statusOf(st, w.id)]++
  return counts
}

/** Ngày ôn sớm nhất trong số các từ chưa đến hạn: { ts, count } hoặc null. */
export function nextDue(st, words, now = Date.now()) {
  let first = null
  for (const w of words) {
    const p = st.vocab[w.id]
    if (!p || p.due <= now) continue
    const day = startOfDay(p.due)
    if (!first || day < startOfDay(first.ts)) first = { ts: p.due, count: 1 }
    else if (day === startOfDay(first.ts)) first.count++
  }
  return first
}

// ---------------------------------------------------------------------------
// Ngữ pháp
// ---------------------------------------------------------------------------

export function recordAnswer(id, correct, now = Date.now()) {
  const prev = state.grammar[id]
  commit({
    ...state,
    grammar: {
      ...state.grammar,
      [id]: {
        attempts: (prev?.attempts || 0) + 1,
        correct: !!correct,
        everCorrect: !!(prev?.everCorrect || correct),
        last: now,
      },
    },
    activity: withActivity(state.activity, now),
  })
}

/** Câu có lần trả lời gần nhất là sai. */
export const wrongQuestions = (st, questions) => questions.filter((q) => st.grammar[q.id] && !st.grammar[q.id].correct)

/** Số câu đã từng trả lời đúng — dùng làm "tiến độ hoàn thành". */
export const doneCount = (st, questions) => questions.filter((q) => st.grammar[q.id]?.everCorrect).length

// ---------------------------------------------------------------------------
// Chuỗi ngày học (streak)
// ---------------------------------------------------------------------------

export const studiedOn = (st, ts) => !!st.activity[dayKey(ts)]

/** Số ngày học liên tiếp; nếu hôm nay chưa học thì chuỗi vẫn giữ, tính đến hôm qua. */
export function getStreak(st, now = Date.now()) {
  const d = new Date(now)
  if (!studiedOn(st, d.getTime())) d.setDate(d.getDate() - 1)
  let streak = 0
  while (studiedOn(st, d.getTime())) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}

// ---------------------------------------------------------------------------
// Sao lưu / khôi phục
// ---------------------------------------------------------------------------

export function exportData() {
  return { app: 'hoc-tieng-anh', kind: 'progress', version: 1, exportedAt: new Date().toISOString(), data: state }
}

/** Kiểm tra dữ liệu từ file JSON; trả về state đã làm sạch hoặc null nếu không hợp lệ. */
export function parseImport(json) {
  const payload = isObj(json) && isObj(json.data) ? json.data : json
  if (!isObj(payload) || !(isObj(payload.vocab) || isObj(payload.grammar) || isObj(payload.settings))) return null
  return sanitize(payload)
}

export function replaceState(next) {
  commit(next)
}

export function resetProgress() {
  commit(emptyState(state.settings))
}
