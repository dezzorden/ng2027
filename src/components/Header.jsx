const LINKS = [
  { href: '/', label: 'Картинки', match: (r) => r === '/' || r.startsWith('/color') },
  { href: '/snowflake', label: 'Снежинки', match: (r) => r.startsWith('/snowflake') },
  { href: '/gallery', label: 'Галерея', match: (r) => r.startsWith('/gallery') },
];

import brandLogo from '../assets/webtech-logo.svg';
import { SNOWFALL_PATH } from '../lib/router.js';

export default function Header({ route }) {
  return (
    <header className="header">
      <a href="#/" className="logo">
        <img src={brandLogo} alt="WebTech Department" className="logo-brand" />
        <span className="logo-sep" aria-hidden />
        {/* пасхалка: ёлочка открывает ярмарку */}
        <span
          className="logo-icon"
          role="button"
          tabIndex={0}
          aria-label="Секрет"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            window.dispatchEvent(new Event('open-fair'));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              window.dispatchEvent(new Event('open-fair'));
            }
          }}
        >
          🎄
        </span>
        <span>{route.startsWith('/snowflake') ? 'Новогодние снежинки' : route.startsWith('/gallery') ? 'Новогодняя галерея' : 'Новогодняя раскраска'}</span>
      </a>
      <nav className="nav">
        {LINKS.map((l) => (
          <a key={l.href} href={`#${l.href}`} className={`nav-link ${l.match(route) ? 'active' : ''}`}>
            {l.label}
          </a>
        ))}
      </nav>
      <a className="snow-toggle" href={`#${SNOWFALL_PATH}`} title="Хоровод слоников и снегопад из снежинок">
        ❄️<span>Мой снегопад</span>
      </a>
    </header>
  );
}
