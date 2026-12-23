import { RouteLink } from '../lib/router.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIsAdmin } from '../hooks/useStore.js';
import { galleryDb, isLiked, isMine, toggleLike } from '../lib/db.js';
import { unlock } from '../lib/secrets.js';
import { downloadDataUrl, safeFileName, svgToDataUrl, svgToPng } from '../lib/svg.js';
import { toast } from '../components/Toasts.jsx';
import { printTemplate } from '../lib/snowflakePrint.js';
import { createPortal } from 'react-dom';
import Elephant, { LOOKS } from '../components/Elephant.jsx';
import Postcard from '../components/Postcard.jsx';

const fmtDate = (ts) =>
  new Date(ts).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

const PAGE_SIZES = [12, 24, 36];
const DAILY_TITLES = { coloring: '🎨 Раскраска дня', snowflake: '❄️ Снежинка дня' };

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
function useLikes(refresh) {
  const [over, setOver] = useState({});
  const [busy, setBusy] = useState(null);
  const like = async (item) => {
    if (busy) return;
    const { id } = item;
    setBusy(id);
    try {
      const r = await toggleLike(id);
      setOver((o) => ({ ...o, [id]: { item, ...r } }));
      if (r.liked && !isMine(id)) unlock('like');
      refresh();
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(null);
    }
  };
  const stats = useCallback((item) => {
    const updated = over[item.id];
    return updated?.item === item ? updated : item;
  }, [over]);

  return { stats, like };
}

function LikeButton({ item, likes, big = false }) {
  const { liked = isLiked(item.id), likes: n = 0 } = likes.stats(item);
  return (
    <button
      type="button"
      className={`like-btn${liked ? ' liked' : ''}${big ? ' big' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        likes.like(item);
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

function RankBadge({ label, rank, icon, kind = '' }) {
  const title = `${label} за всё время, место ${rank}`;
  return (
    <span className={`gallery-rank ${kind}`} title={title} aria-label={title} role="img">
      <span aria-hidden="true">{icon}</span>
      <span className="gallery-rank-label" aria-hidden="true">{label}</span>
      <span aria-hidden="true">{rank}</span>
    </span>
  );
}

function WorkRanks({ item, popular, popularByKind }) {
  const overall = popular.indexOf(item.id) + 1;
  const kind = kindOf(item);
  const category = (popularByKind?.[kind]?.indexOf(item.id) ?? -1) + 1;
  if (!overall && !category) return null;

  return (
    <div className="gallery-ranks">
      {overall > 0 && <RankBadge label="Общий топ" rank={overall} icon="🏆" />}
      {category > 0 && (
        <RankBadge label={isFlake(item) ? 'Топ снежинок' : 'Топ раскрасок'} rank={category}
          icon={isFlake(item) ? '❄️' : '🎨'} kind={kind} />
      )}
    </div>
  );
}

function WorkPreview({ id, version }) {
  const ref = useRef(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const load = () => {
      galleryDb.preview(id, version, controller.signal).then(({ svg }) => {
        if (!controller.signal.aborted) setPreview({ id, url: svgToDataUrl(svg) });
      }).catch(() => {
        if (!controller.signal.aborted) setPreview({ id, url: null });
      });
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      load();
    }, { rootMargin: '160px' });
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      controller.abort();
    };
  }, [id, version]);

  return (
    <div ref={ref} className="gallery-preview-image">
      {preview?.id === id && (preview.url
        ? <img src={preview.url} alt="" decoding="async" />
        : <span>Превью недоступно</span>)}
    </div>
  );
}

function useGalleryPage(query) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let controller;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      galleryDb.page(query, signal).then((data) => {
        if (!signal.aborted) {
          setResult({ query, data });
          setError(null);
        }
      }).catch((err) => {
        if (!signal.aborted) setError({ query, message: err.message });
      });
    };
    load();
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), 30000);
    window.addEventListener(galleryDb.event, load);
    window.addEventListener('focus', load);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener(galleryDb.event, load);
      window.removeEventListener('focus', load);
    };
  }, [query, revision]);

  return { data: result?.query === query ? result.data : null, counts: result?.data.counts,
    error: error?.query === query ? error.message : null, refresh };
}

export default function GalleryPage({ tab: tabId = 'all' }) {
  const [openItem, setOpenItem] = useState(null);
  const [pagesByTab, setPagesByTab] = useState({});
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [sort, setSort] = useState('newest');
  const galleryRef = useRef(null);
  const workRequest = useRef(null);

  const tab = TABS.find((t) => t.id === tabId) || TABS[0];
  const requestedPage = pagesByTab[tab.id] ?? 1;
  const query = useMemo(() => ({ page: requestedPage, size: pageSize, sort, kind: tab.kind }),
    [requestedPage, pageSize, sort, tab.kind]);
  const { data, counts, error, refresh } = useGalleryPage(query);
  const likes = useLikes(refresh);
  const items = data?.items ?? [];
  const page = data?.page ?? requestedPage;
  const empty = EMPTY[tab.id];

  useEffect(() => () => workRequest.current?.abort(), [query]);

  const setPage = (nextPage) => setPagesByTab((current) => ({ ...current, [tab.id]: nextPage }));
  const changePage = (nextPage) => {
    setPage(nextPage);
    galleryRef.current?.scrollIntoView({ block: 'start' });
  };

  const openWork = async (id, targetPage) => {
    workRequest.current?.abort();
    const controller = new AbortController();
    workRequest.current = controller;
    const { signal } = controller;
    try {
      const [work, located] = await Promise.all([
        galleryDb.work(id, signal),
        targetPage == null ? galleryDb.page({ ...query, anchor: id }, signal) : undefined,
      ]);
      if (signal.aborted) return;
      setPage(located?.page ?? targetPage);
      setOpenItem(work);
    } catch (err) {
      if (!signal.aborted) toast(err.message);
    }
  };

  const closeWork = () => {
    workRequest.current?.abort();
    setOpenItem(null);
  };

  const openIndex = items.findIndex((item) => item.id === openItem?.id);
  const previous = openIndex > 0 ? items[openIndex - 1].id : openIndex === 0 ? data.previousId : undefined;
  const next = openIndex < 0 ? undefined : items[openIndex + 1]?.id ?? data.nextId;

  return (
    <section className="page">
      <div className="hero hero-scene">
        <Elephant pose="wave" scarf="#e85d9a" look={LOOKS[2]} className="hero-elephant left" />
        <Elephant pose="cut" scarf="#2a9d8f" look={LOOKS[5]} className="hero-elephant right" />
        <h1>Галерея работ</h1>
        <p>
          {data?.total
            ? `Здесь работы всех, кто заходил на сайт: ${data.total}. Нажми на рисунок, чтобы открыть его на весь экран.`
            : ''}
        </p>
      </div>

      <nav className="tabs gallery-tabs" ref={galleryRef} aria-label="Тип работы">
        {TABS.map((t) => (
          <RouteLink key={t.id} to={`/gallery${t.id === 'all' ? '' : `/${t.id}`}`} className={`tab ${t.id === tab.id ? 'active' : ''}`}>
            {t.label}
            {counts && <span className="tab-count">{counts[t.kind || 'all'] ?? 0}</span>}
          </RouteLink>
        ))}
      </nav>

      {data && (data.daily[tab.kind] || !tab.kind && Object.keys(data.daily).length > 0) && (
        <div className="daily-works">
          {Object.entries(DAILY_TITLES).map(([kind, label]) => {
            const item = data.daily[kind];
            if (!item || (tab.kind && tab.kind !== kind)) return null;
            return (
              <button key={kind} type="button" className="day-work" onClick={() => openWork(item.id, items.some((work) => work.id === item.id) ? page : undefined)}>
                <div className="day-thumb album-preview" style={thumbStyle(item)}>
                  <WorkPreview key={item.updatedAt} id={item.id} version={item.updatedAt} />
                </div>
                <div className="day-text">
                  <span className="day-label">{label}</span>
                  <b>{item.title}</b>
                  <span>❤️ {item.likesDay} за последние 24 часа</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {counts?.[tab.kind || 'all'] > 0 && (
          <div className="gallery-controls">
            <label>
              Сортировка
              <select value={sort} onChange={(event) => {
                setSort(event.target.value);
                setPagesByTab({});
              }}>
                <option value="newest">Сначала новые</option>
                <option value="oldest">Сначала старые</option>
                <option value="likes">Больше сердечек</option>
                <option value="fewest-likes">Меньше сердечек</option>
              </select>
            </label>
            <label>
              Работ на странице
              <select value={pageSize} onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPagesByTab({});
              }}>
                {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
          </div>
      )}
      {error && <div className="empty"><p>{error}</p><button className="btn ghost" onClick={refresh}>Повторить</button></div>}
      {!data && !error && <div className="loading">Загружаем галерею…</div>}
      {data && (!items.length ? (
        <div className="empty">
          <h2>Здесь пока пусто</h2>
          <p>{empty.text}</p>
          <RouteLink className="btn primary" to={empty.href}>{empty.cta}</RouteLink>
        </div>
      ) : (
        <>
          <div className="album-sheets">
            {items.map((item) => (
              <div key={item.id} className="gallery-item">
                <button type="button" className="album-sheet gallery-card" onClick={() => openWork(item.id, page)}>
                  <div className="album-preview" style={thumbStyle(item)}>
                    <WorkPreview key={item.updatedAt} id={item.id} version={item.updatedAt} />
                  </div>
                  <div className="album-caption">
                    <div className="gallery-card-meta">
                      <div>
                        <span>{item.title}</span>
                        <WorkRanks item={item} popular={data.popular} popularByKind={data.popularByKind} />
                      </div>
                      <span className="gallery-card-date">{fmtDate(item.createdAt)}</span>
                    </div>
                    <span className="album-arrow" aria-hidden="true">→</span>
                  </div>
                </button>
                <LikeButton item={item} likes={likes} />
              </div>
            ))}
          </div>
          {data.pageCount > 1 && (
            <nav className="gallery-pagination" aria-label="Страницы галереи">
              <button type="button" className="btn ghost" onClick={() => changePage(page - 1)} disabled={page === 1}>← Назад</button>
              <span role="status">{page} из {data.pageCount}</span>
              <button type="button" className="btn ghost" onClick={() => changePage(page + 1)} disabled={page === data.pageCount}>Дальше →</button>
            </nav>
          )}
        </>
      ))}

      {openItem && (
        <Viewer
          likes={likes}
          item={openItem}
          likeItem={items[openIndex] ?? openItem}
          hasPrev={Boolean(previous)}
          hasNext={Boolean(next)}
          onPrev={() => openWork(previous, openIndex > 0 ? page : page - 1)}
          onNext={() => openWork(next, openIndex + 1 < items.length ? page : page + 1)}
          onClose={closeWork}
          onDelete={async () => {
            if (!window.confirm(`Удалить «${openItem.title}»?`)) return;
            try {
              await galleryDb.remove(openItem.id);
            } catch (err) {
              toast(err.message);
              return;
            }
            closeWork();
            const neighbour = next ?? previous;
            if (neighbour) openWork(neighbour);
            toast('Работа удалена');
          }}
        />
      )}
    </section>
  );
}

function Viewer({ likes, item, likeItem, hasPrev, hasNext, onPrev, onNext, onClose, onDelete }) {
  const ref = useRef(null);
  const url = useMemo(() => svgToDataUrl(item.svg), [item.svg]);
  const isAdmin = useIsAdmin();
  const [isFs, setIsFs] = useState(false);
  const [card, setCard] = useState(null);
  const postcardButton = useRef(null);
  const handlers = useRef({});
  handlers.current = { hasPrev, hasNext, onPrev, onNext, onClose, card };

  useEffect(() => {
    const onKey = (e) => {
      const h = handlers.current;
      if (h.card || e.defaultPrevented) return;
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

  useEffect(() => {
    if (!card) return;
    ref.current?.querySelector('.modal-head button')?.focus();
    return () => postcardButton.current?.focus();
  }, [card]);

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
    <div className="viewer" ref={ref} role="dialog" aria-modal={!card} aria-label={item.title}>
      <div className="viewer-top" inert={!!card}>
        <div className="viewer-caption">
          <h2>{item.title}</h2>
          <span>{item.pageTitle} · {fmtDate(item.createdAt)}</span>
        </div>
        <div className="viewer-actions">
          <LikeButton item={likeItem} likes={likes} big />
          {isFlake(item) && (
            <button className="btn ghost" onClick={() => printTemplate({ ...item.snowflake, title: item.title })}>🖨 Шаблон</button>
          )}
          {!isFlake(item) && isMine(item.id) && (
            <RouteLink className="btn primary" to={`/gallery/coloring/${encodeURIComponent(item.id)}/edit`}>
              🎨 Продолжить раскрашивать
            </RouteLink>
          )}
          <button type="button" className="btn primary" ref={postcardButton} onClick={() => setCard(item)}>
            💌 Сделать открытку
          </button>
          <button className="btn ghost" onClick={download}>⬇ PNG</button>
          <button className="btn ghost" onClick={toggleFullscreen}>{isFs ? '⤡ Выйти' : '⤢ Весь экран'}</button>
          {(isAdmin || isMine(item.id)) && (
            <button className="btn ghost danger" onClick={onDelete} title={isMine(item.id) ? 'Удалить мою работу' : 'Удалить (администратор)'}>🗑</button>
          )}
          <button className="icon-btn big" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>
      </div>
      <div className="viewer-stage" inert={!!card} onClick={(e) => e.target === e.currentTarget && onClose()}>
        {hasPrev && <button className="nav-arrow left" onClick={onPrev} aria-label="Предыдущая">‹</button>}
        <figure className="viewer-figure">
          <img src={url} alt={item.title} className={isFlake(item) ? 'sf' : ''} />
          <figcaption>{item.title}</figcaption>
        </figure>
        {hasNext && <button className="nav-arrow right" onClick={onNext} aria-label="Следующая">›</button>}
      </div>
      {card && (
        <Postcard
          svg={card.svg}
          picBg={isFlake(card) ? card.snowflake?.bg : undefined}
          title={card.title}
          portalTarget={ref.current}
          onClose={() => setCard(null)}
        />
      )}
    </div>,
    document.body
  );
}
