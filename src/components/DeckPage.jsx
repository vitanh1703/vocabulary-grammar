import { content } from '../lib/data'
import { pct } from '../lib/format'
import { canChoose } from '../lib/practice'
import { countByStatus, dueWords, useNow, useStore } from '../lib/store'
import Icon from './Icon'
import TopicItem from './TopicItem'

const MODES = [
  { mode: 'flashcard', icon: 'cards', title: 'Flashcard', desc: 'Lật thẻ, tự đánh giá mức nhớ' },
  { mode: 'quiz', icon: 'quiz', title: 'Trắc nghiệm', desc: 'Xem từ, chọn nghĩa đúng' },
  { mode: 'reverse', icon: 'swap', title: 'Trắc nghiệm đảo', desc: 'Xem nghĩa, chọn từ tiếng Anh' },
  { mode: 'guess', icon: 'keyboard', title: 'Đoán từ', desc: 'Xem nghĩa, gõ từ tiếng Anh' },
  { mode: 'review', icon: 'review', title: 'Lặp lại', desc: 'Ôn các từ đã đến hạn' },
]

function childMeta(st, child) {
  const total = child.words.length
  if (!total) return child.subtopics?.length ? `${child.subtopics.length} chủ đề · chưa có từ` : 'Chưa có từ'
  const known = countByStatus(st, child.words).known
  return `${known}/${total} thẻ · ${pct(known, total)}%`
}

/** Trang một nhóm / bộ thẻ / chủ đề: tiến độ, 5 chế độ học, danh sách bộ thẻ hoặc chủ đề con. */
export default function DeckPage({ scope }) {
  const st = useStore()
  const now = useNow()
  const n = scope.words.length
  const known = countByStatus(st, scope.words).known
  const due = dueWords(st, scope.words, now).length
  const choiceOk = canChoose(scope.words, content.vocab.words)

  const modeState = (mode) => {
    if (!n) return { disabled: true, desc: 'Chưa có từ' }
    if (mode === 'review') return due ? { desc: `${due} từ đến hạn ôn` } : { disabled: true, desc: 'Chưa có từ đến hạn' }
    if ((mode === 'quiz' || mode === 'reverse') && !choiceOk) return { disabled: true, desc: 'Cần ít nhất 2 từ' }
    return {}
  }

  return (
    <>
      <a className="back-link" href={scope.backHref}>
        <Icon name="back" /> {scope.kind === 'subtopic' ? scope.parentTitle : 'Từ vựng'}
      </a>

      <header className="sheet deck-head mt-2">
        <span className="avatar avatar-lg" aria-hidden="true">
          {scope.icon || scope.title.charAt(0).toUpperCase()}
        </span>
        <div className="item-main">
          <h1 className="deck-title">{scope.title}</h1>
          {scope.description && <p className="h-sub">{scope.description}</p>}
          <p className="item-meta mt-1">
            {n ? (
              <>
                {n} từ · {known} đã thuộc ({pct(known, n)}%)
                {due > 0 && <span className="text-due"> · {due} cần ôn</span>}
              </>
            ) : (
              'Chưa có từ'
            )}
          </p>
          {n > 0 && (
            <span className="bar mt-2">
              <span style={{ width: `${pct(known, n)}%` }} />
            </span>
          )}
        </div>
      </header>

      <section className="modes mt-4" aria-label="Chế độ học">
        {MODES.map((m) => {
          const { disabled, desc } = modeState(m.mode)
          const Tag = disabled ? 'div' : 'a'
          return (
            <Tag
              key={m.mode}
              className={`mode ${disabled ? 'is-disabled' : ''}`}
              href={disabled ? undefined : `#/vocab/${scope.id}/${m.mode}`}
              aria-disabled={disabled || undefined}
            >
              <span className={`mode-icon is-${m.mode}`}>
                <Icon name={m.icon} />
              </span>
              <span className="mode-title">{m.title}</span>
              <span className="mode-desc">{desc || m.desc}</span>
            </Tag>
          )
        })}
      </section>

      {!n && !scope.children.length && (
        <p className="empty-inline mt-4">Chưa có từ. Thêm từ vào file Markdown của mục này trong data/vocab (xem README).</p>
      )}

      {scope.children.length > 0 && (
        <section className="mt-6">
          <h2 className="section-label">
            {scope.childLabel} ({scope.children.length})
          </h2>
          <div className="list mt-2">
            {scope.children.map((child) => {
              const clickable = child.words.length > 0 || child.subtopics?.length > 0
              return (
                <TopicItem
                  key={child.id}
                  href={clickable ? `#/vocab/${child.id}` : null}
                  topic={child.icon ? child : { ...child, icon: scope.icon }}
                  done={countByStatus(st, child.words).known}
                  total={child.words.length}
                  meta={childMeta(st, child)}
                />
              )
            })}
          </div>
        </section>
      )}
    </>
  )
}
