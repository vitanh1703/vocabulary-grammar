import { useState } from 'react'
import { content } from '../lib/data'
import { STATUS, formatDay, ipaFor, typeLabel } from '../lib/format'
import { useSpeaker } from '../lib/speech'
import { countByStatus, dueWords, nextDue, useNow, useStore, wordsByStatus, wrongQuestions } from '../lib/store'
import Icon from './Icon'
import { Md } from './Md'

const FILTERS = ['again', 'hard', 'known']
const EMPTY_TEXT = {
  again: 'Chưa có từ nào ở mức “Chưa nhớ”.',
  hard: 'Chưa có từ nào ở mức “Hơi nhớ”.',
  known: 'Chưa có từ nào “Đã thuộc”. Học thêm nhé!',
}
let lastFilter = 'again' // nhớ tab đang chọn khi quay lại màn hình

function WordRow({ word, accent, speaking, onSpeak }) {
  const ipa = ipaFor(word, accent)
  const type = typeLabel(word.type)
  return (
    <details className="word-row">
      <summary>
        <button
          className={`speak-mini ${speaking ? 'is-speaking' : ''}`}
          onClick={(e) => {
            e.preventDefault() // không mở/đóng <details>
            onSpeak()
          }}
          aria-label={`Nghe ${word.word}`}
        >
          <Icon name="volume" />
        </button>
        <span className="word-row-main">
          <span className="word-row-top">
            <b>{word.word}</b>
            {ipa && <span className="ipa">{ipa}</span>}
          </span>
          <Md className="word-row-mean" text={word.meaning} />
        </span>
        <span className="chev">
          <Icon name="chevron" />
        </span>
      </summary>
      <div className="word-row-body">
        {type && <span className="chip">{type}</span>}
        {word.definition && <p className="reveal-def">{word.definition}</p>}
        {word.note && (
          <p className="flash-note">
            💡 <Md text={word.note} />
          </p>
        )}
        {word.examples.map((ex, i) => (
          <div key={i} className="example">
            {ex.en && <Md as="div" className="example-en" text={ex.en} />}
            {ex.vi && <Md as="div" className="example-vi is-solo" text={ex.vi} />}
          </div>
        ))}
      </div>
    </details>
  )
}

/** Ôn tập: từ đến hạn (SRS), câu ngữ pháp làm sai, danh sách từ theo mức độ nhớ. */
export default function Review() {
  const st = useStore()
  const [filter, setFilter] = useState(lastFilter)
  const { say, speakingKey } = useSpeaker()
  const now = useNow()
  const { vocab, grammar } = content
  const due = dueWords(st, vocab.words, now)
  const wrong = wrongQuestions(st, grammar.questions)
  const counts = countByStatus(st, vocab.words)
  const next = nextDue(st, vocab.words, now)
  const list = wordsByStatus(st, vocab.words, filter)

  const choose = (f) => {
    lastFilter = f
    setFilter(f)
  }

  return (
    <>
      <header className="page-head">
        <h1 className="h-title">Ôn tập</h1>
        <p className="h-sub">Ôn đúng lúc sắp quên để nhớ lâu hơn.</p>
      </header>

      {/* Điện thoại: xếp dọc. Máy tính: cột tóm tắt bên trái (dính khi cuộn) + danh sách từ bên phải */}
      <div className="review-layout mt-4">
        <div className="review-side">
          <section className="sheet text-center">
            <div className="big-num">{due.length}</div>
            <p className="sheet-title">từ đến hạn ôn hôm nay</p>
            {due.length > 0 ? (
              <a className="cta mt-3" href="#/review/vocab">
                ÔN TẬP NGAY
              </a>
            ) : (
              <p className="h-sub mt-2">
                {next ? (
                  <>
                    Tuyệt vời! Lượt ôn tiếp theo: <b>{formatDay(next.ts, now)}</b> ({next.count} từ).
                  </>
                ) : (
                  'Hãy học vài từ mới để có lịch ôn tập nhé.'
                )}
              </p>
            )}
          </section>

          <section className="sheet">
            <div className="row-between gap-3">
              <span className="avatar is-gold" aria-hidden="true">
                🧩
              </span>
              <span className="item-main">
                <span className="item-title">Câu ngữ pháp làm sai</span>
                <span className="item-meta">
                  {wrong.length ? `${wrong.length} câu cần làm lại` : 'Không có câu nào, giỏi lắm!'}
                </span>
              </span>
              {wrong.length > 0 && (
                <a className="btn is-gold btn-sm" href="#/review/grammar">
                  Làm lại
                </a>
              )}
            </div>
          </section>
        </div>

        <section className="review-words">
          <h2 className="section-label">Danh sách theo mức độ nhớ</h2>
          <div className="seg mt-2" role="tablist" aria-label="Lọc theo mức độ nhớ">
            {FILTERS.map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={f === filter}
                className={f === filter ? 'is-active' : ''}
                onClick={() => choose(f)}
              >
                {STATUS[f].label} <span className="seg-count">{counts[f]}</span>
              </button>
            ))}
          </div>

          <div className="mt-3">
            {list.length ? (
              <>
                <a className="btn is-ghost w-full" href={`#/review/vocab/${filter}`}>
                  <Icon name="cards" /> Ôn {list.length} từ này bằng thẻ
                </a>
                <div className="word-list mt-3">
                  {list.map((w) => (
                    <WordRow
                      key={w.id}
                      word={w}
                      accent={st.settings.accent}
                      speaking={speakingKey === w.id}
                      onSpeak={() => say(w.word, w.id)}
                    />
                  ))}
                </div>
              </>
            ) : (
              <p className="empty-inline">{EMPTY_TEXT[filter]}</p>
            )}
          </div>
        </section>
      </div>
    </>
  )
}
