import { pct, topicAvatar } from '../lib/format'
import Icon from './Icon'

/** Một dòng chủ đề / bộ thẻ trong danh sách. Không có `href` (bộ thẻ trống) thì hiện mờ, không bấm được. */
export default function TopicItem({ href, topic, meta, done, total, gold = false }) {
  const Tag = href ? 'a' : 'div'
  return (
    <Tag className={`item ${href ? '' : 'is-empty'}`} href={href || undefined} aria-disabled={href ? undefined : true}>
      <span className={`avatar ${gold ? 'is-gold' : ''}`} aria-hidden="true">
        {topicAvatar(topic)}
      </span>
      <span className="item-main">
        <span className="item-title">{topic.title}</span>
        {topic.description && <span className="item-desc">{topic.description}</span>}
        <span className="item-meta">{meta}</span>
        {href && (
          <span className={`bar ${gold ? 'is-gold' : ''}`}>
            <span style={{ width: `${pct(done, total)}%` }} />
          </span>
        )}
      </span>
      {href && (
        <span className="chev">
          <Icon name="chevron" />
        </span>
      )}
    </Tag>
  )
}
