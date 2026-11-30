import { useEffect, useEffectEvent, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import { STATUS, highlightHtml, inlineHtml, ipaFor, shuffle, typeLabel } from '../lib/format'
import { stopSpeaking, useSpeaker } from '../lib/speech'
import { getState, isDue, previewDays, rateWord, statusOf, useStore } from '../lib/store'
import Empty from './Empty'
import Icon from './Icon'
import { Html, Md } from './Md'
import SessionHeader from './SessionHeader'

const LEAVE_MS = 260
const LEAVE_DIRECTION = { again: 'left', hard: 'up', known: 'right' }

/** Thứ tự học: đến hạn ôn → từ mới → chưa đến hạn (chưa nhớ/hơi nhớ) → đã thuộc. */
function orderForStudy(words) {
  const st = getState()
  const now = Date.now()
  const unique = [...new Map(words.map((w) => [w.id, w])).values()]
  const groups = [[], [], [], []]
  for (const w of unique) {
    const status = statusOf(st, w.id)
    if (isDue(st, w.id, now)) groups[0].push(w)
    else if (status === 'new') groups[1].push(w)
    else if (status !== 'known') groups[2].push(w)
    else groups[3].push(w)
  }
  return groups.flatMap(shuffle)
}

const newSession = (words) => ({ queue: orderForStudy(words), pos: 0, tally: { again: 0, hard: 0, known: 0 }, requeued: [] })
const intervalText = (days) => (days === 0 ? 'ôn lại ngay' : `${days} ngày`)

/**
 * Phiên học thẻ ghi nhớ: lật thẻ 3D, nghe phát âm, tự đánh giá "Chưa nhớ / Hơi nhớ / Đã thuộc".
 * Danh sách từ được chốt khi bắt đầu phiên (đánh giá xong không làm thẻ biến mất giữa chừng).
 */
export default function Flashcards({ title, words, backHref, emptyText = 'Không có từ nào ở đây' }) {
  const st = useStore()
  const [pool] = useState(words)
  const [session, setSession] = useState(() => newSession(words))
  const [flipped, setFlipped] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [leaving, setLeaving] = useState(null)
  const { say, speakingKey } = useSpeaker()
  const timer = useRef(null)

  const { queue, pos, tally } = session
  const done = pos >= queue.length
  const word = queue[pos]
  const { accent, autoSpeak } = st.settings

  function flip() {
    if (leaving || done) return
    setFlipped((f) => !f)
    setRevealed(true)
  }

  function rate(rating) {
    if (leaving || !revealed || done) return
    rateWord(word.id, rating)
    setSession((s) => {
      const again = rating === 'again' && !s.requeued.includes(word.id) // gặp lại một lần ở cuối phiên
      return {
        ...s,
        tally: { ...s.tally, [rating]: s.tally[rating] + 1 },
        queue: again ? [...s.queue, word] : s.queue,
        requeued: again ? [...s.requeued, word.id] : s.requeued,
      }
    })
    setLeaving(LEAVE_DIRECTION[rating])
    stopSpeaking()
    timer.current = setTimeout(() => {
      setSession((s) => ({ ...s, pos: s.pos + 1 }))
      setFlipped(false)
      setRevealed(false)
      setLeaving(null)
    }, LEAVE_MS)
  }

  function restart() {
    setSession(newSession(pool))
    setFlipped(false)
    setRevealed(false)
  }

  useEffect(() => () => clearTimeout(timer.current), [])

  // Tự phát âm khi sang thẻ mới (nếu bật trong Cài đặt) — chỉ chạy khi đổi thẻ
  const wordText = word?.word
  useEffect(() => {
    if (autoSpeak && wordText) say(wordText, 'word')
  }, [pos, wordText, autoSpeak, say])

  useEffect(() => {
    if (done && pool.length) confetti({ particleCount: 120, spread: 80, origin: { y: 0.45 }, disableForReducedMotion: true })
  }, [done, pool.length])

  // Phím tắt: Space/Enter lật thẻ, 1/2/3 đánh giá, S nghe phát âm
  const onKey = useEffectEvent((e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
    const onControl = ['BUTTON', 'A', 'INPUT'].includes(e.target.tagName)
    if (e.key === ' ' || e.key === 'Enter') {
      if (onControl) return
      e.preventDefault()
      flip()
    } else if (e.key === '1') rate('again')
    else if (e.key === '2') rate('hard')
    else if (e.key === '3') rate('known')
    else if (e.key.toLowerCase() === 's' && word) say(word.word, 'word')
  })
  useEffect(() => {
    const handler = (e) => onKey(e)
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  if (!pool.length) return <Empty emoji="🎉" title={emptyText} href={backHref} />

  const header = (
    <SessionHeader
      backHref={backHref}
      title={title}
      done={done ? queue.length : pos}
      total={queue.length}
      counter={`${Math.min(pos + 1, queue.length)}/${queue.length}`}
      variant="is-gold"
    />
  )

  if (done) {
    const total = tally.again + tally.hard + tally.known
    return (
      <div className="session">
        {header}
        <div className="flash-stage">
          <div className="result sheet">
            <div className="trophy" aria-hidden="true">
              🎉
            </div>
            <h2 className="result-title">Hoàn thành phiên học!</h2>
            <p className="h-sub">Bạn đã ôn {total} lượt thẻ.</p>
            <div className="tally">
              <span className="tag tag-known">Đã thuộc · {tally.known}</span>
              <span className="tag tag-hard">Hơi nhớ · {tally.hard}</span>
              <span className="tag tag-again">Chưa nhớ · {tally.again}</span>
            </div>
          </div>
        </div>
        <div className="session-actions grid-2">
          <button className="btn is-ghost btn-lg" onClick={restart}>
            <Icon name="review" /> Học lại
          </button>
          <a className="btn is-primary btn-lg" href={backHref}>
            Xong
          </a>
        </div>
      </div>
    )
  }

  const status = STATUS[statusOf(st, word.id)]
  const ipa = ipaFor(word, accent)
  const type = typeLabel(word.type)

  return (
    <div className="session">
      {header}
      <div className="flash-stage">
        <div key={pos} className={`flash-scene ${leaving ? `is-leaving-${leaving}` : 'is-entering'}`}>
          <div className={`flash ${flipped ? 'is-flipped' : ''}`} onClick={flip}>
            <div className="flash-face flash-front" aria-hidden={flipped}>
              <div className="flash-top">
                {type ? <span className="chip">{type}</span> : <span />}
                <span className={`tag ${status.cls}`}>{status.label}</span>
              </div>
              <div className="flash-main">
                <div className="flash-word">{word.word}</div>
                {ipa && <div className="flash-ipa ipa">{ipa}</div>}
                <button
                  className={`speak-btn ${speakingKey === 'word' ? 'is-speaking' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    say(word.word, 'word')
                  }}
                  aria-label={`Nghe phát âm từ ${word.word}`}
                >
                  <Icon name="volume" />
                </button>
              </div>
              <div className="flash-hint">
                <Icon name="flip" /> Chạm vào thẻ để xem nghĩa
              </div>
            </div>

            <div className="flash-face flash-back" aria-hidden={!flipped}>
              <div className="flash-top">
                <span className="flash-word-sm">
                  {word.word} {ipa && <span className="ipa">{ipa}</span>}
                </span>
                {type && <span className="chip">{type}</span>}
              </div>
              <div className="flash-body">
                <Md as="div" className="flash-meaning" text={word.meaning} />
                {word.definition && <p className="flash-def">{word.definition}</p>}
                {word.note && (
                  <p className="flash-note">
                    💡 <Md text={word.note} />
                  </p>
                )}
                {word.examples.map((ex, i) => (
                  <div key={i} className="example">
                    {ex.en && (
                      <div className="example-en">
                        <button
                          className={`speak-mini ${speakingKey === `ex${i}` ? 'is-speaking' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            say(ex.en, `ex${i}`)
                          }}
                          aria-label="Nghe câu ví dụ"
                        >
                          <Icon name="volume" />
                        </button>
                        <Html html={highlightHtml(inlineHtml(ex.en), word.word)} />
                      </div>
                    )}
                    {ex.vi && <Md as="div" className={`example-vi ${ex.en ? '' : 'is-solo'}`} text={ex.vi} />}
                  </div>
                ))}
              </div>
              <div className="flash-hint">
                <Icon name="flip" /> Chạm để lật lại
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="session-actions">
        {revealed ? (
          <>
            <p className="rate-hint">Bạn nhớ từ này đến mức nào?</p>
            <div className="rate-row">
              <button className="rate-btn is-again" onClick={() => rate('again')} disabled={!!leaving}>
                Chưa nhớ<small>{intervalText(0)}</small>
              </button>
              <button className="rate-btn is-hard" onClick={() => rate('hard')} disabled={!!leaving}>
                Hơi nhớ<small>{intervalText(previewDays(st, word.id, 'hard'))}</small>
              </button>
              <button className="rate-btn is-known" onClick={() => rate('known')} disabled={!!leaving}>
                Đã thuộc<small>{intervalText(previewDays(st, word.id, 'known'))}</small>
              </button>
            </div>
          </>
        ) : (
          <button className="btn is-primary btn-xl w-full" onClick={flip}>
            <Icon name="flip" /> Lật thẻ
          </button>
        )}
        <p className="kbd-hint">
          Phím tắt: <kbd>Space</kbd> lật thẻ · <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> đánh giá · <kbd>S</kbd> nghe
        </p>
      </div>
    </div>
  )
}
