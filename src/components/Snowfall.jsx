import { useEffect, useMemo, useRef, useState } from 'react';
import { useGallery } from '../hooks/useStore.js';
import { isMine } from '../lib/db.js';
import { buildSnowflakeSvg, randomCuts } from '../lib/snowflake.js';
import { svgToDataUrl } from '../lib/svg.js';
import { ElephantHead, LOOKS, toneStyle } from './Elephant.jsx';

// «Мой снегопад»: слоники водят хоровод вокруг большой ёлки с гирляндой, а сверху падают
// снежинки из галереи — свои или всех (выбор хранится в куки).
// Сцена 1200×700 из слоёв: задний хоровод → ёлка (неподвижная) → передний хоровод → снег.

const SOURCE_COOKIE = 'snowfall-source';
const readSource = () => document.cookie.match(/(?:^|; )snowfall-source=(mine|all)/)?.[1] || 'all';
const writeSource = (v) => {
  document.cookie = `${SOURCE_COOKIE}=${v}; max-age=31536000; path=/; SameSite=Lax`;
};

const FLAKES = 26;
const RANDOM_FLAKES = 6;

// ---------- ёлка ----------

const TX = 600; // ось ёлки
const TIERS = [
  [372, 582, 262],
  [300, 482, 208],
  [230, 392, 152],
  [168, 302, 98],
];
/** Ярус: треугольник с волнистым низом. */
function tierPath(top, bottom, w) {
  let d = `M${TX} ${top}L${TX + w} ${bottom}`;
  const n = 6;
  for (let k = 0; k < n; k++) {
    const x0 = TX + w - (2 * w * k) / n;
    const x1 = TX + w - (2 * w * (k + 1)) / n;
    d += `Q${(x0 + x1) / 2} ${bottom + 16} ${x1} ${bottom}`;
  }
  return `${d}Z`;
}
const LAMP_COLORS = ['#ffd54a', '#ff5d73', '#6fd3ff', '#9bff8a', '#ff9f43'];
/** Гирлянда яруса: провод и лампочки вдоль провисающей кривой. */
function garland([top, bottom, w], t) {
  const h = bottom - top;
  const y0 = top + h * 0.78;
  const y1 = top + h * 0.5;
  const p0 = [TX - w * 0.78, y0];
  const p2 = [TX + w * 0.5, y1];
  const c = [TX - w * 0.1, Math.max(y0, y1) + 34];
  const at = (u) => [
    (1 - u) ** 2 * p0[0] + 2 * (1 - u) * u * c[0] + u * u * p2[0],
    (1 - u) ** 2 * p0[1] + 2 * (1 - u) * u * c[1] + u * u * p2[1],
  ];
  const n = 7 + t;
  return {
    wire: `M${p0[0]} ${p0[1]}Q${c[0]} ${c[1]} ${p2[0]} ${p2[1]}`,
    lamps: Array.from({ length: n }, (_, k) => at((k + 0.5) / n)),
  };
}
const GARLANDS = TIERS.map(garland);
const BALLS = [
  [548, 548, '#e63946'], [664, 540, '#f4c95d'], [610, 560, '#457bd6'], [500, 520, '#b388ff'], [712, 510, '#e85d9a'],
  [560, 456, '#f4c95d'], [652, 446, '#e63946'], [600, 470, '#2a9d8f'], [530, 420, '#457bd6'],
  [580, 362, '#e85d9a'], [632, 350, '#f4c95d'], [556, 318, '#e63946'],
  [602, 268, '#457bd6'], [584, 226, '#f4c95d'],
];
const GIFTS = [
  [470, 590, 46, 34, '#e63946', '#f4c95d'],
  [520, 598, 34, 28, '#457bd6', '#fff'],
  [690, 592, 50, 32, '#2a9d8f', '#ffd54a'],
  [740, 600, 30, 24, '#e85d9a', '#fff'],
];
const STAR = (() => {
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const r = k % 2 ? 15 : 36;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    pts.push(`${(TX + r * Math.cos(a)).toFixed(1)} ${(150 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
})();

function BigTree() {
  return (
    <g>
      <rect x={TX - 22} y="566" width="44" height="40" rx="6" fill="#6b4226" />
      {TIERS.map(([top, bottom, w], t) => (
        <g key={t}>
          <path d={tierPath(top, bottom, w)} fill="#1f6b4f" />
          <path d={`M${TX} ${top}L${TX + w} ${bottom}Q${TX + w / 2} ${bottom + 16} ${TX} ${bottom + 4}Z`} fill="#155540" />
          <path d={`M${TX} ${top + 4}L${TX - w * 0.92} ${bottom - 4}`} stroke="#eef5ff" strokeWidth="5" strokeLinecap="round" opacity=".85" />
          <path d={`M${TX} ${top}L${TX + 16} ${top + 22}Q${TX} ${top + 16} ${TX - 16} ${top + 22}Z`} fill="#f2f7ff" />
        </g>
      ))}
      {BALLS.map(([x, y, c], i) => (
        <g key={i}>
          <rect x={x - 3} y={y - 15} width="6" height="5" rx="1" fill="#c9a227" />
          <circle cx={x} cy={y} r="11" fill={c} />
          <circle cx={x - 4} cy={y - 4} r="3.5" fill="#fff" opacity=".55" />
        </g>
      ))}
      {GARLANDS.map((g, t) => (
        <g key={t}>
          <path d={g.wire} fill="none" stroke="#0e3326" strokeWidth="2.5" />
          {g.lamps.map(([x, y], k) => {
            const cls = `lamp${(k + t) % 3}`;
            const color = LAMP_COLORS[(k + t * 2) % LAMP_COLORS.length];
            return (
              <g key={k} className={cls}>
                <circle cx={x} cy={y + 2} r="11" fill={color} opacity=".28" />
                <circle cx={x} cy={y + 2} r="5.5" fill={color} />
              </g>
            );
          })}
        </g>
      ))}
      <path d={STAR} fill="#ffd54a" stroke="#e0a800" strokeWidth="3" strokeLinejoin="round" />
      {GIFTS.map(([x, y, w, h, c, r], i) => (
        <g key={i}>
          <rect x={x - w / 2} y={y - h} width={w} height={h} rx="3" fill={c} />
          <rect x={x - 4} y={y - h} width="8" height={h} fill={r} opacity=".9" />
          <rect x={x - w / 2} y={y - h * 0.6} width={w} height="6" fill={r} opacity=".9" />
          <path d={`M${x} ${y - h}q-12 -12 -14 -2q6 4 14 2q12 -12 14 -2q-6 4 -14 2`} fill={r} />
        </g>
      ))}
    </g>
  );
}

// ---------- хоровод ----------

const RING = { cx: 600, cy: 612, rx: 335, ry: 74 };
const DANCERS = 12; // столько, чтобы соседям хватало рук
const SCARVES = ['#6c4bd1', '#2a9d8f', '#e85d9a', '#457bd6', '#f4a261', '#8bc34a', '#b5179e', '#e63946'];
const LAP = 26000; // мс на круг
const STEP = 1.7; // шагов в секунду
const SHOULDER = [15, -44]; // плечо слоника в его координатах (ноги — в 0,0)

/** Слоник для хоровода, смотрит вправо. Ноги, голова, руки двигаются из requestAnimationFrame. */
function Dancer({ i, layer, refs }) {
  const look = LOOKS[(i * 3) % LOOKS.length];
  const set = (key) => (el) => {
    ((refs.current[i] ??= [])[layer] ??= {})[key] = el;
  };
  return (
    <g ref={set('root')} style={{ ...toneStyle(look.tone), display: 'none' }}>
      {/* руки — в координатах сцены, тянутся к соседям */}
      {[0, 1].map((k) => (
        <g key={k}>
          <path ref={set(`armO${k}`)} fill="none" stroke="#2b1712" strokeLinecap="round" />
          <path ref={set(`arm${k}`)} fill="none" style={{ stroke: 'var(--ep-body)' }} strokeLinecap="round" />
        </g>
      ))}
      <g ref={set('body')}>
        <ellipse cx="0" cy="1" rx="22" ry="5" fill="rgba(0,0,0,.2)" />
        <path d="M-19 -34q-9 4 -8 14" fill="none" style={{ stroke: 'var(--ep-dark)' }} strokeWidth="3" strokeLinecap="round" />
        {[-9, 9].map((x, k) => (
          <g key={x} ref={set(`leg${k}`)}>
            <rect x={x - 6} y="-20" width="12" height="20" rx="5" style={{ fill: 'var(--ep-dark)' }} />
            <rect x={x - 6} y="-4" width="12" height="4" rx="2" fill="#f6e6d8" />
          </g>
        ))}
        <ellipse cx="0" cy="-34" rx="20" ry="22" style={{ fill: 'var(--ep-body)' }} />
        <ellipse cx="3" cy="-30" rx="11" ry="14" style={{ fill: 'var(--ep-light)' }} opacity=".8" />
        <g ref={set('head')}>
          <ElephantHead scarf={SCARVES[i % SCARVES.length]} look={look} />
        </g>
      </g>
      {[0, 1].map((k) => (
        <circle key={k} ref={set(`hand${k}`)} style={{ fill: 'var(--ep-body)' }} stroke="#2b1712" />
      ))}
    </g>
  );
}

function useRoundDance(refs) {
  useEffect(() => {
    const order = [[], []];
    const place = (t) => {
      const angle = (t / LAP) * Math.PI * 2;
      const st = DANCERS_STATE.map((_, i) => {
        const a = angle + (i / DANCERS) * Math.PI * 2;
        const depth = (Math.sin(a) + 1) / 2;
        const s = 1.1 + 0.4 * depth;
        const p = (t / 1000) * STEP * Math.PI + i * 1.3;
        const bob = Math.abs(Math.sin(p)) * 3 * s;
        return { a, s, p, front: Math.sin(a) > 0, x: RING.cx + RING.rx * Math.cos(a), y: RING.cy + RING.ry * Math.sin(a) - bob };
      });
      // руки встречаются посередине между плечами соседей
      const shoulder = (d, toward) => [d.x + Math.sign(toward - d.x || 1) * SHOULDER[0] * d.s, d.y + SHOULDER[1] * d.s];
      const hands = st.map((d, i) => {
        const n = st[(i + 1) % DANCERS];
        const a = shoulder(d, n.x);
        const b = shoulder(n, d.x);
        return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 10 * ((d.s + n.s) / 2)];
      });
      st.forEach((d, i) => {
        const layer = d.front ? 1 : 0;
        const el = refs.current[i]?.[layer];
        const other = refs.current[i]?.[1 - layer];
        if (!el?.root) return;
        if (other?.root) other.root.style.display = 'none';
        el.root.style.display = '';
        // спереди идут влево — смотрят влево; сзади — вправо
        el.body.setAttribute('transform', `translate(${d.x} ${d.y}) scale(${d.front ? -d.s : d.s} ${d.s})`);
        el.leg0.setAttribute('transform', `translate(0 ${-Math.max(0, Math.sin(d.p)) * 6})`);
        el.leg1.setAttribute('transform', `translate(0 ${-Math.max(0, -Math.sin(d.p)) * 6})`);
        el.head.setAttribute('transform', `translate(0 -64) rotate(${Math.sin(d.p) * 6}) scale(1.08)`);
        const prev = st[(i + DANCERS - 1) % DANCERS];
        [
          [hands[(i + DANCERS - 1) % DANCERS], prev.x],
          [hands[i], st[(i + 1) % DANCERS].x],
        ].forEach(([h, toward], k) => {
          const [sx, sy] = shoulder(d, toward);
          const path = `M${sx.toFixed(1)} ${sy.toFixed(1)}Q${((sx + h[0]) / 2).toFixed(1)} ${(Math.max(sy, h[1]) + 8 * d.s).toFixed(1)} ${h[0].toFixed(1)} ${h[1].toFixed(1)}`;
          el[`armO${k}`].setAttribute('d', path);
          el[`armO${k}`].setAttribute('stroke-width', (9.5 * d.s).toFixed(1));
          el[`arm${k}`].setAttribute('d', path);
          el[`arm${k}`].setAttribute('stroke-width', (6.5 * d.s).toFixed(1));
          el[`hand${k}`].setAttribute('cx', h[0].toFixed(1));
          el[`hand${k}`].setAttribute('cy', h[1].toFixed(1));
          el[`hand${k}`].setAttribute('r', (5.5 * d.s).toFixed(1));
          el[`hand${k}`].setAttribute('stroke-width', (1.5 * d.s).toFixed(1));
        });
      });
      // кто ниже на экране — тот ближе: перекладываем по глубине, только когда порядок поменялся
      [0, 1].forEach((layer) => {
        const ids = st
          .map((d, i) => [d.y, i])
          .filter(([, i]) => (st[i].front ? 1 : 0) === layer)
          .sort((a, b) => a[0] - b[0])
          .map(([, i]) => i);
        if (ids.join() === order[layer].join()) return;
        order[layer] = ids;
        ids.forEach((i) => {
          const root = refs.current[i]?.[layer]?.root;
          root?.parentNode.appendChild(root);
        });
      });
    };
    place(0);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf;
    const start = performance.now();
    const tick = (now) => {
      place(now - start);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [refs]);
}
const DANCERS_STATE = Array.from({ length: DANCERS });

// ---------- снег из снежинок галереи ----------

function useFlakeUrls(source) {
  const gallery = useGallery();
  const random = useMemo(
    () => Array.from({ length: RANDOM_FLAKES }, () => svgToDataUrl(buildSnowflakeSvg({ cuts: randomCuts(), paper: '#ffffff', bg: null }))),
    []
  );
  return useMemo(() => {
    const flakes = (gallery || []).filter((i) => i.kind === 'snowflake' && i.snowflake);
    const all = flakes.length;
    const mine = flakes.filter((i) => isMine(i.id));
    const list = source === 'mine' ? mine : flakes;
    // перемешиваем, чтобы при большом выборе падали разные
    const shuffled = [...list].sort(() => Math.random() - 0.5).slice(0, FLAKES);
    const urls = shuffled.map((i) => svgToDataUrl(buildSnowflakeSvg({ ...i.snowflake, bg: null })));
    return { urls: urls.length ? urls : random, mine: mine.length, all, loading: !gallery };
  }, [gallery, source, random]);
}

function FlakeLayer({ urls }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: FLAKES }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 22 + Math.random() * 38,
        duration: 11 + Math.random() * 13,
        delay: -Math.random() * 24,
        drift: (Math.random() - 0.5) * 180,
        spin: (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 360),
        opacity: 0.6 + Math.random() * 0.4,
      })),
    []
  );
  return (
    <div className="sfall-snow" aria-hidden>
      {flakes.map((f) => (
        <img
          key={f.id}
          src={urls[f.id % urls.length]}
          alt=""
          className="flake-img"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            '--drift': `${f.drift}px`,
            '--spin': `${f.spin}deg`,
          }}
        />
      ))}
    </div>
  );
}

// ---------- страница ----------

const SKY_STARS = Array.from({ length: 70 }, (_, i) => [(i * 211) % 1200, (i * 89) % 380, 0.7 + ((i * 7) % 5) / 4]);

export default function Snowfall({ onClose }) {
  const [source, setSource] = useState(readSource);
  const { urls, mine, all, loading } = useFlakeUrls(source);
  const refs = useRef([]);
  useRoundDance(refs);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const choose = (v) => {
    writeSource(v);
    setSource(v);
  };
  const noMine = source === 'mine' && !loading && !mine;
  const noAll = source === 'all' && !loading && !all;

  return (
    <div className="sfall" role="dialog" aria-modal="true" aria-label="Мой снегопад">
      <div className="fair-stage">
        <svg className="fair-layer" viewBox="0 0 1200 700" aria-hidden>
          {SKY_STARS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" className={i % 4 ? undefined : 'twinkle'} />)}
          <circle cx="1060" cy="100" r="42" fill="#fff6d5" />
          <circle cx="1076" cy="88" r="38" fill="#14295a" opacity=".92" />
          <path d="M-600 700V500H0Q200 440 380 480T760 470T1200 480H1800V700Z" fill="#2c4f85" />
          <path d="M-600 700V560H0Q300 520 600 552T1200 548H1800V700Z" fill="#dfe9f8" />
          <ellipse cx="600" cy="625" rx="470" ry="92" fill="#eef4fc" />
          <ellipse cx="600" cy="612" rx="352" ry="70" fill="none" stroke="#cddcf1" strokeWidth="6" />
        </svg>
        <svg className="fair-layer fair-live" viewBox="0 0 1200 700" aria-hidden>
          {DANCERS_STATE.map((_, i) => <Dancer key={i} i={i} layer={0} refs={refs} />)}
        </svg>
        <svg className="fair-layer" viewBox="0 0 1200 700" aria-hidden>
          <BigTree />
        </svg>
        <div className="sfall-star-glow" aria-hidden />
        <svg className="fair-layer fair-live" viewBox="0 0 1200 700" aria-hidden>
          {DANCERS_STATE.map((_, i) => <Dancer key={i} i={i} layer={1} refs={refs} />)}
        </svg>
      </div>
      <FlakeLayer urls={urls} />
      <div className="sfall-head">
        <div>
          <h2>❄️ Мой снегопад</h2>
          <div className="sfall-source" role="radiogroup" aria-label="Чьи снежинки падают">
            {[
              ['mine', `Мои снежинки${loading ? '' : ` · ${mine}`}`],
              ['all', `Снежинки всех${loading ? '' : ` · ${all}`}`],
            ].map(([v, label]) => (
              <button key={v} type="button" role="radio" aria-checked={source === v} className={source === v ? 'active' : ''} onClick={() => choose(v)}>
                {label}
              </button>
            ))}
          </div>
          {(noMine || noAll) && (
            <p className="sfall-note">
              {noMine ? 'У тебя пока нет снежинок в галерее — падают случайные. ' : 'В галерее пока нет снежинок — падают случайные. '}
              <a href="#/snowflake">Вырезать снежинку →</a>
            </p>
          )}
        </div>
        <button className="icon-btn big" onClick={onClose} aria-label="Закрыть">
          ✕
        </button>
      </div>
    </div>
  );
}
