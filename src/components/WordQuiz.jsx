import { useEffect, useEffectEvent, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import { content } from '../lib/data'
import { ipaFor, pct, typeLabel } from '../lib/format'
import { buildChoiceQuestions } from '../lib/practice'
import { stopSpeaking, useSpeaker } from '../lib/speech'
import { recordPractice, useStore } from '../lib/store'
import Empty from './Empty'
import Icon from './Icon'
import { Md } from './Md'
import SessionHeader from './SessionHeader'
import WordReveal from './WordReveal'

const LETTERS = 'ABCD'
const newRun = (words, mode) => ({
  questions: buildChoiceQuestions(words, content.vocab.words, mode),
  index: 0,
  score: 0,
  wrong: [],
  chosen: null,
})

/**
 * Trắc nghiệm từ vựng.
 *   mode "quiz":    hiện từ tiếng Anh → chọn nghĩa tiếng Việt
 *   mode "reverse": hiện nghĩa tiếng Việt → chọn từ tiếng Anh
 * Trả lời sai thì từ được đánh dấu "Chưa nhớ" (vào danh sách ôn tập).
 */
export default function WordQuiz({ title, words, backHref, mode }) {
  const st = useStore()
  const [pool] = useState(words)
  const [run, setRun] = useState(() => newRun(words, mode))
  const { say, speakingKey } = useSpeaker()
  const feedbackRef = useRef(null)

  const { questions, index, score, wrong, chosen } = run
  const done = index >= questions.length
  const q = questions[index]
  const answered = chosen !== null
  const { accent, autoSpeak } = st.settings

  function choose(k) {
    if (answered || done || !q.options[k]) return
    const ok = q.options[k].correct
    recordPractice(q.word.id, ok)
    if (!ok && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(60)
    if (autoSpeak) say(q.word.word, 'word')
    setRun((r) => ({ ...r, chosen: k, score: r.score + (ok ? 1 : 0), wrong: ok ? r.wrong : [...r.wrong, q.word] }))
  }

  function next() {
    if (!answered) return
    stopSpeaking()
    setRun((r) => ({ ...r, index: r.index + 1, chosen: null }))
    window.scrollTo({ top: 0 })
  }

  const start = (list) => {
    setRun(newRun(list, mode))
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    if (chosen !== null) feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [chosen])

  const percent = pct(score, questions.length)
  useEffect(() => {
    if (done && percent >= 80) confetti({ particleCount: 150, spread: 90, origin: { y: 0.4 }, disableForReducedMotion: true })
  }, [done, percent])

  // Phím tắt: 1–4 hoặc A–D chọn, Enter câu tiếp theo, S nghe
  const onKey = useEffectEvent((e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || done) return
    const key = e.key.toUpperCase()
    const k = /^[1-4]$/.test(key) ? Number(key) - 1 : key.length === 1 ? LETTERS.indexOf(key) : -1
    if (!answered && k >= 0) {
      e.preventDefault()
      choose(k)
    } else if (answered && e.key === 'Enter' && !['BUTTON', 'A'].includes(e.target.tagName)) {
      e.preventDefault()
      next()
    } else if (key === 'S' && (mode === 'quiz' || answered)) say(q.word.word, 'word')
  })
  useEffect(() => {
    const handler = (e) => onKey(e)
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  if (!pool.length) return <Empty emoji="🎉" title="Không có từ nào ở đây" href={backHref} />
  const heading = mode === 'quiz' ? 'Trắc nghiệm' : 'Trắc nghiệm đảo'

  if (done) {
    const total = questions.length
    const [emoji, message] =
      percent === 100
        ? ['🏆', 'Xuất sắc! Bạn trả lời đúng tất cả.']
        : percent >= 80
          ? ['🌟', 'Rất tốt! Chỉ còn một chút nữa thôi.']
          : percent >= 50
            ? ['👍', 'Khá lắm! Ôn lại các từ sai nhé.']
            : ['💪', 'Đừng nản! Học lại bằng thẻ rồi thử tiếp nhé.']
    return (
      <div className="session quiz">
        <SessionHeader backHref={backHref} title={`${heading} · ${title}`} done={total} total={total} counter={`${total}/${total}`} />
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
              {wrong.map((w) => (
                <li key={w.id}>
                  <b>{w.word}</b> <span className="ipa">{ipaFor(w, accent)}</span> — <Md text={w.meaning} />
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

  const w = q.word
  const ipa = ipaFor(w, accent)
  const type = typeLabel(w.type)
  const ok = answered && q.options[chosen].correct

  return (
    <div className="session quiz">
      <SessionHeader
        backHref={backHref}
        title={`${heading} · ${title}`}
        done={index}
        total={questions.length}
        counter={`${index + 1}/${questions.length}`}
      />

      <section key={`q-${index}`} className="sheet q-card word-prompt">
        {type && <span className="chip">{type}</span>}
        {mode === 'quiz' ? (
          <>
            <div className="word-prompt-main">{w.word}</div>
            {ipa && <div className="flash-ipa ipa">{ipa}</div>}
            <button
              className={`listen-btn ${speakingKey === 'word' ? 'is-speaking' : ''}`}
              onClick={() => say(w.word, 'word')}
            >
              <Icon name="volume" /> Nghe
            </button>
            <p className="word-prompt-ask">Nghĩa của từ này là gì?</p>
          </>
        ) : (
          <>
            <Md as="div" className="word-prompt-main is-meaning" text={w.meaning} />
            <p className="word-prompt-ask">Từ tiếng Anh nào có nghĩa này?</p>
          </>
        )}
      </section>

      <div key={`o-${index}`} className="options">
        {q.options.map((o, k) => {
          let state = ''
          if (answered) state = o.correct ? 'is-correct' : k === chosen ? 'is-wrong' : 'is-dim'
          return (
            <button key={o.id} className={`option ${state}`} onClick={() => choose(k)} disabled={answered}>
              <span className="letter">{LETTERS[k]}</span>
              {mode === 'quiz' ? <Md className="option-text" text={o.text} /> : <span className="option-text">{o.text}</span>}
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
          Phím tắt: <kbd>1</kbd>–<kbd>4</kbd> hoặc <kbd>A</kbd>–<kbd>D</kbd> chọn · <kbd>Enter</kbd> câu tiếp theo
        </p>
      )}

      {answered && (
        <div ref={feedbackRef} aria-live="polite">
          <WordReveal word={w} accent={accent} ok={ok} say={say} speakingKey={speakingKey} />
          <button className="btn is-primary btn-xl w-full mt-4" onClick={next}>
            {index + 1 >= questions.length ? 'Xem kết quả' : 'Câu tiếp theo'} <Icon name="chevron" />
          </button>
        </div>
      )}
    </div>
  )
}
