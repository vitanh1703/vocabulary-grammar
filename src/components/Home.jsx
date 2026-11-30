import { content } from '../lib/data'
import { pct } from '../lib/format'
import { addDays, countByStatus, doneCount, dueWords, getStreak, studiedOn, useNow, useStore } from '../lib/store'
import Icon from './Icon'

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

function greeting(hour) {
  if (hour < 11) return 'Chào buổi sáng'
  if (hour < 14) return 'Chào buổi trưa'
  if (hour < 18) return 'Chào buổi chiều'
  return 'Chào buổi tối'
}

function Stat({ emoji, value, unit, label }) {
  return (
    <div className="stat">
      <div className="stat-emoji" aria-hidden="true">
        {emoji}
      </div>
      <div className="stat-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

/** Trang chủ / Dashboard: thống kê nhanh, chuỗi 7 ngày, lối tắt học tiếp. */
export default function Home() {
  const st = useStore()
  const now = useNow()
  const { vocab, grammar } = content
  const total = vocab.words.length
  const counts = countByStatus(st, vocab.words)
  const due = dueWords(st, vocab.words, now).length
  const gTotal = grammar.questions.length
  const gDone = doneCount(st, grammar.questions)
  const streak = getStreak(st, now)
  const today = studiedOn(st, now)

  const motivation = today
    ? 'Hôm nay bạn đã học rồi, giữ vững phong độ nhé! 🔥'
    : streak
      ? `Học một chút để giữ chuỗi ${streak} ngày nào!`
      : 'Bắt đầu chuỗi ngày học đầu tiên của bạn nào!'

  const week = Array.from({ length: 7 }, (_, i) => {
    const ts = addDays(now, i - 6)
    return { ts, on: studiedOn(st, ts), today: i === 6 }
  })

  return (
    // Điện thoại: 1 cột. Máy tính: lưới 2 cột (xem .home trong App.css)
    <div className="home">
      <section className="home-hero">
        <div className="banner" aria-label="Học tiếng Anh mỗi ngày">
          <div className="banner-emoji" aria-hidden="true">
            📚
          </div>
          <div className="banner-main">HỌC TIẾNG ANH</div>
          <div className="banner-sub">MỖI NGÀY</div>
        </div>
        <p className="greeting">{greeting(new Date(now).getHours())} 👋</p>
        <p className="h-sub text-center">{motivation}</p>
      </section>

      <div className="stats home-stats">
        <Stat emoji="🔥" value={streak} label="Chuỗi ngày" />
        <Stat emoji="⭐" value={counts.known} unit={`/${total}`} label="Từ đã thuộc" />
        <Stat emoji="🧩" value={pct(gDone, gTotal)} unit="%" label="Ngữ pháp" />
      </div>

      <section className="sheet home-cta text-center">
        {due > 0 ? (
          <>
            <p className="cta-text">
              Bạn có <b>{due} từ</b> cần ôn hôm nay
            </p>
            <a className="cta" href="#/review/vocab">
              ÔN TẬP NGAY
            </a>
          </>
        ) : counts.new > 0 ? (
          <>
            <p className="cta-text">
              Còn <b>{counts.new} từ mới</b> đang chờ bạn
            </p>
            <a className="cta" href="#/vocab/all/flashcard">
              HỌC TỪ MỚI
            </a>
          </>
        ) : (
          <>
            <p className="cta-text">{total ? 'Không có từ nào cần ôn lúc này 🎉' : 'Chưa có từ vựng nào, luyện ngữ pháp trước nhé!'}</p>
            <a className="cta is-green" href="#/grammar">
              LUYỆN NGỮ PHÁP
            </a>
          </>
        )}
      </section>

      <section className="sheet home-week">
        <div className="row-between">
          <h2 className="sheet-title">7 ngày gần đây</h2>
          <span className={`chip ${today ? 'is-on' : ''}`}>{today ? 'Hôm nay ✓' : 'Hôm nay chưa học'}</span>
        </div>
        <div className="week mt-3">
          {week.map((d) => (
            <div key={d.ts} className={`day ${d.on ? 'is-on' : ''} ${d.today ? 'is-today' : ''}`}>
              <span className="day-dot">{d.on && <Icon name="check" />}</span>
              <span>{d.today ? 'Nay' : WEEKDAYS[new Date(d.ts).getDay()]}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid-2 home-tiles">
        <a className="tile" href="#/vocab">
          <span className="tile-icon is-blue">
            <Icon name="cards" />
          </span>
          <span className="tile-title">Từ vựng</span>
          <span className="tile-meta">
            {counts.known}/{total} đã thuộc
          </span>
          <span className="bar">
            <span style={{ width: `${pct(counts.known, total)}%` }} />
          </span>
        </a>
        <a className="tile" href="#/grammar">
          <span className="tile-icon is-gold">
            <Icon name="book" />
          </span>
          <span className="tile-title">Ngữ pháp</span>
          <span className="tile-meta">
            {gDone}/{gTotal} câu đúng
          </span>
          <span className="bar is-gold">
            <span style={{ width: `${pct(gDone, gTotal)}%` }} />
          </span>
        </a>
      </div>
    </div>
  )
}
