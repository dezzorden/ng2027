import { useEffect, useMemo, useRef, useState } from 'react';
import { useGallery } from '../hooks/useStore.js';
import { galleryDb } from '../lib/db.js';
import { downloadDataUrl, safeFileName, svgToDataUrl, svgToPng } from '../lib/svg.js';
import { toast } from '../components/Toasts.jsx';
import { createPortal } from 'react-dom';

const fmtDate = (ts) =>
  new Date(ts).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export default function GalleryPage() {
  const items = useGallery();
  const [openId, setOpenId] = useState(null);
  const urls = useMemo(() => new Map((items || []).map((i) => [i.id, svgToDataUrl(i.svg)])), [items]);

  if (!items) return <div className="page loading">Загружаем галерею…</div>;

  const openIndex = items.findIndex((i) => i.id === openId);

  return (
    <section className="page">
      <div className="hero">
        <h1>Галерея работ</h1>
        <p>{items.length ? `Сохранено работ: ${items.length}. Нажми на рисунок, чтобы открыть его на весь экран.` : ''}</p>
      </div>

      {!items.length ? (
        <div className="empty">
          <div className="empty-icon">🖼️</div>
          <h2>Здесь пока пусто</h2>
          <p>Раскрась картинку и сохрани её — она появится в галерее.</p>
          <a className="btn primary" href="#/">Выбрать картинку</a>
        </div>
      ) : (
        <div className="cards gallery">
          {items.map((item) => (
            <button key={item.id} className="card gallery-card" onClick={() => setOpenId(item.id)}>
              <div className="thumb">
                <img src={urls.get(item.id)} alt={item.title} loading="lazy" />
              </div>
              <div className="card-body column">
                <span className="card-title">{item.title}</span>
                <span className="card-date">{fmtDate(item.createdAt)}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {openIndex >= 0 && (
        <Viewer
          item={items[openIndex]}
          url={urls.get(items[openIndex].id)}
          hasPrev={openIndex > 0}
          hasNext={openIndex < items.length - 1}
          onPrev={() => setOpenId(items[openIndex - 1].id)}
          onNext={() => setOpenId(items[openIndex + 1].id)}
          onClose={() => setOpenId(null)}
          onDelete={async () => {
            if (!window.confirm(`Удалить «${items[openIndex].title}»?`)) return;
            const neighbour = items[openIndex + 1] || items[openIndex - 1];
            await galleryDb.remove(items[openIndex].id);
            setOpenId(neighbour ? neighbour.id : null);
            toast('Работа удалена');
          }}
        />
      )}
    </section>
  );
}

function Viewer({ item, url, hasPrev, hasNext, onPrev, onNext, onClose, onDelete }) {
  const ref = useRef(null);
  const [isFs, setIsFs] = useState(false);
  const handlers = useRef({});
  handlers.current = { hasPrev, hasNext, onPrev, onNext, onClose };

  useEffect(() => {
    const onKey = (e) => {
      const h = handlers.current;
      if (e.key === 'Escape' && !document.fullscreenElement) h.onClose();
      if (e.key === 'ArrowLeft' && h.hasPrev) h.onPrev();
      if (e.key === 'ArrowRight' && h.hasNext) h.onNext();
    };
    const onFs = () => setIsFs(Boolean(document.fullscreenElement));
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
      document.body.style.overflow = '';
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else ref.current?.requestFullscreen?.().catch(() => toast('Полноэкранный режим недоступен'));
  };

  const download = async () => {
    try {
      const png = await svgToPng(item.svg, item.title);
      downloadDataUrl(png, `${safeFileName(item.title)}.png`);
    } catch (e) {
      console.error(e);
      toast('Не удалось скачать картинку');
    }
  };

  return createPortal(
    <div className="viewer" ref={ref} role="dialog" aria-modal="true" aria-label={item.title}>
      <div className="viewer-top">
        <div className="viewer-caption">
          <h2>{item.title}</h2>
          <span>{item.pageTitle} · {fmtDate(item.createdAt)}</span>
        </div>
        <div className="viewer-actions">
          <button className="btn ghost" onClick={download}>⬇ PNG</button>
          <button className="btn ghost" onClick={toggleFullscreen}>{isFs ? '⤡ Выйти' : '⤢ Весь экран'}</button>
          <button className="btn ghost danger" onClick={onDelete}>🗑</button>
          <button className="icon-btn big" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>
      </div>
      <div className="viewer-stage" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {hasPrev && <button className="nav-arrow left" onClick={onPrev} aria-label="Предыдущая">‹</button>}
        <figure className="viewer-figure">
          <img src={url} alt={item.title} />
          <figcaption>{item.title}</figcaption>
        </figure>
        {hasNext && <button className="nav-arrow right" onClick={onNext} aria-label="Следующая">›</button>}
      </div>
    </div>,
    document.body
  );
}
