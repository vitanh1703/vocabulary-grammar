import { content } from '../lib/data'
import { pct } from '../lib/format'
import { doneCount, useStore } from '../lib/store'
import TopicItem from './TopicItem'

/** Danh sách chủ đề ngữ pháp + tiến độ hoàn thành. */
export default function GrammarTopics() {
  const st = useStore()
  const { grammar } = content
  const total = grammar.questions.length
  const done = doneCount(st, grammar.questions)
  const all = {
    id: 'all',
    icon: '🎯',
    title: 'Luyện tổng hợp',
    description: 'Tất cả câu hỏi của mọi chủ đề',
    questions: grammar.questions,
  }

  return (
    <>
      <header className="page-head">
        <h1 className="h-title">Luyện ngữ pháp</h1>
        <p className="h-sub">Trả lời từng câu, xem ngay giải thích vì sao đúng hay sai.</p>
      </header>

      <section className="sheet mt-4">
        <div className="row-between">
          <span className="sheet-title">Tiến độ hoàn thành</span>
          <b className="big-pct">{pct(done, total)}%</b>
        </div>
        <div className="bar is-gold bar-lg mt-2">
          <span style={{ width: `${pct(done, total)}%` }} />
        </div>
        <p className="h-sub mt-2">
          Đã trả lời đúng {done}/{total} câu.
        </p>
      </section>

      <div className="list mt-4">
        {[all, ...grammar.topics].map((topic) => {
          const n = topic.questions.length
          const d = doneCount(st, topic.questions)
          return (
            <TopicItem
              key={topic.id}
              href={`#/grammar/${topic.id}`}
              topic={topic}
              done={d}
              total={n}
              gold
              meta={`${n} câu · đúng ${d}/${n}`}
            />
          )
        })}
      </div>
    </>
  )
}
