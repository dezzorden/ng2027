import { RouteLink } from '../lib/router.js';
import { usePages } from '../hooks/useStore.js';
import { svgToDataUrl } from '../lib/svg.js';
import Elephant, { LOOKS } from '../components/Elephant.jsx';

const SHELVES = [
  { id: 'trees', title: 'Новогодние ёлки', accent: '#a5d6b5' },
  { id: 'ornaments', title: 'Ёлочные игрушки', accent: '#f4c95d' },
  { id: 'elephants', title: 'Праздничные слоники', accent: '#f2aabd' },
  { id: 'friends', title: 'Зимние друзья', accent: '#9ed8ec' },
  { id: 'cozy', title: 'Подарки и зимний уют', accent: '#f6bd92' },
  { id: 'patterns', title: 'Зимние узоры', accent: '#cbbdef' },
  { id: 'uploaded', title: 'Добавленные картинки', accent: '#adc9ee' },
  { id: 'simple', title: 'Простые раскраски', accent: '#c2dba3' },
];

export default function HomePage() {
  const pages = usePages();
  const shelves = SHELVES.map((shelf) => ({
    ...shelf,
    pages: pages?.filter((page) => (page.theme ?? 'uploaded') === shelf.id),
  }));

  return (
    <section className="page">
      <div className="hero hero-scene">
        <Elephant pose="wave" look={LOOKS[0]} className="hero-elephant left" />
        <Elephant pose="paint" scarf="#f4a261" look={LOOKS[1]} className="hero-elephant right" />
        <h1>Выбери картинку и раскрась её!</h1>
        <p>Нажимай на области картинки — они зальются выбранным цветом. Готовую работу можно подписать и сохранить в галерею.</p>
      </div>

      {!pages ? (
        <div className="loading">Загружаем картинки…</div>
      ) : (
        <div className="coloring-album">
          {shelves.filter((shelf) => shelf.pages.length > 0).map((shelf) => (
            <section key={shelf.id} className="album-shelf" aria-labelledby={`album-${shelf.id}`} style={{ '--shelf-accent': shelf.accent }}>
              <h2 id={`album-${shelf.id}`}>{shelf.title}</h2>
              <div className="album-sheets">
                {shelf.pages.map((page) => (
                  <RouteLink key={page.id} to={`/color/${encodeURIComponent(page.id)}`} className="album-sheet">
                    <div className="album-preview">
                      <img src={page.svgUrl || svgToDataUrl(page.svg)} alt="" loading="lazy" decoding="async" />
                    </div>
                    <div className="album-caption">
                      <span>{page.title}</span>
                      <span className="album-arrow" aria-hidden="true">→</span>
                    </div>
                  </RouteLink>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
