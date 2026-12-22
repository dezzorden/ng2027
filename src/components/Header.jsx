const LINKS = [
  { href: '/', label: 'Картинки', match: (r) => r === '/' || r.startsWith('/color') },
  { href: '/snowflake', label: 'Снежинки', match: (r) => r.startsWith('/snowflake') },
  { href: '/gallery', label: 'Галерея', match: (r) => r.startsWith('/gallery') },
];

import brandLogo from '../assets/webtech-logo.svg';
import { RouteLink, SNOWFALL_PATH } from '../lib/router.js';
import { unlock } from '../lib/secrets.js';
import QuickBar from './QuickBar.jsx';

const openFair = (e) => {
  e.preventDefault();
  e.stopPropagation();
  window.dispatchEvent(new Event('open-fair'));
};
/** Пасхалка: ёлочка в шапке тоже открывает ярмарку. */
const treeFair = (e) => {
  openFair(e);
  unlock('logo-tree');
};

export default function Header({ route }) {
  return (
    <header className="header">
      <RouteLink to="/" className="logo">
        {/* логотип WebTech ведёт на ярмарку, а не на главную */}
        <img src={brandLogo} alt="WebTech Department" className="logo-brand" title="Ярмарка WebTech" onClick={openFair} />
        <span className="logo-sep" aria-hidden />
        {/* пасхалка: ёлочка открывает ярмарку */}
        <span
          className="logo-icon"
          role="button"
          tabIndex={0}
          aria-label="Секрет"
          onClick={treeFair}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') treeFair(e);
          }}
        >
          🎄
        </span>
        <span>{route.startsWith('/snowflake') ? 'Новогодние снежинки' : route.startsWith('/gallery') ? 'Новогодняя галерея' : 'Новогодняя раскраска'}</span>
      </RouteLink>
      <nav className="nav">
        {LINKS.map((l) => (
          <RouteLink key={l.href} to={l.href} className={`nav-link ${l.match(route) ? 'active' : ''}`}>
            {l.label}
          </RouteLink>
        ))}
      </nav>
      <div className="header-right">
        <QuickBar />
        <RouteLink className="snow-toggle" to={SNOWFALL_PATH} title="Хоровод слоников и снегопад из снежинок">
          ❄️<span>Мой снегопад</span>
        </RouteLink>
      </div>
    </header>
  );
}
