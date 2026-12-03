const LINKS = [
  { href: '/', label: 'Картинки', match: (r) => r === '/' || r.startsWith('/color') },
  { href: '/snowflake', label: 'Снежинки', match: (r) => r.startsWith('/snowflake') },
  { href: '/gallery', label: 'Галерея', match: (r) => r.startsWith('/gallery') },
];

import { useGallery } from '../hooks/useStore.js';
import brandLogo from '../assets/webtech-logo.svg';
import { toast } from './Toasts.jsx';

export default function Header({ route, mySnow, onToggleMySnow }) {
  const gallery = useGallery();
  const hasFlakes = (gallery || []).some((i) => i.kind === 'snowflake');

  const toggle = () => {
    if (!mySnow && gallery && !hasFlakes) {
      toast('Сначала вырежи и сохрани снежинку ❄️');
      return;
    }
    onToggleMySnow();
    toast(mySnow ? 'Твои снежинки больше не падают' : 'Теперь падают твои снежинки ❄️');
  };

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
        <span>Новогодняя раскраска</span>
      </a>
      <nav className="nav">
        {LINKS.map((l) => (
          <a key={l.href} href={`#${l.href}`} className={`nav-link ${l.match(route) ? 'active' : ''}`}>
            {l.label}
          </a>
        ))}
      </nav>
      <button
        className={`snow-toggle ${mySnow ? 'active' : ''}`}
        onClick={toggle}
        aria-pressed={mySnow}
        title={mySnow ? 'Выключить падение моих снежинок' : 'Включить падение моих снежинок из галереи'}
      >
        ❄️<span>Мой снегопад</span>
      </button>
    </header>
  );
}
