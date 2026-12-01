import { usePages } from '../hooks/useStore.js';
import { svgToDataUrl } from '../lib/svg.js';

export default function HomePage() {
  const pages = usePages();

  return (
    <section className="page">
      <div className="hero">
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
          <a href="#/upload" className="card add-card">
            <span className="add-plus">＋</span>
            <span>Добавить свою SVG-картинку</span>
          </a>
        </div>
      )}
    </section>
  );
}
