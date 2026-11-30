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
  meaning: ['meaning', 'nghĩa', 'bản dịch'],
  definition: ['definition', 'định nghĩa'],
  example: ['example', 'ví dụ', 'câu ví dụ', 'ex'],
  translation: ['translation', 'dịch', 'dịch nghĩa', 'nghĩa ví dụ', 'nghĩa câu'],
  note: ['note', 'ghi chú', 'lưu ý', 'mẹo'],
})

/** Giữ mục đầu tiên của mỗi ID (cùng một từ có thể nằm ở nhiều bộ thẻ). */
function uniqueById(list) {
  const seen = new Map()
  for (const item of list) if (!seen.has(item.id)) seen.set(item.id, item)
  return [...seen.values()]
}

/** Tách file thành các khối "tiêu đề + các dòng bên dưới" (giữ số dòng để báo lỗi). */
function toBlocks(lines) {
  const blocks = []
  let current = null
  lines.forEach((raw, index) => {
    const line = raw.replace(/\s+$/, '')
    const heading = HEADING.exec(line)
    if (heading) {
      current = { level: heading[1].length, text: heading[2].trim(), line: index + 1, body: [] }
      blocks.push(current)
    } else if (current) {
      current.body.push({ line: index + 1, text: line })
    }
  })
  return blocks
}

/**
 * Dòng "> ..." dưới tiêu đề nhóm / bộ thẻ / chủ đề là mô tả. Chỉ lấy lần đầu: một bộ thẻ chia ra nhiều file
 * thường lặp lại cùng phần đầu (#, ##, >) ở mỗi file — không được nối mô tả nhiều lần.
 */
function describe(owner, body) {
  if (owner.description) return
  let text = ''
  for (const line of body) if (QUOTE.test(line.text)) text = joinText(text, line.text.replace(QUOTE, '').trim())
  owner.description = text
}

/**
 * Cây từ vựng: `# Nhóm` → `## Bộ thẻ` → (`### Chủ đề`) → `### từ` hoặc `#### từ`.
 *
 * - Khối tiêu đề có dòng "- khoá: giá trị" là **một từ**; tiêu đề cấp 3 không có dòng nào như vậy là **chủ đề**
 *   (bộ thẻ lớn chia nhỏ, ví dụ "1000 từ thông dụng" → Gia đình, Trường học…). Từ đứng sau một chủ đề thuộc chủ đề đó.
 * - Nhóm trùng tên (giữa các file) được gộp; bộ thẻ trùng tên trong cùng nhóm, chủ đề trùng tên trong cùng bộ cũng gộp.
 *   Nhờ vậy mỗi chủ đề có thể nằm ở một file riêng.
 * - Bộ thẻ / chủ đề chưa có từ vẫn được giữ (giao diện hiện "Chưa có từ").
 * - Nhóm, bộ thẻ, chủ đề dùng chung không gian ID (đều mở được bằng #/vocab/<id>); `nodes` tra ID → nút trong cây.
 *
 * @param {{name: string, text: string}[]} files
 */
export function parseVocabFiles(files) {
  const newNode = topicFactory()
  const categories = []
  const topics = []
  const subtopics = []
  const warnings = []

  const findOrCreate = (list, heading, file, extra) => {
    const { icon, title } = splitIcon(heading)
    const existing = list.find((n) => n.title.toLowerCase() === title.toLowerCase())
    if (existing) {
      if (!existing.icon && icon) existing.icon = icon
      return { node: existing, created: false }
    }
    const node = { ...newNode(heading, file), ...extra }
    list.push(node)
    return { node, created: true }
  }

  for (const { name, text } of files) {
    let category = null
    let deck = null
    let sub = null
    const warn = (line, msg) => warnings.push(`${name}:${line} – ${msg}`)

    const openCategory = (heading) => findOrCreate(categories, heading, name, { decks: [] }).node
    const openDeck = (heading) => {
      if (!category) category = openCategory('Khác')
      const { node, created } = findOrCreate(category.decks, heading, name, {
        categoryId: category.id,
        words: [],
        subtopics: [],
      })
      if (created) topics.push(node)
      return node
    }
    const ensureDeck = () => deck || (deck = openDeck('Chung'))

    const addWord = (block) => {
      const d = ensureDeck()
      const w = {
        word: cleanTitle(block.text),
        ipa: '',
        ipaUk: '',
        type: '',
        meaning: '',
        definition: '',
        note: '',
        examples: [],
        topicId: d.id,
        subtopicId: sub ? sub.id : '',
        line: block.line,
      }
      for (const { line, text: content } of block.body) {
        if (!content.trim()) continue
        const field = FIELD.exec(content)
        if (!field) {
          warn(line, `không hiểu "${short(content.trim())}" (cần dạng "- khoá: giá trị").`)
          continue
        }
        const key = VOCAB_KEYS[normKey(field[1])]
        const value = field[2].trim()
        if (!key) {
          warn(line, `khoá "${field[1].trim()}" không được hỗ trợ.`)
          continue
        }
        if (!value) continue
        if (key === 'example') {
          w.examples.push({ en: value, vi: '' })
        } else if (key === 'translation') {
          const last = w.examples[w.examples.length - 1]
          if (last && !last.vi) last.vi = value
          else w.examples.push({ en: '', vi: value })
        } else {
          w[key] = value
        }
      }
      if (!w.word) return
      if (!w.meaning) {
        warn(block.line, `từ "${w.word}" thiếu nghĩa (meaning) nên bị bỏ qua.`)
        return
      }
      // Cùng một từ ở nhiều bộ thẻ (Oxford, TOEIC…) là bình thường: không cảnh báo, các mục dùng chung tiến độ
      w.id = slugify(w.word)
      d.words.push(w)
      if (sub) sub.words.push(w)
    }

    for (const block of toBlocks(toLines(text))) {
      if (block.level === 1) {
        category = openCategory(block.text)
        deck = null
        sub = null
        describe(category, block.body)
        continue
      }
      if (block.level === 2) {
        deck = openDeck(block.text)
        sub = null
        describe(deck, block.body)
        continue
      }
      const isWord = block.body.some((l) => FIELD.test(l.text))
      if (block.level === 3 && !isWord) {
        const d = ensureDeck()
        const { node, created } = findOrCreate(d.subtopics, block.text, name, {
          deckId: d.id,
          categoryId: d.categoryId,
          words: [],
        })
        if (created) subtopics.push(node)
        sub = node
        describe(sub, block.body)
        continue
      }
      addWord(block)
    }
  }

  for (const d of topics) d.words = uniqueById(d.words)
  for (const s of subtopics) s.words = uniqueById(s.words)
  const words = uniqueById(topics.flatMap((d) => d.words))
  const kept = categories.filter((c) => c.decks.length)
  const nodes = new Map()
  for (const c of kept) {
    c.words = uniqueById(c.decks.flatMap((d) => d.words))
    nodes.set(c.id, { kind: 'category', item: c, parent: null })
    for (const d of c.decks) {
      nodes.set(d.id, { kind: 'deck', item: d, parent: c })
      for (const s of d.subtopics) nodes.set(s.id, { kind: 'subtopic', item: s, parent: d })
    }
  }
  return { categories: kept, topics, subtopics, words, byId: new Map(words.map((w) => [w.id, w])), nodes, warnings }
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
