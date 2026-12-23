import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePages } from '../hooks/useStore.js';
import { activateRegions, pickRegion, prepareSvg, serializeColored, svgToDataUrl } from '../lib/svg.js';
import { galleryDb, uid } from '../lib/db.js';
import { navigate, RouteLink } from '../lib/router.js';
import Modal from '../components/Modal.jsx';
import WorkButton from '../components/WorkButton.jsx';
import { toast } from '../components/Toasts.jsx';
import Elephant, { LOOKS } from '../components/Elephant.jsx';
import { celebrate } from '../lib/celebrate.js';
import Postcard from '../components/Postcard.jsx';
import { unlock } from '../lib/secrets.js';

const STICKERS = ['🎅', '⛄', '🎄', '⭐', '🎁', '❄️', '🦌', '🔔', '🍊', '🧦', '🐘', '🍪'];
const STICKER_SIZES = [['S', 0.07], ['M', 0.11], ['L', 0.17]]; // доля ширины картинки
const SVG_NS = 'http://www.w3.org/2000/svg';
const ZOOM_LEVELS = [1, 1.5, 2, 3, 4, 6];
const MIN_ZOOM = ZOOM_LEVELS[0];
const MAX_ZOOM = ZOOM_LEVELS[ZOOM_LEVELS.length - 1];

const PALETTE = [
  '#d62828', '#ff6b6b', '#f77f00', '#fcbf49', '#ffe066', '#f4d35e',
  '#2b9348', '#55a630', '#80b918', '#0b6e4f', '#1a759f', '#48cae4',
  '#a2d2ff', '#3a0ca3', '#7209b7', '#c77dff', '#ff8fab', '#9c6644',
  '#6f4518', '#e9ecef', '#adb5bd', '#495057', '#ffffff', '#111111',
];

export default function ColorPage({ pageId, editId }) {
  return editId ? <SavedColorPage editId={editId} /> : <NewColorPage pageId={pageId} />;
}

function ColorUnavailable({ title, message, saved = false }) {
  return (
    <section className="page empty">
      <h2>{title}</h2>
      {message && <p>{message}</p>}
      <RouteLink className="btn" to={saved ? '/gallery/coloring' : '/'}>
        {saved ? '← В галерею' : '← К выбору картинок'}
      </RouteLink>
    </section>
  );
}

function SavedColorPage({ editId }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    galleryDb.editableColoring(editId, controller.signal).then((work) => {
      if (controller.signal.aborted) return;
      setResult({ work, prepared: prepareSvg(work.svg, { restoreColors: true }) });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ error: error.message });
    });
    return () => controller.abort();
  }, [editId]);

  if (!result) return <div className="page loading">Загружаем работу…</div>;
  if (result.error) return <ColorUnavailable title="Не удалось открыть работу" message={result.error} saved />;
  const { work, prepared } = result;
  return <ColorEditor page={{ id: work.pageId, title: work.pageTitle || work.title }} prepared={prepared} savedWork={work} />;
}

function NewColorPage({ pageId }) {
  const pages = usePages();
  const page = pages?.find((p) => p.id === pageId);
  const svgUrl = page?.svgUrl;
  const [download, setDownload] = useState(null);

  useEffect(() => {
    if (!svgUrl) return;
    const controller = new AbortController();
    fetch(svgUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Не удалось загрузить SVG');
        return response.text();
      })
      .then((svg) => setDownload({ url: svgUrl, svg }))
      .catch(() => {
        if (!controller.signal.aborted) setDownload({ url: svgUrl, error: 'Не удалось загрузить SVG' });
      });
    return () => controller.abort();
  }, [svgUrl]);

  const loadingSvg = svgUrl && download?.url !== svgUrl;
  const svg = svgUrl ? download?.svg : page?.svg;
  const downloadError = svgUrl && !loadingSvg ? download?.error : null;

  const prepared = useMemo(() => {
    if (downloadError) return { error: downloadError };
    if (!svg || loadingSvg) return null;
    try {
      return prepareSvg(svg);
    } catch (e) {
      return { error: e.message };
    }
  }, [svg, loadingSvg, downloadError]);

  if (!pages || loadingSvg) return <div className="page loading">Загружаем…</div>;
  if (!page || !prepared || prepared.error) {
    return <ColorUnavailable title={page ? 'Не удалось открыть картинку' : 'Картинка не найдена'} message={prepared?.error} />;
  }
  return <ColorEditor page={page} prepared={prepared} />;
}

function ColorEditor({ page, prepared, savedWork }) {
  const [work, setWork] = useState(savedWork);
  const hostRef = useRef(null);
  const viewportRef = useRef(null);
  const zoomCenter = useRef(null);
  const panStart = useRef(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const zoomRef = useRef(MIN_ZOOM);
  const [panning, setPanning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [zoomTarget, setZoomTarget] = useState(false);
  const smallerZoom = ZOOM_LEVELS.findLast((level) => level < zoom);
  const largerZoom = ZOOM_LEVELS.find((level) => level > zoom);
  const zoomPercent = Math.round(zoom * 100);
  const [color, setColor] = useState(PALETTE[0]);
  const [tool, setTool] = useState('fill');
  const [fills, setFills] = useState(prepared.fills);
  const [stickers, setStickers] = useState(prepared.stickers); // { id, emoji, x, y, size } в координатах картинки
  const [sticker, setSticker] = useState(STICKERS[0]);
  const [stickerSize, setStickerSize] = useState(1);
  const [history, setHistory] = useState([]); // снимки { fills, stickers }
  const [saveOpen, setSaveOpen] = useState(false);
  const [card, setCard] = useState(null); // svg для открытки

  // вставляем SVG один раз — дальше меняем только заливки
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || !prepared?.markup) return;
    host.innerHTML = prepared.markup;
    const svg = host.querySelector('svg');
    if (svg) {
      svg.classList.add('coloring-svg');
      const { width, height } = svg.viewBox.baseVal;
      host.style.setProperty('--color-aspect', width > 0 && height > 0 ? width / height : 2);
      activateRegions(svg);
    }
  }, [prepared]);

  const changeZoom = useCallback((requestedZoom, point, keepPointer = false) => {
    const viewport = viewportRef.current;
    const image = hostRef.current?.querySelector('svg');
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, requestedZoom));
    if (!viewport || !image || !Number.isFinite(nextZoom) || nextZoom === zoomRef.current) return;
    const frame = viewport.getBoundingClientRect();
    const rect = image.getBoundingClientRect();
    const centerX = viewport.clientWidth / 2;
    const centerY = viewport.clientHeight / 2;
    const pointerX = point?.clientX ?? (frame.left + centerX);
    const pointerY = point?.clientY ?? (frame.top + centerY);
    zoomCenter.current = {
      x: (pointerX - rect.left) / rect.width,
      y: (pointerY - rect.top) / rect.height,
      offsetX: keepPointer ? pointerX - frame.left : centerX,
      offsetY: keepPointer ? pointerY - frame.top : centerY,
    };
    if (nextZoom === MIN_ZOOM) setPanning(false);
    if (nextZoom === MIN_ZOOM || nextZoom === MAX_ZOOM) setZoomTarget(false);
    zoomRef.current = nextZoom;
    setZoom(nextZoom);
  }, []);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const image = hostRef.current?.querySelector('svg');
    const center = zoomCenter.current;
    if (!viewport || !image || !center) return;
    zoomCenter.current = null;
    const frame = viewport.getBoundingClientRect();
    const rect = image.getBoundingClientRect();
    viewport.scrollBy({
      left: rect.left + center.x * rect.width - frame.left - center.offsetX,
      top: rect.top + center.y * rect.height - frame.top - center.offsetY,
      behavior: 'instant',
    });
  }, [zoom]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    let initialGestureZoom = null;
    const onWheel = (e) => {
      // Chromium and Firefox expose trackpad pinch as Ctrl+wheel.
      const delta = e.deltaY;
      if (!e.ctrlKey || !delta) return;
      e.preventDefault();
      if (initialGestureZoom !== null) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.clientHeight : 1;
      changeZoom(zoomRef.current * Math.exp(-delta * unit * .01), e, true);
    };
    const onGestureStart = (e) => {
      // Safari reports the scale relative to the start of the gesture.
      e.preventDefault();
      initialGestureZoom = zoomRef.current;
    };
    const onGestureChange = (e) => {
      if (initialGestureZoom === null) return;
      e.preventDefault();
      changeZoom(initialGestureZoom * e.scale, e, true);
    };
    const onGestureEnd = () => { initialGestureZoom = null; };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    viewport.addEventListener('gesturestart', onGestureStart, { passive: false });
    viewport.addEventListener('gesturechange', onGestureChange, { passive: false });
    viewport.addEventListener('gestureend', onGestureEnd);
    return () => {
      viewport.removeEventListener('wheel', onWheel);
      viewport.removeEventListener('gesturestart', onGestureStart);
      viewport.removeEventListener('gesturechange', onGestureChange);
      viewport.removeEventListener('gestureend', onGestureEnd);
    };
  }, [prepared, changeZoom]);

  const endPan = (e) => {
    if (panStart.current?.id !== e.pointerId) return;
    panStart.current = null;
    setDragging(false);
  };

  const startPan = (e) => {
    const middle = e.pointerType === 'mouse' && e.button === 1;
    if (middle) e.preventDefault(); // браузер может включить автопрокрутку при нажатии колёсика
    if (!e.isPrimary || !(middle ? zoom > MIN_ZOOM : panning && e.button === 0)) return;
    const viewport = e.currentTarget;
    panStart.current = {
      id: e.pointerId, buttonMask: middle ? 4 : 1, x: e.clientX, y: e.clientY,
      left: viewport.scrollLeft, top: viewport.scrollTop,
    };
    viewport.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const movePan = (e) => {
    const start = panStart.current;
    if (start?.id !== e.pointerId) return;
    if (!(e.buttons & start.buttonMask)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      endPan(e);
      return;
    }
    e.currentTarget.scrollLeft = start.left + start.x - e.clientX;
    e.currentTarget.scrollTop = start.top + start.y - e.clientY;
  };

  const selectTool = (nextTool) => {
    setPanning(false);
    setZoomTarget(false);
    setTool(nextTool);
  };

  // применяем заливки к DOM
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.querySelectorAll('[data-region]').forEach((el) => {
      el.style.fill = fills[el.dataset.region] ?? '';
    });
  }, [fills, prepared]);

  // наклейки — эмодзи-текст внутри самой картинки, поэтому сохраняются вместе с ней
  useLayoutEffect(() => {
    const svg = hostRef.current?.querySelector('svg');
    if (!svg) return;
    let layer = svg.querySelector(':scope > g[data-stickers]');
    if (!layer) {
      layer = document.createElementNS(SVG_NS, 'g');
      layer.setAttribute('data-stickers', '');
      svg.appendChild(layer);
    }
    layer.replaceChildren(
      ...stickers.map((st) => {
        const t = document.createElementNS(SVG_NS, 'text');
        t.setAttribute('x', st.x);
        t.setAttribute('y', st.y);
        t.setAttribute('font-size', st.size);
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('dominant-baseline', 'central');
        t.setAttribute('data-sticker', st.id);
        t.textContent = st.emoji;
        return t;
      })
    );
  }, [stickers, prepared]);

  const snapshot = () => setHistory((h) => [...h.slice(-99), { fills, stickers }]);

  const placeSticker = (e) => {
    const svg = hostRef.current.querySelector('svg');
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const vb = svg.viewBox.baseVal;
    const w = vb && vb.width ? vb.width : svg.getBBox().width;
    snapshot();
    unlock('sticker');
    setStickers((l) => [...l, { id: uid(), emoji: sticker, x: +p.x.toFixed(1), y: +p.y.toFixed(1), size: +(w * STICKER_SIZES[stickerSize][1]).toFixed(1) }]);
  };

  const handleClick = (e) => {
    const host = hostRef.current;
    if (e.button !== 0 || panning || !e.target.closest?.('.coloring-svg')) return;
    if (zoomTarget) return changeZoom(largerZoom, e);
    if (tool === 'sticker') return placeSticker(e);
    // ластик по наклейке — снимает её
    const hit = tool === 'eraser' && e.target.closest?.('[data-sticker]');
    if (hit) {
      snapshot();
      setStickers((l) => l.filter((st) => st.id !== hit.getAttribute('data-sticker')));
      return;
    }
    const region = pickRegion(e.clientX, e.clientY, host);
    if (!region) return;
    const id = region.dataset.region;
    const next = tool === 'eraser' ? null : color;
    if ((fills[id] ?? null) === next) return;
    snapshot();
    // закрашена последняя пустая область — праздник
    const total = host.querySelectorAll('[data-region]').length;
    const count = Object.keys(fills).length + (next && !fills[id] ? 1 : 0) - (!next && fills[id] ? 1 : 0);
    if (next && count === total && Object.keys(fills).length < total) celebrate();
    setFills((f) => {
      const copy = { ...f };
      if (next) copy[id] = next;
      else delete copy[id];
      return copy;
    });
    region.classList.remove('pop');
    void region.getBBox(); // перезапуск анимации
    region.classList.add('pop');
  };

  const undo = () => {
    if (!history.length) return;
    const last = history[history.length - 1];
    setFills(last.fills);
    setStickers(last.stickers);
    setHistory(history.slice(0, -1));
  };
  const undoRef = useRef(undo);
  undoRef.current = undo;

  const reset = () => {
    if (!Object.keys(fills).length && !stickers.length) return;
    snapshot();
    setFills({});
    setStickers([]);
  };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undoRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const getResult = () => serializeColored(hostRef.current.querySelector('svg'));
  const filledCount = Object.keys(fills).length + stickers.length;

  return (
    <section className="page color-page">
      <div className="color-head">
        <RouteLink to={savedWork ? '/gallery/coloring' : '/'} className="back-link">{savedWork ? '← В галерею' : '← Все картинки'}</RouteLink>
        <h1>{page.title}</h1>
        <Elephant
          pose="paint"
          scarf="#2a9d8f"
          look={LOOKS[4]}
          className="head-elephant"
          tipLabel="Подсказки"
          firstTip="Своди и разводи два пальца на тачпаде, чтобы менять масштаб. Зажми колёсико мыши, чтобы перетащить рисунок."
        />
      </div>

      <div className="workspace">
        <aside className="toolbar">
          <div className="tool-section">
            <div className="tool-label">Инструмент</div>
            <div className="seg three tools">
              <button className={tool === 'fill' ? 'active' : ''} onClick={() => selectTool('fill')}><i>🪣</i>Заливка</button>
              <button className={tool === 'eraser' ? 'active' : ''} onClick={() => selectTool('eraser')}><i>🧽</i>Ластик</button>
              <button className={tool === 'sticker' ? 'active' : ''} onClick={() => selectTool('sticker')}><i>⭐</i>Наклейки</button>
            </div>
          </div>

          {tool === 'sticker' && (
            <div className="tool-section">
              <div className="tool-label">Наклейка — нажми на картинку</div>
              <div className="sticker-grid">
                {STICKERS.map((em) => (
                  <button key={em} className={`sticker-pick${em === sticker ? ' selected' : ''}`} onClick={() => setSticker(em)} aria-label={`Наклейка ${em}`}>
                    {em}
                  </button>
                ))}
              </div>
              <div className="seg three sticker-size">
                {STICKER_SIZES.map(([label], k) => (
                  <button key={label} className={stickerSize === k ? 'active' : ''} onClick={() => setStickerSize(k)}>
                    {['Маленькая', 'Средняя', 'Большая'][k]}
                  </button>
                ))}
              </div>
              <p className="tool-hint">Убрать наклейку — «Ластиком» по ней.</p>
            </div>
          )}

          <div className="tool-section">
            <div className="tool-label">
              Цвет <span className="current-swatch" style={{ background: color }} />
            </div>
            <div className="palette">
              {PALETTE.map((c) => (
                <button
                  key={c}
                  className={`swatch ${c === color && tool === 'fill' ? 'selected' : ''}`}
                  style={{ background: c }}
                  onClick={() => {
                    setColor(c);
                    selectTool('fill');
                  }}
                  aria-label={`Цвет ${c}`}
                />
              ))}
            </div>
            <label className="custom-color">
              <input
                type="color"
                value={color}
                onChange={(e) => {
                  setColor(e.target.value);
                  selectTool('fill');
                }}
              />
              <span>Свой цвет</span>
            </label>
          </div>

          <div className="tool-section actions">
            <button className="btn ghost" onClick={undo} disabled={!history.length}>↶ Отменить</button>
            <button className="btn ghost" onClick={reset} disabled={!filledCount}>⟲ Очистить</button>
            <button className="btn ghost wide" onClick={() => setCard(getResult())} disabled={!filledCount}>
              💌 Сделать открытку
            </button>
            <button className="btn primary" onClick={() => setSaveOpen(true)} disabled={!filledCount && !work}>
              💾 Сохранить
            </button>
          </div>
        </aside>

        <div className="canvas-wrap">
          <div className="canvas-zoom" role="group" aria-label="Лупа">
            <button
              type="button"
              className="btn ghost"
              aria-pressed={zoomTarget}
              title="Нажми на участок рисунка, чтобы приблизить его"
              onClick={() => {
                setPanning(false);
                setZoomTarget((active) => !active);
              }}
              disabled={zoom === MAX_ZOOM}
            >
              🔎 Лупа
            </button>
            <button type="button" className="btn ghost" aria-label="Уменьшить" onClick={() => changeZoom(smallerZoom)} disabled={zoom === MIN_ZOOM}>−</button>
            <button type="button" className="btn ghost canvas-zoom-value" aria-label={`Сбросить масштаб, сейчас ${zoomPercent}%`} onClick={() => changeZoom(MIN_ZOOM)} disabled={zoom === MIN_ZOOM}>{zoomPercent}%</button>
            <button type="button" className="btn ghost" aria-label="Увеличить" onClick={() => changeZoom(largerZoom)} disabled={zoom === MAX_ZOOM}>+</button>
            <button
              type="button"
              className="btn ghost canvas-pan"
              aria-pressed={panning}
              title="Перетащи рисунок"
              onClick={() => {
                setZoomTarget(false);
                setPanning((active) => !active);
              }}
              disabled={zoom === MIN_ZOOM}
            >
              ✋ Перемещение
            </button>
          </div>
          <div
            className={`canvas-frame${panning ? ' panning' : ''}${zoomTarget ? ' zoom-target' : ''}${dragging ? ' dragging' : ''}`}
            ref={viewportRef}
            tabIndex={zoom > MIN_ZOOM ? 0 : undefined}
            role="region"
            aria-label="Холст раскраски"
            onAuxClick={(e) => { if (e.button === 1) e.preventDefault(); }}
            onPointerDown={startPan}
            onPointerMove={movePan}
            onPointerUp={endPan}
            onPointerCancel={endPan}
            onLostPointerCapture={endPan}
          >
            <div
              ref={hostRef}
              className={`canvas coloring-canvas ${tool === 'eraser' ? 'eraser' : ''}${tool === 'sticker' ? ' sticker' : ''}`}
              onClick={handleClick}
              style={{ '--cursor-color': color, '--color-zoom': zoom }}
            />
          </div>
          {prepared.regions === 0 && (
            <p className="hint warn">В этой картинке нет областей для заливки — она состоит из одного контура.</p>
          )}
        </div>
      </div>

      {saveOpen && (
        <SaveDialog
          page={page}
          work={work}
          onSaved={setWork}
          getResult={getResult}
          onClose={() => setSaveOpen(false)}
        />
      )}
      {card && <Postcard svg={card} title={page.title} onClose={() => setCard(null)} />}
    </section>
  );
}

function SaveDialog({ page, work, getResult, onSaved, onClose }) {
  const [caption, setCaption] = useState(work?.title ?? '');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [svg] = useState(getResult);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const title = caption.trim() || page.title;
      const result = work
        ? await galleryDb.updateColoring(work.id, { title, svg })
        : await galleryDb.put({ title, svg, pageId: page.id, pageTitle: page.title });
      onSaved(result);
      setSaved(true);
      celebrate();
      toast('Работа сохранена в галерею ✨');
    } catch (err) {
      console.error(err);
      toast(`Не удалось сохранить 😢 ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={saved ? 'Сохранено!' : 'Сохранить работу'} onClose={onClose} clear={saved}>
      <div className="save-preview">
        <img src={svgToDataUrl(svg)} alt="Предпросмотр" />
      </div>
      {saved ? (
        <div className="modal-actions center">
          <button className="btn ghost" onClick={onClose}>Продолжить раскрашивать</button>
          <button className="btn primary" onClick={() => navigate('/gallery')}>Открыть галерею</button>
          <WorkButton />
        </div>
      ) : (
        <form onSubmit={save}>
          <label className="field">
            <span>Подпись к рисунку</span>
            <input
              autoFocus
              value={caption}
              maxLength={80}
              placeholder={`Например: «${page.title} от Маши»`}
              onChange={(e) => setCaption(e.target.value)}
            />
          </label>
          <div className="modal-actions center">
            <button type="button" className="btn ghost" onClick={onClose}>Отмена</button>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? 'Сохраняем…' : work ? 'Сохранить изменения' : 'Сохранить в галерею'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
