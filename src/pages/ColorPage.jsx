import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePages } from '../hooks/useStore.js';
import { activateRegions, pickRegion, prepareSvg, serializeColored, svgToDataUrl } from '../lib/svg.js';
import { galleryDb, uid } from '../lib/db.js';
import { navigate } from '../lib/router.js';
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

const PALETTE = [
  '#d62828', '#ff6b6b', '#f77f00', '#fcbf49', '#ffe066', '#f4d35e',
  '#2b9348', '#55a630', '#80b918', '#0b6e4f', '#1a759f', '#48cae4',
  '#a2d2ff', '#3a0ca3', '#7209b7', '#c77dff', '#ff8fab', '#9c6644',
  '#6f4518', '#e9ecef', '#adb5bd', '#495057', '#ffffff', '#111111',
];

export default function ColorPage({ pageId }) {
  const pages = usePages();
  const page = pages?.find((p) => p.id === pageId);

  const prepared = useMemo(() => {
    if (!page) return null;
    try {
      return prepareSvg(page.svg);
    } catch (e) {
      return { error: e.message };
    }
  }, [page]);

  const hostRef = useRef(null);
  const [color, setColor] = useState(PALETTE[0]);
  const [tool, setTool] = useState('fill');
  const [fills, setFills] = useState({});
  const [stickers, setStickers] = useState([]); // { id, emoji, x, y, size } в координатах картинки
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
      activateRegions(svg);
    }
  }, [prepared]);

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

  if (!pages) return <div className="page loading">Загружаем…</div>;
  if (!page || prepared?.error) {
    return (
      <section className="page empty">
        <h2>{page ? 'Не удалось открыть картинку' : 'Картинка не найдена'}</h2>
        {prepared?.error && <p>{prepared.error}</p>}
        <a className="btn" href="#/">← К выбору картинок</a>
      </section>
    );
  }

  const getResult = () => serializeColored(hostRef.current.querySelector('svg'));
  const filledCount = Object.keys(fills).length + stickers.length;

  return (
    <section className="page color-page">
      <div className="color-head">
        <a href="#/" className="back-link">← Все картинки</a>
        <h1>{page.title}</h1>
        <Elephant pose="paint" scarf="#2a9d8f" look={LOOKS[4]} className="head-elephant" />
      </div>

      <div className="workspace">
        <aside className="toolbar">
          <div className="tool-section">
            <div className="tool-label">Инструмент</div>
            <div className="seg three tools">
              <button className={tool === 'fill' ? 'active' : ''} onClick={() => setTool('fill')}><i>🪣</i>Заливка</button>
              <button className={tool === 'eraser' ? 'active' : ''} onClick={() => setTool('eraser')}><i>🧽</i>Ластик</button>
              <button className={tool === 'sticker' ? 'active' : ''} onClick={() => setTool('sticker')}><i>⭐</i>Наклейки</button>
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
                    setTool('fill');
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
                  setTool('fill');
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
            <button className="btn primary" onClick={() => setSaveOpen(true)} disabled={!filledCount}>
              💾 Сохранить
            </button>
          </div>
        </aside>

        <div className="canvas-wrap">
          <div
            ref={hostRef}
            className={`canvas ${tool === 'eraser' ? 'eraser' : ''}${tool === 'sticker' ? ' sticker' : ''}`}
            onClick={handleClick}
            style={{ '--cursor-color': color }}
          />
          {prepared.regions === 0 && (
            <p className="hint warn">В этой картинке нет областей для заливки — она состоит из одного контура.</p>
          )}
        </div>
      </div>

      {saveOpen && (
        <SaveDialog
          page={page}
          getResult={getResult}
          onClose={() => setSaveOpen(false)}
        />
      )}
      {card && <Postcard svg={card} title={page.title} onClose={() => setCard(null)} />}
    </section>
  );
}

function SaveDialog({ page, getResult, onClose }) {
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [svg] = useState(getResult);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await galleryDb.put({
        id: uid(),
        title: caption.trim() || page.title,
        svg,
        pageId: page.id,
        pageTitle: page.title,
        createdAt: Date.now(),
      });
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
              {busy ? 'Сохраняем…' : 'Сохранить в галерею'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
