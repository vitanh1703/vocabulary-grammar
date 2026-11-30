import { content } from '../lib/data'
import { countByStatus, dueWords, useStore } from '../lib/store'
import TopicItem from './TopicItem'

/** Danh sách chủ đề từ vựng. */
export default function VocabTopics() {
  const st = useStore()
  const { vocab } = content
  const all = { id: 'all', icon: '🌟', title: 'Tất cả từ vựng', description: 'Học lần lượt mọi chủ đề', words: vocab.words }

  return (
    <>
      <header className="page-head">
        <h1 className="h-title">Học từ vựng</h1>
        <p className="h-sub">Chọn một chủ đề, lật thẻ và tự đánh giá mức độ nhớ.</p>
      </header>
      <div className="list mt-4">
        {[all, ...vocab.topics].map((topic) => {
          const n = topic.words.length
          const c = countByStatus(st, topic.words)
          const due = dueWords(st, topic.words).length
          return (
            <TopicItem
              key={topic.id}
              href={`#/vocab/${topic.id}`}
              topic={topic}
              done={c.known}
              total={n}
              meta={
                <>
                  {n} từ · {c.known} đã thuộc
                  {due > 0 ? <span className="text-due"> · {due} cần ôn</span> : c.new > 0 ? ` · ${c.new} mới` : ''}
                </>
              }
            />
          )
        })}
      </div>
    </>
  )
}
