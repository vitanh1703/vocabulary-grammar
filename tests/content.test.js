// Kiểm tra bộ đọc Markdown và toàn bộ file bài học trong data/. Chạy: npm test
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { basename } from 'node:path'
import { test } from 'node:test'
import { parseGrammarFiles, parseVocabFiles } from '../src/lib/content.js'

// Đọc mọi file .md trong data/<folder>, kể cả thư mục con, bỏ qua file "_*.md"
const readFolder = (folder) => {
  const root = new URL(`../data/${folder}/`, import.meta.url)
  return readdirSync(root, { recursive: true })
    .map((p) => String(p).split('\\').join('/'))
    .filter((p) => p.endsWith('.md') && !basename(p).startsWith('_'))
    .sort()
    .map((p) => ({ name: `${folder}/${p}`, text: readFileSync(new URL(p, root), 'utf8') }))
}

test('mọi file trong data/ đúng định dạng (không có cảnh báo)', () => {
  const vocab = parseVocabFiles(readFolder('vocab'))
  const grammar = parseGrammarFiles(readFolder('grammar'))
  assert.deepEqual([...vocab.warnings, ...grammar.warnings], [])
  for (const t of vocab.topics) assert.ok(t.categoryId, `bộ thẻ "${t.title}" chưa thuộc nhóm nào`)
  for (const q of grammar.questions) assert.equal(q.options.filter((o) => o.correct).length, 1, q.prompt)
})

test('cây từ vựng: # nhóm → ## bộ thẻ, gộp nhóm trùng tên giữa các file, giữ bộ thẻ trống', () => {
  const files = [
    { name: 'vocab/oxford/a1.md', text: '# 🎓 Từ Vựng Oxford\n> Mô tả nhóm\n\n## Oxford A1\n> Bộ A1\n\n### cat\n- meaning: con mèo' },
    { name: 'vocab/oxford/a2.md', text: '# Từ Vựng Oxford\n\n## Oxford A2\n> Chưa có từ' },
    { name: 'vocab/ielts/basic.md', text: '# 🌏 Từ Vựng IELTS\n## IELTS cơ bản\n### dog\n- meaning: con chó\n### cat\n- meaning: con mèo' },
    { name: 'vocab/khong-nhom.md', text: '## Lẻ\n### bird\n- meaning: con chim' },
  ]
  const { categories, topics, words, warnings } = parseVocabFiles(files)
  assert.deepEqual(warnings, [], 'từ trùng giữa các bộ thẻ (cat) không phải lỗi')
  assert.deepEqual(
    categories.map((c) => [c.icon, c.title, c.description, c.decks.map((d) => d.title)]),
    [
      ['🎓', 'Từ Vựng Oxford', 'Mô tả nhóm', ['Oxford A1', 'Oxford A2']],
      ['🌏', 'Từ Vựng IELTS', '', ['IELTS cơ bản']],
      ['', 'Khác', '', ['Lẻ']],
    ],
  )
  assert.equal(topics.length, 4)
  assert.equal(topics[1].words.length, 0, 'bộ thẻ trống vẫn được giữ')
  assert.equal(topics[0].description, 'Bộ A1')
  assert.equal(topics[0].categoryId, categories[0].id)
  assert.deepEqual(
    words.map((w) => w.id),
    ['cat', 'dog', 'bird'],
  )
  assert.deepEqual(
    categories[1].words.map((w) => w.id),
    ['dog', 'cat'],
  )
  const ids = [...categories.map((c) => c.id), ...topics.map((t) => t.id)]
  assert.equal(new Set(ids).size, ids.length, 'ID nhóm và bộ thẻ không được trùng nhau')
})

test('đọc từ vựng: chủ đề, emoji, các khoá tiếng Anh lẫn tiếng Việt', () => {
  const md = `# Nhóm thử

## 🏠 Cuộc sống
> Mô tả chủ đề

### apple
- ipa: /ˈæp.əl/
- type: noun
- meaning: quả **táo**
- example: I eat an apple.
- translation: Tôi ăn một quả táo.
- example: Apples are red.
- dịch: Táo màu đỏ.

### borrow
- Phiên âm: /ˈbɑːr.oʊ/
- Nghĩa: mượn
- Ghi chú: khác với lend

<!--
### bị-bỏ-qua
- meaning: nằm trong chú thích
-->
`
  const { topics, words, warnings } = parseVocabFiles([{ name: 'a.md', text: md }])
  assert.deepEqual(warnings, [])
  assert.equal(topics.length, 1)
  assert.equal(topics[0].icon, '🏠')
  assert.equal(topics[0].title, 'Cuộc sống')
  assert.equal(topics[0].id, 'cuoc-song')
  assert.equal(topics[0].description, 'Mô tả chủ đề')
  assert.deepEqual(
    words.map((w) => w.id),
    ['apple', 'borrow'],
  )
  assert.equal(words[0].meaning, 'quả **táo**')
  assert.deepEqual(words[0].examples, [
    { en: 'I eat an apple.', vi: 'Tôi ăn một quả táo.' },
    { en: 'Apples are red.', vi: 'Táo màu đỏ.' },
  ])
  assert.equal(words[1].ipa, '/ˈbɑːr.oʊ/')
  assert.equal(words[1].note, 'khác với lend')
})

test('từ vựng: báo lỗi có tên file + số dòng, bỏ qua từ thiếu nghĩa', () => {
  const md = '## Chủ đề\n\n### word\n- ipa: /x/\n- foo: bar\n'
  const { words, warnings } = parseVocabFiles([{ name: 'vocab/x.md', text: md }])
  assert.equal(words.length, 0)
  assert.equal(warnings.length, 2)
  assert.match(warnings[0], /^vocab\/x\.md:5 – khoá "foo"/)
  assert.match(warnings[1], /^vocab\/x\.md:3 – từ "word" thiếu nghĩa/)
})

test('đọc câu hỏi ngữ pháp: đáp án, ghi chú từng đáp án, giải thích nhiều dòng', () => {
  const md = `## Thì
### She ___ to school.
- [ ] go
  - Sai vì thiếu -es.
- [x] goes
- [ ] going

Giải thích: Hiện tại đơn.
- Cấu trúc: S + V(s/es)

Đoạn thứ hai.

### Câu thiếu đáp án đúng
- [ ] a
- [ ] b
`
  const { questions, warnings } = parseGrammarFiles([{ name: 'g.md', text: md }])
  assert.equal(questions.length, 1)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /^g\.md:13 – .*đúng 1 đáp án/)
  const [q] = questions
  assert.equal(q.prompt, 'She ___ to school.')
  assert.deepEqual(
    q.options.map((o) => [o.text, o.correct, o.note]),
    [
      ['go', false, 'Sai vì thiếu -es.'],
      ['goes', true, ''],
      ['going', false, ''],
    ],
  )
  assert.equal(q.explanation, 'Hiện tại đơn.\n- Cấu trúc: S + V(s/es)\n\nĐoạn thứ hai.')
  assert.match(q.id, /^q[0-9a-z]+$/)
})

test('ngữ pháp: chủ đề trùng tên ở nhiều file vẫn có ID riêng', () => {
  const q = '### Q ___\n- [x] a\n- [ ] b'
  const files = [
    { name: '1.md', text: `## Thì\n${q}` },
    { name: '2.md', text: `## Thì\n${q.replace('Q', 'R')}` },
  ]
  const { topics } = parseGrammarFiles(files)
  assert.deepEqual(
    topics.map((t) => t.id),
    ['thi', 'thi-2'],
  )
})

test('từ vựng: chủ đề con (### không có trường) + từ ####, gộp bộ thẻ trùng tên giữa các file, trường definition', () => {
  const head = '# 📗 Thông dụng\n## 1000 common words\n> 1000 từ thông dụng\n'
  const files = [
    {
      name: 'vocab/1000/01-gia-dinh.md',
      text: `${head}### 👨‍👩‍👧 Gia đình\n#### father\n- ipa: /ˈfɑːðər/\n- type: Danh từ\n- meaning: bố\n- definition: A male parent.\n- example: My father helped me.\n#### mother\n- meaning: mẹ`,
    },
    { name: 'vocab/1000/02-truong-hoc.md', text: `${head}### 🏫 Trường học\n` },
    { name: 'vocab/1000/03-du-lich.md', text: `${head}### Du lịch\n### trip\n- meaning: chuyến đi` },
  ]
  const { categories, topics, subtopics, words, nodes, warnings } = parseVocabFiles(files)
  assert.deepEqual(warnings, [])
  assert.equal(categories.length, 1)
  assert.equal(topics.length, 1, '3 file cùng "## 1000 common words" gộp thành 1 bộ thẻ')
  const [deck] = topics
  assert.equal(deck.description, '1000 từ thông dụng')
  assert.deepEqual(
    deck.subtopics.map((s) => [s.icon, s.title, s.words.map((w) => w.id)]),
    [
      ['👨‍👩‍👧', 'Gia đình', ['father', 'mother']],
      ['🏫', 'Trường học', []],
      ['', 'Du lịch', ['trip']],
    ],
    '### có trường "- meaning" là từ (trip), không phải chủ đề',
  )
  assert.equal(subtopics.length, 3)
  assert.deepEqual(
    deck.words.map((w) => w.id),
    ['father', 'mother', 'trip'],
  )
  assert.equal(words[0].definition, 'A male parent.')
  assert.equal(words[0].type, 'Danh từ')
  assert.equal(words[0].subtopicId, deck.subtopics[0].id)
  assert.equal(nodes.get(deck.subtopics[1].id).kind, 'subtopic')
  assert.equal(nodes.get(deck.subtopics[1].id).parent, deck)
})
