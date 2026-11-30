import Icon from './Icon'

export default function TopBar({ streak, studiedToday, mode, onToggleTheme }) {
  const dark = mode === 'dark'
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <a className="brand" href="#/home" aria-label="Về trang chủ">
          <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" width="36" height="36" />
          <span>Học Tiếng Anh</span>
        </a>
        <div className="topbar-actions">
          <a
            className={`pill ${studiedToday ? '' : 'is-cold'}`}
            href="#/home"
            title={studiedToday ? `Chuỗi ${streak} ngày học liên tiếp` : 'Hôm nay bạn chưa học'}
            aria-label={`Chuỗi ${streak} ngày học${studiedToday ? '' : ', hôm nay chưa học'}`}
          >
            <span className="pill-emoji" aria-hidden="true">
              🔥
            </span>
            <b>{streak}</b>
          </a>
          <button
            className="round-btn"
            onClick={onToggleTheme}
            aria-label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          >
            <Icon name={dark ? 'sun' : 'moon'} />
          </button>
        </div>
      </div>
    </header>
  )
}
