/** Dựng câu hỏi cho các chế độ luyện từ vựng: trắc nghiệm, trắc nghiệm đảo, đoán từ. */
import { esc, shuffle } from './format.js' // có đuôi .js để chạy được cả trong test Node

const norm = (s) =>
  String(s || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

function uniqueById(list) {
  const seen = new Map()
  for (const w of list) if (!seen.has(w.id)) seen.set(w.id, w)
  return [...seen.values()]
}

/** Kho đáp án nhiễu: chính phạm vi đang học; nếu ít hơn 4 từ thì lấy thêm từ toàn bộ kho từ vựng. */
function distractorPool(words, allWords) {
  return words.length >= 4 ? words : uniqueById([...words, ...allWords])
}

/** Trắc nghiệm cần ít nhất 2 từ có nghĩa (và cách viết) khác nhau để có đáp án nhiễu. */
export function canChoose(words, allWords) {
  if (!words.length) return false
  const pool = distractorPool(words, allWords)
  return new Set(pool.map((w) => norm(w.meaning))).size >= 2 && new Set(pool.map((w) => norm(w.word))).size >= 2
}

/**
 * @param {object[]} words   từ cần hỏi
 * @param {object[]} allWords toàn bộ kho từ (lấy thêm đáp án nhiễu khi phạm vi nhỏ)
 * @param {'quiz'|'reverse'} mode  quiz: hỏi từ → chọn nghĩa; reverse: hỏi nghĩa → chọn từ
 * @returns {{word: object, options: {id: string, text: string, correct: boolean}[]}[]}
 */
export function buildChoiceQuestions(words, allWords, mode) {
  const pool = distractorPool(words, allWords)
  const answerOf = (w) => (mode === 'quiz' ? w.meaning : w.word)
  return shuffle(uniqueById(words)).map((w) => {
    const seen = new Set([norm(answerOf(w))])
    const distractors = []
    for (const c of shuffle(pool)) {
      const key = norm(answerOf(c))
      if (c.id === w.id || seen.has(key)) continue
      seen.add(key)
      distractors.push(c)
      if (distractors.length === 3) break
    }
    const options = shuffle([w, ...distractors]).map((x) => ({ id: x.id, text: answerOf(x), correct: x.id === w.id }))
    return { word: w, options }
  })
}

/** So sánh câu trả lời gõ tay: không phân biệt hoa thường, khoảng trắng thừa, dấu nháy cong, dấu chấm cuối. */
export function sameAnswer(input, word) {
  const clean = (s) => norm(s).replace(/[.!?]+$/, '')
  return clean(input) === clean(word)
}

/** Số chữ cái (không tính dấu cách, gạch nối, nháy) — dùng để giới hạn số lần gợi ý. */
export const letterCount = (word) => [...word].filter((ch) => /[\p{L}\p{N}]/u.test(ch)).length

/** Ô gợi ý: [{ch, kind: 'letter'|'space'|'mark', shown}] — hiện `revealed` chữ cái đầu. */
export function hintCells(word, revealed) {
  let n = 0
  return [...word].map((ch) => {
    if (ch === ' ') return { ch, kind: 'space', shown: true }
    if (!/[\p{L}\p{N}]/u.test(ch)) return { ch, kind: 'mark', shown: true }
    n++
    return { ch, kind: 'letter', shown: n <= revealed }
  })
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Câu ví dụ với từ cần đoán bị che thành "____" (trả về HTML đã escape), hoặc '' nếu câu không chứa từ đó. */
export function maskedExampleHtml(example, word) {
  const base = String(word || '').trim()
  if (!example || !base) return ''
  const stem = base.length > 4 && /e$/i.test(base) ? base.slice(0, -1) : base
  const re = new RegExp(`\\b${escapeRe(esc(stem))}[a-z]*`, 'gi')
  const html = esc(example)
  return re.test(html) ? html.replace(re, '<span class="blank" role="img" aria-label="từ cần đoán"></span>') : ''
}
