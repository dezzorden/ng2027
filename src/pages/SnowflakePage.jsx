import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_RAYS, FOLDS, MIRROR_A, SHAPES, buildSnowflakeSvg, cutClipPath, cutPath, findIslands, dist, editorView, makeCut, maskCutPaths,
  SLIT_WIDTH, mirrorB, placeShape, polyArea, randomCuts, simplify, wedgePath,
} from '../lib/snowflake.js';
import { printTemplate } from '../lib/snowflakePrint.js';
import { svgToDataUrl } from '../lib/svg.js';
import { galleryDb, uid } from '../lib/db.js';
import { navigate } from '../lib/router.js';
import Modal from '../components/Modal.jsx';
import WorkButton from '../components/WorkButton.jsx';
import Postcard from '../components/Postcard.jsx';
import { toast } from '../components/Toasts.jsx';
import Elephant, { LOOKS } from '../components/Elephant.jsx';
import { celebrate } from '../lib/celebrate.js';

const PAPERS = ['#ffffff', '#dff3ff', '#a2d2ff', '#ffe066', '#ffc8dd', '#c77dff', '#80b918', '#e63946'];
const BGS = ['#0e1e3e', '#1a759f', '#3a0ca3', '#0b6e4f', '#9d0208', '#111111', '#e9ecef'];

const TOOLS = [
  { id: 'free', label: '✂️ Ножницы', hint: 'Веди с зажатой кнопкой. Ножницы режут по линии, которую ты проводишь.' },
  { id: 'poly', label: '📐 По точкам', hint: 'Ставь точки кликами. Замкнуть: клик в первую точку, двойной клик или Enter. Esc — отмена.' },
  { id: 'stamp', label: '⭐ Фигуры', hint: 'Выбери фигуру, размер и поворот, затем кликни по бумаге.' },
  { id: 'edit', label: '✋ Править', hint: 'Перетаскивай вырезы и их точки. Двойной клик по точке — удалить её, Delete — удалить вырез.' },
];

const DOUBLE_MS = 350;

// Цвета линий поверх бумаги: если бумага близка по цвету к линии — берём запасной цвет.
const DRAW = ['#e63946', '#ffe066'];
const OUTLINE = ['#f4c95d', '#e63946'];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const near = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) < 120;
const lineColors = (paper) => ({
  '--sf-draw': near(paper, DRAW[0]) ? DRAW[1] : DRAW[0],
  '--sf-outline': near(paper, OUTLINE[0]) ? OUTLINE[1] : OUTLINE[0],
});

export default function SnowflakePage({ editId }) {
  const pid = `sf${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [cuts, setCuts] = useState([]);
  const [history, setHistory] = useState([]);
  const [tool, setTool] = useState('free');
  const [shape, setShape] = useState('circle');
  const [size, setSize] = useState(10);
  const [rotation, setRotation] = useState(0);
  const [paper, setPaper] = useState(PAPERS[0]);
  const [bg, setBg] = useState(BGS[0]);
  const [rays, setRays] = useState(DEFAULT_RAYS);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(null);
  const [hover, setHover] = useState(null);
  const [title, setTitle] = useState('');
  const [saveOpen, setSaveOpen] = useState(false);
  const [card, setCard] = useState(false);

  const svgRef = useRef(null);
  const drag = useRef(null);
  const draftRef = useRef(null);
  const lastDown = useRef({ t: 0, key: null });
  const cutsRef = useRef(cuts);
  cutsRef.current = cuts;

  // открыть сохранённую снежинку для доработки
  useEffect(() => {
    if (!editId) return;
    galleryDb.get(editId).then((item) => {
      if (!item?.snowflake) return toast('Снежинка не найдена');
      setCuts(item.snowflake.cuts);
      setPaper(item.snowflake.paper);
      setBg(item.snowflake.bg);
      setRays(item.snowflake.rays || DEFAULT_RAYS);
      setTitle(item.title);
    });
  }, [editId]);

  const commit = (next) => {
    setHistory((h) => [...h.slice(-99), cutsRef.current]);
    setCuts(next);
  };

  const setDraftPts = (pts) => {
    draftRef.current = pts;
    setDraft(pts);
  };

  const finishPoly = (pts) => {
    const clean = pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]) > 0.5);
    if (clean.length >= 3 && polyArea(clean) > 1) commit([...cutsRef.current, makeCut(clean)]);
    setDraftPts(null);
  };

  const undo = () => {
    if (!history.length) return;
    setCuts(history[history.length - 1]);
    setHistory(history.slice(0, -1));
  };

  const removeSelected = () => {
    if (!selected) return;
    commit(cutsRef.current.filter((c) => c.id !== selected));
    setSelected(null);
  };

  const pickTool = (id) => {
    setTool(id);
    setDraftPts(null);
    setSelected(null);
  };

  const toLocal = (e) => {
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const q = pt.matrixTransform(svg.getScreenCTM().inverse());
    return [q.x, q.y];
  };

  // двойной клик определяем сами: при захвате указателя dblclick приходит не на тот элемент
  const isDouble = (key) => {
    const now = Date.now();
    const res = lastDown.current.key === key && now - lastDown.current.t < DOUBLE_MS;
    lastDown.current = { t: res ? 0 : now, key };
    return res;
  };

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    const p = toLocal(e);
    const svg = e.currentTarget;

    if (tool === 'free') {
      svg.setPointerCapture(e.pointerId);
      drag.current = { type: 'free' };
      setDraftPts([p]);
    } else if (tool === 'poly') {
      const d = draftRef.current || [];
      const dbl = isDouble('poly') && d.length && dist(p, d[d.length - 1]) < 3;
      if (d.length >= 3 && (dbl || dist(p, d[0]) < 3)) finishPoly(d);
      else if (!dbl) setDraftPts([...d, p]);
    } else if (tool === 'stamp') {
      commit([...cutsRef.current, makeCut(placeShape(shape, p, size, rotation))]);
    } else if (tool === 'edit') {
      const { cut, vertex } = e.target.dataset;
      if (vertex != null) {
        const index = Number(vertex);
        if (isDouble(`${cut}:${index}`)) {
          const c = cutsRef.current.find((x) => x.id === cut);
          if (c && c.pts.length > (c.open ? 2 : 3)) {
            commit(cutsRef.current.map((x) => (x.id === cut ? { ...x, pts: x.pts.filter((_, i) => i !== index) } : x)));
          }
          return;
        }
        svg.setPointerCapture(e.pointerId);
        drag.current = { type: 'vertex', id: cut, index, start: cutsRef.current, moved: false };
      } else if (cut) {
        setSelected(cut);
        svg.setPointerCapture(e.pointerId);
        drag.current = { type: 'move', id: cut, origin: p, start: cutsRef.current, moved: false };
      } else {
        setSelected(null);
      }
    }
  };

  const onPointerMove = (e) => {
    const p = toLocal(e);
    if (tool === 'poly' || tool === 'stamp') setHover(p);
    const d = drag.current;
    if (!d) return;
    if (d.type === 'free') {
      const pts = draftRef.current;
      if (pts && dist(pts[pts.length - 1], p) > 0.5) setDraftPts([...pts, p]);
    } else if (d.type === 'move') {
      const dx = p[0] - d.origin[0];
      const dy = p[1] - d.origin[1];
      d.moved = true;
      setCuts(d.start.map((c) => (c.id === d.id ? { ...c, pts: c.pts.map(([x, y]) => [x + dx, y + dy]) } : c)));
    } else if (d.type === 'vertex') {
      d.moved = true;
      setCuts(d.start.map((c) => (c.id === d.id ? { ...c, pts: c.pts.map((q, i) => (i === d.index ? p : q)) } : c)));
    }
  };

  const onPointerUp = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.type === 'free') {
      const draft = draftRef.current;
      if (draft && e.type === 'pointerup') {
        const end = toLocal(e);
        const points = dist(end, draft[draft.length - 1]) > 0.01 ? [...draft, end] : draft;
        const pts = simplify(points, 0.35);
        if (pts.length >= 2) commit([...cutsRef.current, makeCut(pts, true)]);
      }
      setDraftPts(null);
    } else if (d.moved) {
      setHistory((h) => [...h.slice(-99), d.start]);
    }
  };

  const keys = useRef({});
  keys.current = { undo, removeSelected, finishPoly, tool };
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea')) return;
      const k = keys.current;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        k.undo();
      } else if (e.key === 'Escape') {
        setDraftPts(null);
        setSelected(null);
      } else if (e.key === 'Enter' && k.tool === 'poly' && draftRef.current) {
        k.finishPoly(draftRef.current);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        k.removeSelected();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // поиск отвалившихся кусков небыстрый — считаем по отложенному значению, чтобы не тормозило перетаскивание
  const settledCuts = useDeferredValue(cuts);
  const resultSvg = useMemo(
    () => buildSnowflakeSvg({ cuts: settledCuts, paper, bg, rays }),
    [settledCuts, paper, bg, rays]
  );
  const view = editorView(rays);
  const islands = useMemo(() => findIslands(cuts, rays), [cuts, rays]);
  const maskCuts = useMemo(() => maskCutPaths(cuts, rays), [cuts, rays]);
  const slits = cuts.filter((c) => c.open);
  const previewUrl = useMemo(() => svgToDataUrl(resultSvg), [resultSvg]);
  const sel = tool === 'edit' ? cuts.find((c) => c.id === selected) : null;
  const toolInfo = TOOLS.find((t) => t.id === tool);

  let draftPoints = draft;
  if (draft && tool === 'poly' && hover) draftPoints = [...draft, hover];

  return (
    <section className="page color-page">
      <div className="color-head">
        <h1>{editId ? `Снежинка: ${title || '…'}` : 'Вырежи снежинку'}</h1>
        <span className="muted">Бумага сложена в {rays * 2} слоёв — вырезай на клине, а рядом сразу видно готовую снежинку.</span>
        <Elephant pose="cut" scarf="#f4c95d" look={LOOKS[3]} className="head-elephant" />
      </div>

      <div className="workspace">
        <aside className="toolbar">
          <div className="tool-section">
            <div className="tool-label">Инструмент</div>
            <div className="seg">
              {TOOLS.map((t) => (
                <button key={t.id} className={tool === t.id ? 'active' : ''} onClick={() => pickTool(t.id)}>
                  {t.label}
                </button>
              ))}
            </div>
            <p className="tool-hint">{toolInfo.hint}</p>
          </div>

          <div className="tool-section">
            <div className="tool-label">Сгиб</div>
            <div className="seg four">
              {FOLDS.map((f) => (
                <button key={f.rays} className={rays === f.rays ? 'active' : ''} onClick={() => setRays(f.rays)}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {tool === 'stamp' && (
            <div className="tool-section">
              <div className="tool-label">Фигура</div>
              <div className="shape-grid">
                {SHAPES.map((s) => (
                  <button
                    key={s.id}
                    className={`shape-btn ${shape === s.id ? 'selected' : ''}`}
                    onClick={() => setShape(s.id)}
                    title={s.label}
                    aria-label={s.label}
                  >
                    <svg viewBox="-1.2 -1.2 2.4 2.4"><path d={cutPath(s.pts)} /></svg>
                  </button>
                ))}
              </div>
              <label className="range">
                <span>Размер</span>
                <input type="range" min="2" max="30" value={size} onChange={(e) => setSize(Number(e.target.value))} />
              </label>
              <label className="range">
                <span>Поворот</span>
                <input type="range" min="0" max="355" step="5" value={rotation} onChange={(e) => setRotation(Number(e.target.value))} />
              </label>
            </div>
          )}

          <div className="tool-section">
            <div className="tool-label">Бумага</div>
            <div className="palette">
              {PAPERS.map((c) => (
                <button key={c} className={`swatch ${c === paper ? 'selected' : ''}`} style={{ background: c }} onClick={() => setPaper(c)} aria-label={`Бумага ${c}`} />
              ))}
            </div>
            <div className="tool-label sf-bg-label">Фон</div>
            <div className="palette">
              {BGS.map((c) => (
                <button key={c} className={`swatch ${c === bg ? 'selected' : ''}`} style={{ background: c }} onClick={() => setBg(c)} aria-label={`Фон ${c}`} />
              ))}
            </div>
          </div>

          <div className="tool-section actions">
            <button className="btn ghost" onClick={undo} disabled={!history.length}>↶ Отменить</button>
            <button className="btn ghost" onClick={() => cuts.length && commit([])} disabled={!cuts.length}>⟲ Очистить</button>
            {sel ? (
              <button className="btn ghost danger wide" onClick={removeSelected}>🗑 Удалить вырез</button>
            ) : (
              <button className="btn ghost wide" onClick={() => { commit(randomCuts(rays)); setSelected(null); }}>🎲 Случайная снежинка</button>
            )}
            <button className="btn ghost wide" onClick={() => printTemplate({ cuts, rays, title: title || 'Снежинка' })}>
              🖨 Распечатать шаблон
            </button>
            <button className="btn ghost wide" onClick={() => setCard(true)} disabled={!cuts.length}>💌 Сделать открытку</button>
            <button className="btn primary" onClick={() => setSaveOpen(true)} disabled={!cuts.length}>💾 Сохранить</button>
          </div>
        </aside>

        <div className="sf-stage">
          <div className="sf-panel">
            <div className="tool-label">Сложенная бумага</div>
            <svg
              ref={svgRef}
              className={`sf-editor tool-${tool}`}
              viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
              style={{ background: bg, aspectRatio: `${view.w} / ${view.h}`, '--sf-ratio': view.w / view.h, ...lineColors(paper) }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onPointerLeave={() => setHover(null)}
            >
              <defs>
                <clipPath id={`${pid}-x`}><path d={cutClipPath(rays)} /></clipPath>
                <mask id={`${pid}-m`} maskUnits="userSpaceOnUse" x="-130" y="-130" width="260" height="260">
                  <rect x="-130" y="-130" width="260" height="260" fill="#fff" />
                  <g fill="#000">
                    {maskCuts.map((c) => <path key={c.id} d={c.d} />)}
                  </g>
                  {(islands.d || slits.length > 0) && (
                    <>
                      <g id={`${pid}-c`} fill="#000" clipPath={`url(#${pid}-x)`}>
                        <g fill="none" stroke="#000" strokeWidth={SLIT_WIDTH} strokeLinecap="round" strokeLinejoin="round">
                          {slits.map((c) => <path key={c.id} d={cutPath(c.pts, true)} />)}
                        </g>
                        {islands.d && <path d={islands.d} stroke="#000" strokeWidth="0.15" />}
                      </g>
                      <use href={`#${pid}-c`} transform={MIRROR_A} />
                      <use href={`#${pid}-c`} transform={mirrorB(rays)} />
                    </>
                  )}
                </mask>
                <path id={`${pid}-w`} d={wedgePath(rays)} fill={paper} mask={`url(#${pid}-m)`} />
              </defs>
              <use href={`#${pid}-w`} />
              <path d={wedgePath(rays)} className="sf-outline" />

              {cuts.map((c) => (
                <path
                  key={c.id}
                  d={cutPath(c.pts, c.open)}
                  data-cut={c.id}
                  className={`sf-cut${c.open ? ' open' : ''}${c.id === selected && tool === 'edit' ? ' selected' : ''}`}
                />
              ))}
              {sel && sel.pts.map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r="1.3" className="sf-handle" data-cut={sel.id} data-vertex={i} />
              ))}
              {draftPoints && (
                <polyline points={draftPoints.map((p) => p.join(',')).join(' ')} className={`sf-draft${tool === 'free' ? ' open' : ''}`} />
              )}
              {tool === 'poly' && draft?.length >= 3 && (
                <circle cx={draft[0][0]} cy={draft[0][1]} r="1.6" className="sf-start" />
              )}
              {tool === 'stamp' && hover && (
                <path d={cutPath(placeShape(shape, hover, size, rotation))} className="sf-ghost" />
              )}
            </svg>
          </div>

          <div className="sf-panel">
            <div className="tool-label">Снежинка</div>
            <img className="sf-preview" src={previewUrl} alt="Развёрнутая снежинка" />
            {islands.count > 0 && (
              <p className="tool-hint">
                ✂️ {islands.count === 1 ? 'Один кусочек отрезался' : `Отрезалось кусочков: ${islands.count}`} — они
                не держатся за снежинку и упали.
              </p>
            )}
          </div>
        </div>
      </div>

      {card && <Postcard svg={resultSvg} picBg={bg} title={title || 'Снежинка'} onClose={() => setCard(false)} />}
      {saveOpen && (
        <SaveDialog
          svg={resultSvg}
          data={{ cuts, paper, bg, rays }}
          defaultTitle={title}
          onClose={() => setSaveOpen(false)}
        />
      )}
    </section>
  );
}

function SaveDialog({ svg, data, defaultTitle, onClose }) {
  const [caption, setCaption] = useState(defaultTitle || '');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await galleryDb.put({
        id: uid(),
        kind: 'snowflake',
        title: caption.trim() || 'Снежинка',
        svg,
        snowflake: data,
        pageTitle: 'Снежинка',
        createdAt: Date.now(),
      });
      setSaved(true);
      celebrate();
      toast('Снежинка сохранена в галерею ❄️');
    } catch (err) {
      console.error(err);
      toast(`Не удалось сохранить 😢 ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={saved ? 'Сохранено!' : 'Сохранить снежинку'} onClose={onClose} clear={saved}>
      <div className="save-preview sf" style={{ background: data.bg }}>
        <img src={svgToDataUrl(svg)} alt="Предпросмотр" />
      </div>
      {saved ? (
        <div className="modal-actions center">
          <button className="btn ghost" onClick={onClose}>Продолжить</button>
          <button className="btn primary" onClick={() => navigate('/gallery/snowflakes')}>Открыть галерею</button>
          <WorkButton />
        </div>
      ) : (
        <form onSubmit={save}>
          <label className="field">
            <span>Подпись</span>
            <input
              autoFocus
              value={caption}
              maxLength={80}
              placeholder="Например: «Снежинка от Маши»"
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
