/**
 * Phân tích nội dung bài học viết bằng Markdown.
 *
 *   data/vocab/*.md   ## chủ đề → ### từ → các dòng "- khoá: giá trị"
 *   data/grammar/*.md ## chủ đề → ### câu hỏi → "- [ ]" / "- [x]" đáp án → giải thích
 *
 * Cú pháp chi tiết: README.md. Đây là các hàm thuần (không dùng DOM, không dùng Vite)
 * nên dùng được cả trên trình duyệt, trong vite.config.js lẫn khi chạy test bằng Node.
 */

const HEADING = /^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/
const FIELD = /^\s*[-*+]\s+([^:：]{1,40}?)\s*[:：]\s*(.*)$/
const OPTION = /^\s{0,3}[-*+]\s+\[([ xX])\]\s*(.*)$/
const SUBITEM = /^(?:\t| {2,})(?:[-*+]\s+)?(\S.*)$/
const QUOTE = /^\s*>\s?/
const EXPLAIN_PREFIX = /^(?:\*\*)?(?:giải thích|explanation)(?:\*\*)?\s*[:：]\s*(?:\*\*)?\s*/i
const LEADING_EMOJI = /^(\p{Extended_Pictographic}(?:️|‍|\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u

// ---------------------------------------------------------------------------
// Tiện ích chung
// ---------------------------------------------------------------------------

export function stripDiacritics(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
}

export function slugify(text) {
  return (
    stripDiacritics(text)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'item'
  )
}

/** FNV-1a 32-bit → chuỗi base36 ngắn, dùng làm ID ổn định cho câu hỏi. */
function hash(text) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

/** Chuẩn hoá xuống dòng, bỏ BOM và chú thích HTML (giữ nguyên số dòng để báo lỗi chính xác). */
function toLines(md) {
  return String(md)
    .replace(/^﻿/, '')
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ''))
    .split('\n')
}

const cleanTitle = (text) => text.replace(/[*`]/g, '').trim()
const joinText = (a, b) => (a ? `${a} ${b}` : b)
const short = (text) => (text.length > 48 ? `${text.slice(0, 48)}…` : text)

/** "🎓 Từ Vựng Oxford" → { icon: '🎓', title: 'Từ Vựng Oxford' } */
function splitIcon(heading) {
  const m = LEADING_EMOJI.exec(heading)
  const title = cleanTitle(m ? heading.slice(m[0].length) : heading) || cleanTitle(heading)
  return { icon: m ? m[1] : '', title }
}

/** Tạo chủ đề với ID duy nhất (dùng chung cho mọi file cùng loại). */
function topicFactory() {
  const used = new Set(['all']) // "all" dành cho route "học tất cả"
  return (heading, file) => {
    const { icon, title } = splitIcon(heading)
    const base = slugify(title)
    let id = base
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`
    used.add(id)
    return { id, icon, title, description: '', file }
  }
}

function normKey(key) {
  return stripDiacritics(key).toLowerCase().replace(/[^a-z0-9]/g, '')
}

function buildAliases(table) {
  const map = {}
  for (const [field, names] of Object.entries(table)) {
    for (const name of names) map[normKey(name)] = field
  }
  return map
}

// ---------------------------------------------------------------------------
// Từ vựng
// ---------------------------------------------------------------------------

const VOCAB_KEYS = buildAliases({
  ipa: ['ipa', 'ipa-us', 'phiên âm', 'phát âm', 'pronunciation'],
  ipaUk: ['ipa-uk', 'ipa-gb', 'phiên âm uk', 'phiên âm anh'],
  type: ['type', 'loại', 'loại từ', 'từ loại', 'pos', 'part of speech'],
  meaning: ['meaning', 'nghĩa', 'định nghĩa', 'definition'],
  example: ['example', 'ví dụ', 'câu ví dụ', 'ex'],
  translation: ['translation', 'dịch', 'dịch nghĩa', 'nghĩa ví dụ', 'nghĩa câu'],
  note: ['note', 'ghi chú', 'lưu ý', 'mẹo'],
})

/**
 * Cây từ vựng: `# Nhóm` → `## Bộ thẻ` → `### từ`.
 * Nhiều file cùng tên nhóm (#) được gộp vào một nhóm. Bộ thẻ chưa có từ vẫn được giữ (hiện "Chưa có từ").
 * Nhóm và bộ thẻ dùng chung không gian ID (đều mở được bằng #/vocab/<id>).
 *
 * @param {{name: string, text: string}[]} files
 * @returns {{categories: object[], topics: object[], words: object[], byId: Map<string, object>, warnings: string[]}}
 */
export function parseVocabFiles(files) {
  const newTopic = topicFactory()
  const categories = []
  const categoryByKey = new Map()
  const topics = []
  const warnings = []

  const getCategory = (heading, file) => {
    const { icon, title } = splitIcon(heading)
    const key = title.toLowerCase()
    const existing = categoryByKey.get(key)
    if (existing) {
      if (!existing.icon && icon) existing.icon = icon
      return existing
    }
    const category = { ...newTopic(heading, file), decks: [] }
    categoryByKey.set(key, category)
    categories.push(category)
    return category
  }

  for (const { name, text } of files) {
    let category = null
    let topic = null
    let word = null
    const warn = (line, msg) => warnings.push(`${name}:${line} – ${msg}`)

    const ensureCategory = () => category || (category = getCategory('Khác', name))

    const addTopic = (heading) => {
      const c = ensureCategory()
      topic = { ...newTopic(heading, name), categoryId: c.id, words: [] }
      c.decks.push(topic)
      topics.push(topic)
      return topic
    }

    const ensureTopic = () => topic || addTopic('Chung')

    const finishWord = () => {
      if (!word) return
      const w = word
      word = null
      if (!w.word) return
      if (!w.meaning) {
        warn(w.line, `từ "${w.word}" thiếu nghĩa (meaning) nên bị bỏ qua.`)
        return
      }
      const owner = w.topic
      delete w.topic
      // Cùng một từ ở nhiều bộ thẻ (Oxford, TOEIC…) là bình thường: không cảnh báo, các mục dùng chung tiến độ
      w.id = slugify(w.word)
      owner.words.push(w)
    }

    toLines(text).forEach((raw, index) => {
      const lineNo = index + 1
      const line = raw.replace(/\s+$/, '')
      const heading = HEADING.exec(line)

      if (heading) {
        const level = heading[1].length
        const value = heading[2].trim()
        finishWord()
        if (level === 1) {
          category = getCategory(value, name)
          topic = null
          return
        }
        if (level === 2) {
          addTopic(value)
          return
        }
        const t = ensureTopic()
        word = {
          word: cleanTitle(value),
          ipa: '',
          ipaUk: '',
          type: '',
          meaning: '',
          note: '',
          examples: [],
          topicId: t.id,
          topic: t,
          line: lineNo,
        }
        return
      }

      if (!word) {
        // "> mô tả": ngay dưới ## là mô tả bộ thẻ, ngay dưới # là mô tả nhóm
        const owner = topic || category
        if (owner && QUOTE.test(line)) owner.description = joinText(owner.description, line.replace(QUOTE, '').trim())
        return
      }
      if (!line.trim()) return

      const field = FIELD.exec(line)
      if (!field) {
        warn(lineNo, `không hiểu "${short(line.trim())}" (cần dạng "- khoá: giá trị").`)
        return
      }
      const key = VOCAB_KEYS[normKey(field[1])]
      const value = field[2].trim()
      if (!key) {
        warn(lineNo, `khoá "${field[1].trim()}" không được hỗ trợ.`)
        return
      }
      if (!value) return

      if (key === 'example') {
        word.examples.push({ en: value, vi: '' })
      } else if (key === 'translation') {
        const last = word.examples[word.examples.length - 1]
        if (last && !last.vi) last.vi = value
        else word.examples.push({ en: '', vi: value })
      } else {
        word[key] = value
      }
    })
    finishWord()
  }

  const words = []
  const byId = new Map()
  for (const t of topics) {
    for (const w of t.words) {
      if (byId.has(w.id)) continue
      byId.set(w.id, w)
      words.push(w)
    }
  }
  // Danh sách từ (không trùng) của cả nhóm, để học "cả nhóm"
  for (const c of categories) {
    c.words = [...new Map(c.decks.flatMap((d) => d.words).map((w) => [w.id, w])).values()]
  }
  return { categories: categories.filter((c) => c.decks.length), topics, words, byId, warnings }
}

// ---------------------------------------------------------------------------
// Ngữ pháp
// ---------------------------------------------------------------------------

/**
 * @param {{name: string, text: string}[]} files
 * @returns {{topics: object[], questions: object[], byId: Map<string, object>, warnings: string[]}}
 */
export function parseGrammarFiles(files) {
  const newTopic = topicFactory()
  const topics = []
  const warnings = []
  const usedIds = new Set()

  for (const { name, text } of files) {
    let topic = null
    let q = null
    const warn = (line, msg) => warnings.push(`${name}:${line} – ${msg}`)

    const ensureTopic = () => {
      if (!topic) {
        topic = { ...newTopic('Chung', name), questions: [] }
        topics.push(topic)
      }
      return topic
    }

    const finishQuestion = () => {
      if (!q) return
      const cur = q
      q = null
      const prompt = cur.promptLines.join('\n').trim()
      const correctCount = cur.options.filter((o) => o.correct).length
      if (cur.options.length < 2) {
        warn(cur.line, `câu "${short(prompt)}" cần ít nhất 2 đáp án nên bị bỏ qua.`)
        return
      }
      if (correctCount !== 1) {
        warn(cur.line, `câu "${short(prompt)}" phải có đúng 1 đáp án "- [x]" (đang có ${correctCount}) nên bị bỏ qua.`)
        return
      }
      while (cur.explainLines.length && !cur.explainLines[cur.explainLines.length - 1]) cur.explainLines.pop()
      let id = `q${hash(`${prompt}|${cur.options.map((o) => o.text).join('|')}`)}`
      while (usedIds.has(id)) id += 'x'
      usedIds.add(id)
      cur.topic.questions.push({
        id,
        topicId: cur.topic.id,
        topicTitle: cur.topic.title,
        prompt,
        options: cur.options,
        explanation: cur.explainLines.join('\n').trim(),
      })
    }

    toLines(text).forEach((raw, index) => {
      const lineNo = index + 1
      const line = raw.replace(/\s+$/, '')
      const heading = HEADING.exec(line)

      if (heading) {
        const level = heading[1].length
        const value = heading[2].trim()
        finishQuestion()
        if (level === 1) return
        if (level === 2) {
          topic = { ...newTopic(value, name), questions: [] }
          topics.push(topic)
          return
        }
        q = { promptLines: [value], options: [], explainLines: [], phase: 'prompt', topic: ensureTopic(), line: lineNo }
        return
      }

      if (!q) {
        if (topic && QUOTE.test(line)) topic.description = joinText(topic.description, line.replace(QUOTE, '').trim())
        return
      }

      const option = OPTION.exec(line)
      if (option) {
        q.options.push({ text: option[2].trim(), correct: option[1].toLowerCase() === 'x', note: '' })
        q.phase = 'options'
        return
      }

      const sub = SUBITEM.exec(line)
      if (sub && q.phase === 'options' && q.options.length) {
        const last = q.options[q.options.length - 1]
        last.note = joinText(last.note, sub[1].trim())
        return
      }

      if (!line.trim()) {
        if (q.phase === 'explain') q.explainLines.push('')
        return
      }

      const value = line.trim().replace(QUOTE, '')
      if (q.phase === 'prompt') {
        q.promptLines.push(value)
        return
      }
      q.phase = 'explain'
      q.explainLines.push(value.replace(EXPLAIN_PREFIX, ''))
    })
    finishQuestion()
  }

  const nonEmpty = topics.filter((t) => t.questions.length)
  const questions = nonEmpty.flatMap((t) => t.questions)
  return { topics: nonEmpty, questions, byId: new Map(questions.map((x) => [x.id, x])), warnings }
}
