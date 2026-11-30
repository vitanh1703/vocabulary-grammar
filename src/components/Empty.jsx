export default function Empty({ emoji = '📭', title, text, href, linkText = 'Quay lại' }) {
  return (
    <div className="empty sheet">
      <div className="empty-emoji" aria-hidden="true">
        {emoji}
      </div>
      <h2 className="empty-title">{title}</h2>
      {text && <p className="h-sub">{text}</p>}
      {href && (
        <a className="btn is-primary mt-4" href={href}>
          {linkText}
        </a>
      )}
    </div>
  )
}
