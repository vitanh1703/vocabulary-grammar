import { pct } from '../lib/format'
import Icon from './Icon'

/** Đầu màn hình học tập trung: nút thoát, thanh tiến trình, bộ đếm. */
export default function SessionHeader({ backHref, title, done, total, counter, variant = '' }) {
  return (
    <>
      <div className="session-head">
        <a className="icon-btn" href={backHref} aria-label="Thoát">
          <Icon name="x" />
        </a>
        <div
          className={`bar bar-session ${variant}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          aria-label="Tiến trình"
        >
          <span style={{ width: `${pct(done, total)}%` }} />
        </div>
        <span className="session-count" aria-live="polite">
          {counter}
        </span>
      </div>
      <p className="session-title">{title}</p>
    </>
  )
}
