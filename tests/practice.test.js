// Kiểm tra các hàm dựng câu hỏi luyện tập (trắc nghiệm, đoán từ). Chạy: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildChoiceQuestions,
  canChoose,
  hintCells,
  letterCount,
  maskedExampleHtml,
  sameAnswer,
} from '../src/lib/practice.js'

const W = (id, meaning) => ({ id, word: id.replace(/-/g, ' '), meaning, examples: [] })
const words = [W('father', 'bố'), W('mother', 'mẹ'), W('son', 'con trai'), W('daughter', 'con gái'), W('aunt', 'cô')]

test('trắc nghiệm: mỗi câu đúng 1 đáp án đúng, tối đa 4 lựa chọn, không trùng nội dung', () => {
  for (const mode of ['quiz', 'reverse']) {
    const qs = buildChoiceQuestions(words, words, mode)
    assert.equal(qs.length, words.length)
    for (const q of qs) {
      assert.equal(q.options.length, 4)
      assert.equal(q.options.filter((o) => o.correct).length, 1)
      assert.equal(new Set(q.options.map((o) => o.text)).size, 4)
      const answer = q.options.find((o) => o.correct)
      assert.equal(answer.text, mode === 'quiz' ? q.word.meaning : q.word.word)
    }
  }
})

test('trắc nghiệm: phạm vi nhỏ thì lấy thêm đáp án nhiễu từ toàn bộ kho', () => {
  const qs = buildChoiceQuestions([words[0]], words, 'quiz')
  assert.equal(qs[0].options.length, 4)
  assert.equal(canChoose([words[0]], [words[0]]), false, 'chỉ có 1 từ thì không làm trắc nghiệm được')
  assert.equal(canChoose([words[0]], words), true)
})

test('đoán từ: so sánh câu trả lời và gợi ý chữ cái', () => {
  assert.ok(sameAnswer('  Father ', 'father'))
  assert.ok(sameAnswer('only  child.', 'only child'))
  assert.ok(sameAnswer('father’s', "father's"))
  assert.ok(!sameAnswer('fathers', 'father'))
  assert.equal(letterCount('half-brother'), 11)
  assert.deepEqual(
    hintCells('in-law', 2).map((c) => (c.kind === 'letter' ? (c.shown ? c.ch : '_') : c.ch)).join(''),
    'in-___',
  )
  assert.match(maskedExampleHtml('My father helped me.', 'father'), /^My <span class="blank"[^>]*><\/span> helped me\.$/)
  assert.equal(maskedExampleHtml('Nothing here.', 'father'), '')
})
