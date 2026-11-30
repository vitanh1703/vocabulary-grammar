// Kiểm tra bộ đọc Markdown và toàn bộ file bài học trong data/. Chạy: npm test
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { parseGrammarFiles, parseVocabFiles } from '../src/lib/content.js'

const readFolder = (folder) =>
  readdirSync(new URL(`../data/${folder}/`, import.meta.url))
    .filter((n) => n.endsWith('.md') && !n.startsWith('_'))
    .sort()
    .map((n) => ({ name: `${folder}/${n}`, text: readFileSync(new URL(`../data/${folder}/${n}`, import.meta.url), 'utf8') }))

test('mọi file trong data/ đúng định dạng (không có cảnh báo)', () => {
  const vocab = parseVocabFiles(readFolder('vocab'))
  const grammar = parseGrammarFiles(readFolder('grammar'))
  assert.deepEqual([...vocab.warnings, ...grammar.warnings], [])
  assert.ok(vocab.words.length > 0, 'chưa có từ vựng nào')
  assert.ok(grammar.questions.length > 0, 'chưa có câu ngữ pháp nào')
  for (const q of grammar.questions) assert.equal(q.options.filter((o) => o.correct).length, 1, q.prompt)
})

test('đọc từ vựng: chủ đề, emoji, các khoá tiếng Anh lẫn tiếng Việt', () => {
  const md = `# Bỏ qua tiêu đề cấp 1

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

test('chủ đề trùng tên ở nhiều file vẫn có ID riêng', () => {
  const files = [
    { name: '1.md', text: '## Du lịch\n### trip\n- meaning: chuyến đi' },
    { name: '2.md', text: '## Du lịch\n### tour\n- meaning: chuyến tham quan' },
  ]
  const { topics } = parseVocabFiles(files)
  assert.deepEqual(
    topics.map((t) => t.id),
    ['du-lich', 'du-lich-2'],
  )
})
