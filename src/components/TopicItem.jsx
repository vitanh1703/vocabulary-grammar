import { pct, topicAvatar } from '../lib/format'
import Icon from './Icon'

/** Một dòng chủ đề trong danh sách (từ vựng hoặc ngữ pháp). */
export default function TopicItem({ href, topic, meta, done, total, gold = false }) {
  return (
    <a className="item" href={href}>
      <span className={`avatar ${gold ? 'is-gold' : ''}`} aria-hidden="true">
        {topicAvatar(topic)}
      </span>
      <span className="item-main">
        <span className="item-title">{topic.title}</span>
        {topic.description && <span className="item-desc">{topic.description}</span>}
        <span className="item-meta">{meta}</span>
        <span className={`bar ${gold ? 'is-gold' : ''}`}>
          <span style={{ width: `${pct(done, total)}%` }} />
        </span>
      </span>
      <span className="chev">
        <Icon name="chevron" />
      </span>
    </a>
  )
}
