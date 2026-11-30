import Icon from './Icon'

const ITEMS = [
  { tab: 'home', href: '#/home', icon: 'home', label: 'Trang chủ' },
  { tab: 'vocab', href: '#/vocab', icon: 'cards', label: 'Từ vựng' },
  { tab: 'grammar', href: '#/grammar', icon: 'book', label: 'Ngữ pháp' },
  { tab: 'review', href: '#/review', icon: 'review', label: 'Ôn tập' },
  { tab: 'settings', href: '#/settings', icon: 'settings', label: 'Cài đặt' },
]

export default function BottomNav({ active, reviewCount }) {
  return (
    <nav className="bottom-nav" aria-label="Điều hướng chính">
      {ITEMS.map((item) => (
        <a
          key={item.tab}
          className={`nav-item ${active === item.tab ? 'is-active' : ''}`}
          href={item.href}
          aria-current={active === item.tab ? 'page' : undefined}
        >
          <Icon name={item.icon} />
          <span>{item.label}</span>
          {item.tab === 'review' && reviewCount > 0 && (
            <span className="nav-badge" aria-label={`${reviewCount} từ cần ôn`}>
              {reviewCount > 99 ? '99+' : reviewCount}
            </span>
          )}
        </a>
      ))}
    </nav>
  )
}
