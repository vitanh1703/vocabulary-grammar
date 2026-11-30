import { useState } from 'react'
import { content } from '../lib/data'
import { countByStatus, dueWords, useNow, useStore } from '../lib/store'
import Empty from './Empty'
import Icon from './Icon'
import TopicItem from './TopicItem'

const openState = {} // nhớ nhóm nào đang mở/đóng khi quay lại màn hình (mặc định: mở)

function deckMeta(st, deck, now) {
  const n = deck.words.length
  const subs = deck.subtopics?.length || 0
  const prefix = subs ? `${subs} chủ đề · ` : ''
  if (!n) return `${prefix}Chưa có từ`
  const c = countByStatus(st, deck.words)
  const due = dueWords(st, deck.words, now).length
  return (
    <>
      {prefix}
      {n} từ · {c.known} đã thuộc
      {due > 0 ? <span className="text-due"> · {due} cần ôn</span> : c.new > 0 ? ` · ${c.new} mới` : ''}
    </>
  )
}

function DeckItem({ deck, st, now, fallbackIcon = '' }) {
  // Mở được khi có từ, hoặc có chủ đề con (để xem danh sách chủ đề)
  const openable = deck.words.length > 0 || deck.subtopics?.length > 0
  return (
    <TopicItem
      href={openable ? `#/vocab/${deck.id}` : null}
      topic={deck.icon || !fallbackIcon ? deck : { ...deck, icon: fallbackIcon }}
      done={countByStatus(st, deck.words).known}
      total={deck.words.length}
      meta={deckMeta(st, deck, now)}
    />
  )
}

/** Từ vựng theo cây: Nhóm → Bộ thẻ. */
export default function VocabTopics() {
  const st = useStore()
  const now = useNow()
  const [open, setOpen] = useState(openState)
  const { vocab } = content

  const toggle = (id, value) => {
    openState[id] = value
    setOpen({ ...openState })
  }

  return (
    <>
      <header className="page-head">
        <h1 className="h-title">Học từ vựng</h1>
        <p className="h-sub">Chọn một bộ thẻ, lật thẻ và tự đánh giá mức độ nhớ.</p>
      </header>

      {vocab.categories.length === 0 && (
        <Empty emoji="📭" title="Chưa có từ vựng nào" text="Thêm file Markdown vào thư mục data/vocab (xem README)." />
      )}

      {vocab.words.length > 0 && (
        <div className="list mt-4">
          <DeckItem
            deck={{ id: 'all', icon: '🌟', title: 'Tất cả từ vựng', description: 'Học lần lượt mọi bộ thẻ', words: vocab.words }}
            st={st}
            now={now}
          />
        </div>
      )}

      {vocab.categories.map((cat) => {
        const isOpen = open[cat.id] ?? true
        const filled = cat.decks.filter((d) => d.words.length).length
        return (
          <details
            key={cat.id}
            className="category"
            open={isOpen}
            onToggle={(e) => {
              if (e.currentTarget.open !== isOpen) toggle(cat.id, e.currentTarget.open)
            }}
          >
            <summary className="category-head">
              <span className="avatar" aria-hidden="true">
                {cat.icon || cat.title.charAt(0).toUpperCase()}
              </span>
              <span className="item-main">
                <span className="category-title">{cat.title}</span>
                <span className="item-meta">
                  {cat.decks.length} bộ thẻ · {cat.words.length ? `${cat.words.length} từ` : 'chưa có từ'}
                  {filled > 0 && filled < cat.decks.length ? ` · ${filled} bộ đã có từ` : ''}
                </span>
              </span>
              <span className="chev">
                <Icon name="chevron" />
              </span>
            </summary>
            <div className="category-body">
              {cat.description && <p className="h-sub category-desc">{cat.description}</p>}
              {cat.words.length > 0 && cat.decks.length > 1 && (
                <a className="btn is-ghost btn-sm category-all" href={`#/vocab/${cat.id}`}>
                  <Icon name="cards" /> Học cả nhóm ({cat.words.length} từ)
                </a>
              )}
              <div className="list">
                {cat.decks.map((deck) => (
                  <DeckItem key={deck.id} deck={deck} st={st} now={now} fallbackIcon={cat.icon} />
                ))}
              </div>
            </div>
          </details>
        )
      })}
    </>
  )
}
