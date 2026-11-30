import { useEffect, useEffectEvent, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import { blankCount, fullSentence, inlineHtml, pct, promptHtml, richHtml } from '../lib/format'
import { stopSpeaking, useSpeaker } from '../lib/speech'
import { recordAnswer } from '../lib/store'
import Empty from './Empty'
import Icon from './Icon'
import { Html, Md } from './Md'
import SessionHeader from './SessionHeader'

const LETTERS = 'ABCDEFGH'
const correctOf = (q) => q.options.find((o) => o.correct)
const newRun = (questions) => ({ order: questions.slice(), index: 0, score: 0, wrong: [], chosen: null })

function Explanation({ q, chosen }) {
  const correct = correctOf(q)
  const ok = chosen.correct
  const others = q.options.filter((o) => !o.correct && o !== chosen && o.note)
  return (
    <section className={`explain ${ok ? 'is-ok' : 'is-bad'}`}>
      <div className="explain-head">{ok ? '🎉 Chính xác!' : '😅 Chưa đúng rồi!'}</div>
      {!ok && (
        <p className="explain-answer">
          Đáp án đúng: <Md as="b" text={correct.text} />
        </p>
      )}
      {!ok && chosen.note && (
        <div className="explain-block">
          <span className="explain-label">Vì sao “{chosen.text}” sai?</span>
          <Md as="p" text={chosen.note} />
        </div>
      )}
      {correct.note && (
        <div className="explain-block">
          <span className="explain-label">Vì sao “{correct.text}” đúng?</span>
          <Md as="p" text={correct.note} />
        </div>
      )}
      {q.explanation && (
        <div className="explain-block">
          <span className="explain-label">Giải thích</span>
          <Html as="div" className="rich" html={richHtml(q.explanation)} />
        </div>
      )}
      {others.length > 0 && (
        <details className="explain-more">
          <summary>Vì sao các đáp án khác sai?</summary>
          <ul>
            {others.map((o) => (
              <li key={o.text}>
                <Md as="b" text={o.text} />: <Md text={o.note} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

/**
 * Bài trắc nghiệm từng câu một: chọn đáp án → hiện ngay đúng/sai bằng màu + giải thích chi tiết.
 * Kết thúc có điểm số và nút làm lại các câu sai.
 */
export default function Quiz({ title, questions, backHref, showTopic = false, emptyText = 'Không có câu hỏi nào ở đây' }) {
  const [pool] = useState(questions)
  const [run, setRun] = useState(() => newRun(questions))
  const { say, speakingKey } = useSpeaker()
  const explainRef = useRef(null)

  const { order, index, score, wrong, chosen } = run
  const done = index >= order.length
  const q = order[index]
  const answered = chosen !== null

  function choose(k) {
    if (answered || done || !q.options[k]) return
    const ok = q.options[k].correct
    recordAnswer(q.id, ok)
    if (!ok && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(60)
    setRun((r) => ({ ...r, chosen: k, score: r.score + (ok ? 1 : 0), wrong: ok ? r.wrong : [...r.wrong, q] }))
  }

  function next() {
    if (!answered) return
    stopSpeaking()
    setRun((r) => ({ ...r, index: r.index + 1, chosen: null }))
    window.scrollTo({ top: 0 })
  }

  function start(list) {
    setRun(newRun(list))
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    if (chosen !== null) explainRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [chosen])

  const percent = pct(score, order.length)
  useEffect(() => {
    if (done && percent >= 80) confetti({ particleCount: 150, spread: 90, origin: { y: 0.4 }, disableForReducedMotion: true })
  }, [done, percent])

  // Phím tắt: 1–4 hoặc A–D chọn đáp án, Enter sang câu tiếp
  const onKey = useEffectEvent((e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || done) return
    const key = e.key.toUpperCase()
    const k = /^[1-8]$/.test(key) ? Number(key) - 1 : key.length === 1 ? LETTERS.indexOf(key) : -1
    if (!answered && k >= 0) {
      e.preventDefault()
      choose(k)
    } else if (answered && e.key === 'Enter' && !['BUTTON', 'A'].includes(e.target.tagName)) {
      e.preventDefault()
      next()
    }
  })
  useEffect(() => {
    const handler = (e) => onKey(e)
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  if (!pool.length) return <Empty emoji="🎉" title={emptyText} href={backHref} />

  if (done) {
    const total = order.length
    const [emoji, message] =
      percent === 100
        ? ['🏆', 'Xuất sắc! Bạn trả lời đúng tất cả.']
        : percent >= 80
          ? ['🌟', 'Rất tốt! Chỉ còn một chút nữa thôi.']
          : percent >= 50
            ? ['👍', 'Khá lắm! Xem lại các câu sai nhé.']
            : ['💪', 'Đừng nản! Đọc kỹ giải thích rồi làm lại nhé.']
    return (
      <div className="session quiz">
        <SessionHeader backHref={backHref} title={title} done={total} total={total} counter={`${total}/${total}`} />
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
            <h2 className="section-label">Câu cần xem lại</h2>
            <ol className="wrong-list">
              {wrong.map((w) => (
                <li key={w.id}>
                  <Html html={promptHtml(w.prompt, correctOf(w).text)} />
                  {blankCount(w.prompt) !== 1 && (
                    <>
                      {' → '}
                      <Md as="b" text={correctOf(w).text} />
                    </>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}

        <div className="stack">
          {wrong.length > 0 && (
            <button className="btn is-gold btn-xl" onClick={() => start(wrong)}>
              <Icon name="review" /> Làm lại {wrong.length} câu sai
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

  const correct = correctOf(q)
  const sentence = answered ? fullSentence(q.prompt, correct.text) : ''

  return (
    <div className="session quiz">
      <SessionHeader
        backHref={backHref}
        title={title}
        done={index}
        total={order.length}
        counter={`${index + 1}/${order.length}`}
      />

      <section key={`q-${index}`} className="sheet q-card">
        {showTopic && <span className="chip">{q.topicTitle}</span>}
        <Html as="p" className="q-prompt" html={promptHtml(q.prompt, answered ? correct.text : '')} />
        {sentence && (
          <button
            className={`listen-btn ${speakingKey === 'sentence' ? 'is-speaking' : ''}`}
            onClick={() => say(sentence, 'sentence')}
          >
            <Icon name="volume" /> Nghe cả câu
          </button>
        )}
      </section>

      <div key={`o-${index}`} className="options">
        {q.options.map((o, k) => {
          let state = ''
          if (answered) state = o.correct ? 'is-correct' : k === chosen ? 'is-wrong' : 'is-dim'
          return (
            <button key={k} className={`option ${state}`} onClick={() => choose(k)} disabled={answered}>
              <span className="letter">{LETTERS[k] || k + 1}</span>
              <Html className="option-text" html={inlineHtml(o.text)} />
              <span className="option-mark" aria-hidden="true">
                {state === 'is-correct' && <Icon name="check" />}
                {state === 'is-wrong' && <Icon name="x" />}
              </span>
            </button>
          )
        })}
      </div>

      {!answered && (
        <p className="kbd-hint">
          Phím tắt: <kbd>1</kbd>–<kbd>{Math.min(q.options.length, 8)}</kbd> hoặc <kbd>A</kbd>–
          <kbd>{LETTERS[Math.min(q.options.length, 8) - 1]}</kbd> chọn đáp án · <kbd>Enter</kbd> câu tiếp theo
        </p>
      )}

      {answered && (
        <div ref={explainRef} aria-live="polite">
          <Explanation q={q} chosen={q.options[chosen]} />
          <button className="btn is-primary btn-xl w-full mt-4" onClick={next}>
            {index + 1 >= order.length ? 'Xem kết quả' : 'Câu tiếp theo'} <Icon name="chevron" />
          </button>
        </div>
      )}
    </div>
  )
}
