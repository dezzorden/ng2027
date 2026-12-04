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
  const [history, setHistory] = useState([]);
  const [saveOpen, setSaveOpen] = useState(false);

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

  const handleClick = (e) => {
    const host = hostRef.current;
    const region = pickRegion(e.clientX, e.clientY, host);
    if (!region) return;
    const id = region.dataset.region;
    const next = tool === 'eraser' ? null : color;
    if ((fills[id] ?? null) === next) return;
    setHistory((h) => [...h.slice(-99), fills]);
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
    setFills(history[history.length - 1]);
    setHistory(history.slice(0, -1));
  };
  const undoRef = useRef(undo);
  undoRef.current = undo;

  const reset = () => {
    if (!Object.keys(fills).length) return;
    setHistory((h) => [...h, fills]);
    setFills({});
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
  const filledCount = Object.keys(fills).length;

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
            <div className="seg">
              <button className={tool === 'fill' ? 'active' : ''} onClick={() => setTool('fill')}>🪣 Заливка</button>
              <button className={tool === 'eraser' ? 'active' : ''} onClick={() => setTool('eraser')}>🧽 Ластик</button>
            </div>
          </div>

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
            <button className="btn primary" onClick={() => setSaveOpen(true)} disabled={!filledCount}>
              💾 Сохранить
            </button>
          </div>
        </aside>

        <div className="canvas-wrap">
          <div
            ref={hostRef}
            className={`canvas ${tool === 'eraser' ? 'eraser' : ''}`}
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
