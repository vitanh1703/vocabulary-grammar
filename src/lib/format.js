/** Định dạng văn bản & nhãn hiển thị. Hàm trả HTML luôn escape trước nên an toàn với nội dung Markdown. */
import { daysBetween } from './store.js' // có đuôi .js để chạy được cả trong test Node

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export const esc = (value = '') => String(value).replace(/[&<>"']/g, (c) => ESC_MAP[c])

/** Markdown nội dòng tối giản: **đậm**, *nghiêng*, `code`. */
export function inlineHtml(text = '') {
  return esc(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\s](?:[^*]*[^*\s])?)\*(?!\*)/g, '$1<em>$2</em>')
}

/** Nhiều dòng → đoạn văn + danh sách gạch đầu dòng. */
export function richHtml(text = '') {
  let html = ''
  let para = []
  let list = []
  const flushPara = () => {
    if (para.length) html += `<p>${para.map(inlineHtml).join('<br>')}</p>`
    para = []
  }
  const flushList = () => {
    if (list.length) html += `<ul>${list.map((li) => `<li>${inlineHtml(li)}</li>`).join('')}</ul>`
    list = []
  }
  for (const raw of String(text).split('\n')) {
    const line = raw.trim()
    const bullet = /^[-*+•]\s+(.*)$/.exec(line)
    if (!line) {
      flushPara()
      flushList()
    } else if (bullet) {
      flushPara()
      list.push(bullet[1])
    } else {
      flushList()
      para.push(line)
    }
  }
  flushPara()
  flushList()
  return html
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Tô sáng từ đang học trong câu ví dụ (bắt cả dạng biến đổi: explore → exploring). */
export function highlightHtml(html, word) {
  const base = String(word || '').trim()
  if (!base) return html
  const stem = base.length > 4 && /e$/i.test(base) ? base.slice(0, -1) : base
  const re = new RegExp(`\\b(${escapeRe(esc(stem))}[a-z]*)`, 'gi')
  return html
    .split(/(<[^>]+>)/)
    .map((part) => (part.startsWith('<') ? part : part.replace(re, '<mark>$1</mark>')))
    .join('')
}

// ---------------------------------------------------------------------------
// Câu hỏi có chỗ trống "___"
// ---------------------------------------------------------------------------

const BLANK = /_{2,}/g
export const blankCount = (prompt) => (prompt.match(BLANK) || []).length

/** Câu hỏi → HTML; nếu có đúng 1 chỗ trống và đã có đáp án thì điền đáp án vào. */
export function promptHtml(prompt, answer) {
  const single = blankCount(prompt) === 1
  return prompt
    .split('\n')
    .map((line) =>
      inlineHtml(line).replace(BLANK, () =>
        answer && single
          ? `<span class="blank is-filled">${inlineHtml(answer)}</span>`
          : '<span class="blank" role="img" aria-label="chỗ trống"></span>',
      ),
    )
    .join('<br>')
}

/** Câu hoàn chỉnh để đọc thành tiếng (chỉ khi có đúng 1 chỗ trống, 1 dòng). */
export function fullSentence(prompt, answer) {
  if (blankCount(prompt) !== 1 || prompt.includes('\n')) return ''
  return prompt.replace(BLANK, answer)
}

// ---------------------------------------------------------------------------
// Nhãn
// ---------------------------------------------------------------------------

export const STATUS = {
  new: { label: 'Mới', cls: 'tag-new' },
  again: { label: 'Chưa nhớ', cls: 'tag-again' },
  hard: { label: 'Hơi nhớ', cls: 'tag-hard' },
  known: { label: 'Đã thuộc', cls: 'tag-known' },
}

const TYPES = {
  noun: ['n', 'danh từ'],
  verb: ['v', 'động từ'],
  adjective: ['adj', 'tính từ'],
  adverb: ['adv', 'trạng từ'],
  pronoun: ['pron', 'đại từ'],
  preposition: ['prep', 'giới từ'],
  conjunction: ['conj', 'liên từ'],
  determiner: ['det', 'từ hạn định'],
  interjection: ['interj', 'thán từ'],
  phrase: ['phr', 'cụm từ'],
  'phrasal verb': ['phr v', 'cụm động từ'],
  idiom: ['idiom', 'thành ngữ'],
}
// Nhận cả viết tắt (n, adj) lẫn tên tiếng Việt (Danh từ, Cụm từ) — tiện khi dán dữ liệu từ nơi khác
const TYPE_ALIAS = Object.fromEntries(
  Object.entries(TYPES).flatMap(([k, [abbr, vi]]) => [
    [abbr, k],
    [vi, k],
  ]),
)

/** "noun, verb" / "Danh từ" → "danh từ (n) · động từ (v)"; giá trị lạ giữ nguyên. */
export function typeLabel(raw = '') {
  return String(raw)
    .split(/\s*[,/;]\s*/)
    .filter(Boolean)
    .map((part) => {
      const key = part.normalize('NFC').toLowerCase().replace(/[().]/g, '').trim()
      const hit = TYPES[key] || TYPES[TYPE_ALIAS[key]]
      return hit ? `${hit[1]} (${hit[0]})` : part
    })
    .join(' · ')
}

export function ipaFor(word, accent) {
  const value = accent === 'en-GB' && word.ipaUk ? word.ipaUk : word.ipa
  if (!value) return ''
  return /^[/[]/.test(value) ? value : `/${value}/`
}

export const topicAvatar = (topic) => topic.icon || topic.title.charAt(0).toUpperCase()

export const pct = (part, total) => (total ? Math.round((part / total) * 100) : 0)

export function shuffle(items) {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** "hôm nay", "ngày mai", "sau 3 ngày (05/12)". */
export function formatDay(ts, now = Date.now()) {
  const n = daysBetween(now, ts)
  if (n <= 0) return 'hôm nay'
  if (n === 1) return 'ngày mai'
  const d = new Date(ts)
  return `sau ${n} ngày (${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')})`
}
