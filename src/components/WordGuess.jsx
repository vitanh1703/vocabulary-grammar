import { useEffect, useEffectEvent, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import { ipaFor, pct, shuffle, typeLabel } from '../lib/format'
import { hintCells, letterCount, maskedExampleHtml, sameAnswer } from '../lib/practice'
import { stopSpeaking, useSpeaker } from '../lib/speech'
import { recordPractice, useStore } from '../lib/store'
import Empty from './Empty'
import Icon from './Icon'
import { Html, Md } from './Md'
import SessionHeader from './SessionHeader'
import WordReveal from './WordReveal'

const newRun = (words) => ({ order: shuffle(words), index: 0, score: 0, wrong: [], hints: 1, result: null })

/** Tách danh sách ô gợi ý thành từng từ (ngăn bởi dấu cách). */
function groupWords(cells) {
  const groups = [[]]
  for (const c of cells) {
    if (c.kind === 'space') groups.push([])
    else groups[groups.length - 1].push(c)
  }
  return groups.filter((g) => g.length)
}

/**
 * Đoán từ: xem nghĩa tiếng Việt (+ định nghĩa, câu ví dụ đã che từ) rồi gõ từ tiếng Anh.
 * Mặc định hiện chữ cái đầu; "Gợi ý" mở thêm từng chữ; "Bỏ qua" xem đáp án (tính là sai).
 */
export default function WordGuess({ title, words, backHref }) {
  const st = useStore()
  const [pool] = useState(words)
  const [run, setRun] = useState(() => newRun(words))
  const [input, setInput] = useState('')
  const { say, speakingKey } = useSpeaker()
  const inputRef = useRef(null)
  const nextRef = useRef(null)

  const { order, index, score, wrong, hints, result } = run
  const done = index >= order.length
  const w = order[index]
  const answered = result !== null
  const { accent, autoSpeak } = st.settings

  // Câu mới → đưa con trỏ vào ô nhập (điện thoại giữ bàn phím mở); trả lời xong → con trỏ sang nút "Tiếp theo"
  useEffect(() => {
    if (done) return
    if (answered) nextRef.current?.focus({ preventScroll: true })
    else inputRef.current?.focus({ preventScroll: true })
  }, [index, answered, done])

  function finish(ok, typed) {
    recordPractice(w.id, ok)
    if (autoSpeak || ok) say(w.word, 'reveal')
    setRun((r) => ({ ...r, result: { ok, typed }, score: r.score + (ok ? 1 : 0), wrong: ok ? r.wrong : [...r.wrong, w] }))
  }

  function submit(e) {
    e.preventDefault()
    if (done) return
    if (answered) return next()
    if (!input.trim()) return
    finish(sameAnswer(input, w.word), input.trim())
  }

  function next() {
    stopSpeaking()
    setInput('')
    setRun((r) => ({ ...r, index: r.index + 1, hints: 1, result: null }))
    window.scrollTo({ top: 0 })
  }

  const start = (list) => {
    setInput('')
    setRun(newRun(list))
    window.scrollTo({ top: 0 })
  }

  const percent = pct(score, order.length)
  useEffect(() => {
    if (done && percent >= 80) confetti({ particleCount: 150, spread: 90, origin: { y: 0.4 }, disableForReducedMotion: true })
  }, [done, percent])

  // Enter ở ngoài ô nhập (khi đã trả lời) → câu tiếp theo
  const onKey = useEffectEvent((e) => {
    if (e.defaultPrevented || done || !answered) return
    if (e.key === 'Enter' && !['BUTTON', 'A', 'INPUT'].includes(e.target.tagName)) {
      e.preventDefault()
      next()
    }
  })
  useEffect(() => {
    const handler = (e) => onKey(e)
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  if (!pool.length) return <Empty emoji="🎉" title="Không có từ nào ở đây" href={backHref} />

  if (done) {
    const total = order.length
    const [emoji, message] =
      percent === 100
        ? ['🏆', 'Xuất sắc! Bạn gõ đúng tất cả.']
        : percent >= 80
          ? ['🌟', 'Rất tốt! Chỉ còn một chút nữa thôi.']
          : percent >= 50
            ? ['👍', 'Khá lắm! Luyện lại các từ sai nhé.']
            : ['💪', 'Đừng nản! Học lại bằng thẻ rồi thử tiếp nhé.']
    return (
      <div className="session quiz">
        <SessionHeader backHref={backHref} title={`Đoán từ · ${title}`} done={total} total={total} counter={`${total}/${total}`} />
        <section className="sheet result">
          <div className="trophy" aria-hidden="true">
            {emoji}
          </div>
          <div className="score">
            {score}
            <span>/{total}</span>
          </div>
          <p className="h-sub">{message}</p>
          <div className="bar is-green bar-lg mt-3">
            <span style={{ width: `${percent}%` }} />
          </div>
        </section>
        {wrong.length > 0 && (
          <section className="sheet">
            <h2 className="section-label">Từ cần xem lại (đã chuyển sang “Chưa nhớ”)</h2>
            <ul className="wrong-words">
              {wrong.map((x) => (
                <li key={x.id}>
                  <b>{x.word}</b> <span className="ipa">{ipaFor(x, accent)}</span> — <Md text={x.meaning} />
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="stack">
          {wrong.length > 0 && (
            <button className="btn is-gold btn-xl" onClick={() => start(wrong)}>
              <Icon name="review" /> Làm lại {wrong.length} từ sai
            </button>
          )}
          <div className="grid-2">
            <button className="btn is-ghost btn-lg" onClick={() => start(pool)}>
              Làm lại từ đầu
            </button>
            <a className="btn is-primary btn-lg" href={backHref}>
              Xong
            </a>
          </div>
        </div>
      </div>
    )
  }

  const type = typeLabel(w.type)
  const letters = letterCount(w.word)
  const example = maskedExampleHtml(w.examples.find((e) => e.en)?.en, w.word)

  return (
    <div className="session quiz">
      <SessionHeader
        backHref={backHref}
        title={`Đoán từ · ${title}`}
        done={index}
        total={order.length}
        counter={`${index + 1}/${order.length}`}
      />

      <section key={`q-${index}`} className="sheet q-card word-prompt">
        {type && <span className="chip">{type}</span>}
        <Md as="div" className="word-prompt-main is-meaning" text={w.meaning} />
        {w.definition && <p className="reveal-def">{w.definition}</p>}
        {example && <Html as="p" className="guess-example" html={`“${example}”`} />}
        <div className="hint-cells" aria-label={`Gợi ý: ${letters} chữ cái`}>
          {/* Gom ô theo từng từ để cụm từ dài xuống dòng nguyên từ */}
          {groupWords(hintCells(w.word, answered ? letters : Math.min(hints, letters - 1))).map((group, g) => (
            <span key={g} className="hint-word">
              {group.map((c, i) =>
                c.kind === 'mark' ? (
                  <span key={i} className="hint-mark">
                    {c.ch}
                  </span>
                ) : (
                  <span key={i} className={`hint-cell ${c.shown ? 'is-shown' : ''}`}>
                    {c.shown ? c.ch : ''}
                  </span>
                ),
              )}
            </span>
          ))}
        </div>
        <p className="word-prompt-ask">{letters} chữ cái — gõ từ tiếng Anh</p>
      </section>

      <form className="guess-form" onSubmit={submit} autoComplete="off">
        <input
          ref={inputRef}
          className={`guess-input ${answered ? (result.ok ? 'is-correct' : 'is-wrong') : ''}`}
          value={answered && !result.typed ? '' : input}
          onChange={(e) => setInput(e.target.value)}
          disabled={answered}
          placeholder="Gõ từ tiếng Anh…"
          aria-label="Câu trả lời"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
        />
        {!answered ? (
          <>
            <button className="btn is-primary btn-xl w-full" disabled={!input.trim()}>
              <Icon name="check" /> Kiểm tra
            </button>
            <div className="grid-2">
              <button
                type="button"
                className="btn is-ghost"
                onClick={() => setRun((r) => ({ ...r, hints: Math.min(r.hints + 1, letters - 1) }))}
                disabled={hints >= letters - 1}
              >
                💡 Gợi ý thêm
              </button>
              <button type="button" className="btn is-ghost" onClick={() => finish(false, '')}>
                Bỏ qua
              </button>
            </div>
          </>
        ) : (
          <>
            <WordReveal word={w} accent={accent} ok={result.ok} say={say} speakingKey={speakingKey}>
              {!result.ok && result.typed && (
                <p className="explain-answer">
                  Bạn gõ: <s>{result.typed}</s>
                </p>
              )}
            </WordReveal>
            <button ref={nextRef} className="btn is-primary btn-xl w-full">
              {index + 1 >= order.length ? 'Xem kết quả' : 'Câu tiếp theo'} <Icon name="chevron" />
            </button>
          </>
        )}
      </form>
    </div>
  )
}
