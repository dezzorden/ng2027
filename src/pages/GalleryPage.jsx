import { navigate, RouteLink } from '../lib/router.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGallery, useIsAdmin } from '../hooks/useStore.js';
import { galleryDb, isLiked, isMine, toggleLike } from '../lib/db.js';
import { unlock } from '../lib/secrets.js';
import { downloadDataUrl, safeFileName, svgToDataUrl, svgToPng } from '../lib/svg.js';
import { toast } from '../components/Toasts.jsx';
import { printTemplate } from '../lib/snowflakePrint.js';
import { createPortal } from 'react-dom';
import Elephant, { LOOKS } from '../components/Elephant.jsx';

const fmtDate = (ts) =>
  new Date(ts).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

const TABS = [
  { id: 'all', label: 'Все' },
  { id: 'coloring', label: '🎨 Раскраски', kind: 'coloring' },
  { id: 'snowflakes', label: '❄️ Снежинки', kind: 'snowflake' },
];

const EMPTY = {
  all: { text: 'Раскрась картинку или вырежи снежинку и сохрани — работа появится в галерее.', href: '/', cta: 'Выбрать картинку' },
  coloring: { text: 'Раскрась картинку и сохрани её — она появится здесь.', href: '/', cta: 'Выбрать картинку' },
  snowflakes: { text: 'Вырежи снежинку и сохрани её — она появится здесь.', href: '/snowflake', cta: 'Вырезать снежинку' },
};

const kindOf = (item) => item.kind || 'coloring';
const isFlake = (item) => kindOf(item) === 'snowflake';
const thumbStyle = (item) => (isFlake(item) ? { background: item.snowflake?.bg } : undefined);

/** Сердечки: свежие числа после нажатия поверх того, что пришло с сервера. */
function useLikes() {
  const [over, setOver] = useState({});
  const [busy, setBusy] = useState(null);
  const like = async (id) => {
    if (busy) return;
    setBusy(id);
    try {
      const r = await toggleLike(id);
      setOver((o) => ({ ...o, [id]: { likes: r.likes, likesDay: r.likesDay, liked: r.liked } }));
      if (r.liked && !isMine(id)) unlock('like');
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(null);
    }
  };
  const info = (item) => over[item.id] || { likes: item.likes || 0, likesDay: item.likesDay || 0, liked: isLiked(item.id) };
  return { info, like };
}

function LikeButton({ item, likes, big = false }) {
  const { liked, likes: n } = likes.info(item);
  return (
    <button
      type="button"
      className={`like-btn${liked ? ' liked' : ''}${big ? ' big' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        likes.like(item.id);
      }}
      aria-pressed={liked}
      aria-label={liked ? `Убрать сердечко (${n})` : `Поставить сердечко (${n})`}
      title={liked ? 'Убрать сердечко' : 'Нравится!'}
    >
      <span aria-hidden>{liked ? '❤️' : '🤍'}</span>
      {n > 0 && <b>{n}</b>}
    </button>
  );
}

export default function GalleryPage({ tab: tabId = 'all' }) {
  const all = useGallery();
  const [openId, setOpenId] = useState(null);
  const urls = useMemo(() => new Map((all || []).map((i) => [i.id, svgToDataUrl(i.svg)])), [all]);
  const likes = useLikes();

  if (!all) return <div className="page loading">Загружаем галерею…</div>;

  // «Работа дня» — больше всего сердечек за последние сутки (при равенстве — более новая)
  const top = all.reduce((b, i) => {
    const d = likes.info(i).likesDay;
    return d > 0 && (!b || d > b.d) ? { item: i, d } : b;
  }, null);

  const tab = TABS.find((t) => t.id === tabId) || TABS[0];
  const items = tab.kind ? all.filter((i) => kindOf(i) === tab.kind) : all;
  const empty = EMPTY[tab.id];

  const openIndex = items.findIndex((i) => i.id === openId);

  return (
    <section className="page">
      <div className="hero hero-scene">
        <Elephant pose="wave" scarf="#e85d9a" look={LOOKS[2]} className="hero-elephant left" />
        <Elephant pose="cut" scarf="#2a9d8f" look={LOOKS[5]} className="hero-elephant right" />
        <h1>Галерея работ</h1>
        <p>
          {items.length
            ? `Здесь работы всех, кто заходил на сайт: ${items.length}. Нажми на рисунок, чтобы открыть его на весь экран.`
            : ''}
        </p>
      </div>

      <nav className="tabs">
        {TABS.map((t) => (
          <RouteLink key={t.id} to={`/gallery${t.id === 'all' ? '' : `/${t.id}`}`} className={`tab ${t.id === tab.id ? 'active' : ''}`}>
            {t.label}
            <span className="tab-count">{t.kind ? all.filter((i) => kindOf(i) === t.kind).length : all.length}</span>
          </RouteLink>
        ))}
      </nav>

      {top && (
        <button
          type="button"
          className="day-work"
          onClick={() => {
            if (!items.some((i) => i.id === top.item.id)) navigate('/gallery');
            setOpenId(top.item.id);
          }}
        >
          <div className={`day-thumb ${isFlake(top.item) ? 'sf' : ''}`} style={thumbStyle(top.item)}>
            <img src={urls.get(top.item.id)} alt="" />
          </div>
          <div className="day-text">
            <span className="day-label">👑 Работа дня</span>
            <b>{top.item.title}</b>
            <span>
              ❤️ {top.d} {top.d % 10 === 1 && top.d % 100 !== 11 ? 'сердечко' : top.d % 10 >= 2 && top.d % 10 <= 4 && (top.d % 100 < 10 || top.d % 100 >= 20) ? 'сердечка' : 'сердечек'} за сутки
            </span>
          </div>
        </button>
      )}

      {!items.length ? (
        <div className="empty">
          <h2>Здесь пока пусто</h2>
          <p>{empty.text}</p>
          <RouteLink className="btn primary" to={empty.href}>{empty.cta}</RouteLink>
        </div>
      ) : (
        <div className="cards gallery">
          {items.map((item) => (
            <div key={item.id} className="gallery-item">
              <button className="card gallery-card" onClick={() => setOpenId(item.id)}>
                <div className={`thumb ${isFlake(item) ? 'sf' : ''}`} style={thumbStyle(item)}>
                  <img src={urls.get(item.id)} alt={item.title} loading="lazy" />
                </div>
                <div className="card-body column">
                  <span className="card-title">{top?.item.id === item.id ? '👑 ' : ''}{item.title}</span>
                  <span className="card-date">{fmtDate(item.createdAt)}</span>
                </div>
              </button>
              <LikeButton item={item} likes={likes} />
            </div>
          ))}
        </div>
      )}

      {openIndex >= 0 && (
        <Viewer
          likes={likes}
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
            try {
              await galleryDb.remove(items[openIndex].id);
            } catch (e) {
              toast(e.message);
              return;
            }
            setOpenId(neighbour ? neighbour.id : null);
            toast('Работа удалена');
          }}
        />
      )}
    </section>
  );
}

function Viewer({ likes, item, url, hasPrev, hasNext, onPrev, onNext, onClose, onDelete }) {
  const ref = useRef(null);
  const isAdmin = useIsAdmin();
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
          <LikeButton item={item} likes={likes} big />
          {isFlake(item) && (
            <button className="btn ghost" onClick={() => printTemplate({ ...item.snowflake, title: item.title })}>🖨 Шаблон</button>
          )}
          <button className="btn ghost" onClick={download}>⬇ PNG</button>
          <button className="btn ghost" onClick={toggleFullscreen}>{isFs ? '⤡ Выйти' : '⤢ Весь экран'}</button>
          {(isAdmin || isMine(item.id)) && (
            <button className="btn ghost danger" onClick={onDelete} title={isMine(item.id) ? 'Удалить мою работу' : 'Удалить (администратор)'}>🗑</button>
          )}
          <button className="icon-btn big" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>
      </div>
      <div className="viewer-stage" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {hasPrev && <button className="nav-arrow left" onClick={onPrev} aria-label="Предыдущая">‹</button>}
        <figure className="viewer-figure">
          <img src={url} alt={item.title} className={isFlake(item) ? 'sf' : ''} />
          <figcaption>{item.title}</figcaption>
        </figure>
        {hasNext && <button className="nav-arrow right" onClick={onNext} aria-label="Следующая">›</button>}
      </div>
    </div>,
    document.body
  );
}
