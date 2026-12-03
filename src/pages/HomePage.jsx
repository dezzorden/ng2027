import { usePages } from '../hooks/useStore.js';
import { svgToDataUrl } from '../lib/svg.js';
import Elephant, { LOOKS } from '../components/Elephant.jsx';

export default function HomePage() {
  const pages = usePages();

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
        <div className="cards">
          {pages.map((p) => (
            <a key={p.id} href={`#/color/${encodeURIComponent(p.id)}`} className="card pick-card">
              <div className="thumb">
                <img src={svgToDataUrl(p.svg)} alt={p.title} loading="lazy" />
              </div>
              <div className="card-body">
                <span className="card-title">{p.title}</span>
                {!p.builtin && <span className="badge">загружена</span>}
              </div>
              <span className="card-cta">Раскрасить →</span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
