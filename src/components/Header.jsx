const LINKS = [
  { href: '/', label: 'Картинки', match: (r) => r === '/' || r.startsWith('/color') },
  { href: '/gallery', label: 'Галерея', match: (r) => r === '/gallery' },
  { href: '/upload', label: 'Загрузка', match: (r) => r === '/upload' },
];

export default function Header({ route }) {
  return (
    <header className="header">
      <a href="#/" className="logo">
        <span className="logo-icon" aria-hidden>🎄</span>
        <span>Новогодняя раскраска</span>
      </a>
      <nav className="nav">
        {LINKS.map((l) => (
          <a key={l.href} href={`#${l.href}`} className={`nav-link ${l.match(route) ? 'active' : ''}`}>
            {l.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
