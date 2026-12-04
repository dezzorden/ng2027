import { useEffect, useRef, useState } from 'react';
import { ElephantHead, LOOKS } from './Elephant.jsx';

// Маленькие сюрпризы «Моего снегопада»: подарки под ёлкой, луна с северным сиянием,
// сани Деда Мороза, сила снегопада и ветер от наклона телефона.
// Всё движется CSS-трансформациями и прозрачностью — видеокарта двигает готовые картинки без перерисовки.

const rnd = (a, b) => a + Math.random() * (b - a);
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const CONFETTI_COLORS = ['#f4c95d', '#e63946', '#2a9d8f', '#8ecae6', '#ff8fab', '#b388ff', '#7dff6a'];

// ---------- сила снегопада ----------

export const LEVELS = [
  { id: 'light', icon: '❄', label: 'Лёгкий снег', count: 12, speed: 1.3, wind: 0 },
  { id: 'snow', icon: '❄❄', label: 'Снегопад', count: 26, speed: 1, wind: 0 },
  { id: 'storm', icon: '❄❄❄', label: 'Метель', count: 40, speed: 0.55, wind: 12 },
];
const LEVEL_COOKIE = 'snowfall-level';
export const readLevel = () => {
  const id = document.cookie.match(/(?:^|; )snowfall-level=(\w+)/)?.[1];
  const i = LEVELS.findIndex((l) => l.id === id);
  return i < 0 ? 1 : i;
};
export const writeLevel = (i) => {
  document.cookie = `${LEVEL_COOKIE}=${LEVELS[i].id}; max-age=31536000; path=/; SameSite=Lax`;
};

/** Ветер: наклон телефона (и постоянный ветер метели) наклоняет весь слой снега — одной трансформацией. */
export function useWind(ref, level) {
  const base = useRef(0);
  const tilt = useRef(0);
  const apply = () => {
    const deg = Math.max(-18, Math.min(18, base.current + tilt.current));
    if (ref.current) ref.current.style.transform = `skewX(${deg.toFixed(1)}deg)`;
  };
  useEffect(() => {
    base.current = LEVELS[level].wind;
    apply();
  });
  useEffect(() => {
    const onTilt = (e) => {
      if (e.gamma == null) return;
      const angle = screen.orientation?.angle ?? window.orientation ?? 0;
      const side = angle === 90 ? e.beta : angle === -90 || angle === 270 ? -e.beta : e.gamma;
      // наклон вправо — снег сносит вправо; мелкое дрожание рук не считаем
      const next = Math.abs(side) < 4 ? 0 : side * 0.45;
      if (Math.abs(next - tilt.current) > 1) {
        tilt.current = next;
        apply();
      }
    };
    window.addEventListener('deviceorientation', onTilt);
    return () => window.removeEventListener('deviceorientation', onTilt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** iPhone спрашивает разрешение на датчик наклона — только после нажатия. */
export function askTiltPermission() {
  const D = window.DeviceOrientationEvent;
  if (typeof D?.requestPermission === 'function' && !askTiltPermission.done) {
    askTiltPermission.done = true;
    D.requestPermission().catch(() => {});
  }
}

// ---------- подарки под ёлкой ----------

/** Подарок — кнопка поверх сцены (координаты сцены 1200×700, 1cqw = 12 единиц). Крышка подпрыгивает. */
export function Gift({ g: [x, y, w, h, c, r], i, refs, z }) {
  const [open, setOpen] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const vb = [x - w / 2 - 14, y - h - 22, w + 28, h + 22];
  const lid = h * 0.26;
  const click = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    refs.current.openGift?.(i, rect.left + rect.width / 2, rect.top + rect.height * 0.35);
    setOpen(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 1600);
  };
  return (
    <button
      type="button"
      className={`sf-gift${open ? ' open' : ''}`}
      style={{ left: `${vb[0] / 12}cqw`, top: `${vb[1] / 12}cqw`, width: `${vb[2] / 12}cqw`, height: `${vb[3] / 12}cqw`, zIndex: z }}
      onClick={click}
      aria-label="Открыть подарок"
    >
      <svg viewBox={vb.join(' ')} aria-hidden>
        <rect x={x - w / 2} y={y - h + lid} width={w} height={h - lid} rx="3" fill={c} />
        <rect x={x - 4} y={y - h + lid} width="8" height={h - lid} fill={r} opacity=".9" />
        <rect x={x - w / 2} y={y - h * 0.55} width={w} height="6" fill={r} opacity=".9" />
        <g className="sf-gift-lid">
          <rect x={x - w / 2 - 3} y={y - h} width={w + 6} height={lid} rx="3" fill={c} />
          <rect x={x - w / 2 - 3} y={y - h + lid - 3} width={w + 6} height="3" fill="rgba(0,0,0,.18)" />
          <rect x={x - 4} y={y - h} width="8" height={lid} fill={r} opacity=".9" />
          <path d={`M${x} ${y - h}q-12 -12 -14 -2q6 4 14 2q12 -12 14 -2q-6 4 -14 2`} fill={r} />
        </g>
      </svg>
    </button>
  );
}

// ---------- луна и северное сияние ----------

export function Moon({ onClick, glow }) {
  return (
    <button type="button" className={`sf-moon${glow ? ' glow' : ''}`} onClick={onClick} aria-label="Луна">
      <svg viewBox="0 0 100 100" aria-hidden>
        <defs>
          <mask id="sf-moon-cut">
            <rect width="100" height="100" fill="#fff" />
            <circle cx="66" cy="38" r="34" fill="#000" />
          </mask>
        </defs>
        <circle className="sf-moon-halo" cx="50" cy="50" r="48" />
        <circle cx="50" cy="50" r="36" fill="#fff6d5" mask="url(#sf-moon-cut)" />
      </svg>
    </button>
  );
}

/** Сияние: три мягкие ленты, которые колышутся и через несколько секунд гаснут. */
export function Aurora({ run }) {
  if (!run) return null;
  return (
    <div key={run} className="sf-aurora" aria-hidden>
      <i />
      <i />
      <i />
    </div>
  );
}

// ---------- сани Деда Мороза ----------

const SANTA_LOOK = LOOKS[0];
// искорки шлейфа: каждая улетает назад и вниз и гаснет; задержки раскиданы, чтобы шлейф был сплошным
const MAGIC = Array.from({ length: 30 }, (_, i) => ({
  ch: i % 3 ? '•' : '✦',
  dx: -(80 + ((i * 53) % 170)),
  dy: -12 + ((i * 29) % 70),
  delay: -((i * 0.061) % 1.8),
  size: i % 3 ? 8 + (i % 5) : 14 + (i % 7),
}));
// искорки из-под копыт оленей — короче и мельче
const HOOVES = Array.from({ length: 10 }, (_, i) => ({
  ch: i % 2 ? '•' : '✦',
  dx: -(40 + ((i * 31) % 60)),
  dy: 6 + ((i * 17) % 30),
  delay: -((i * 0.11) % 1.1),
  size: i % 2 ? 6 + (i % 3) : 10 + (i % 4),
}));

/** Сани пролетают по небу время от времени. Нажал — сбрасывают подарок (один за пролёт). */
export function Sleigh({ onDrop }) {
  const [pass, setPass] = useState(0);
  const [dropped, setDropped] = useState(false);
  const timer = useRef(0);
  useEffect(() => {
    if (reduceMotion()) return undefined;
    timer.current = setTimeout(() => setPass(1), 9000);
    return () => clearTimeout(timer.current);
  }, []);
  const end = () => {
    setPass(0);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setDropped(false);
      setPass((n) => n + 1);
    }, rnd(30000, 55000));
  };
  if (!pass) return null;
  // летим чуть ниже шапки страницы, чтобы текст не закрывал сани (шапка разной высоты на разных экранах)
  const head = document.querySelector('.sfall-head > div')?.getBoundingClientRect().bottom || 0;
  const top = Math.min(Math.max(head + 24, window.innerHeight * 0.12), window.innerHeight * 0.45);
  const click = (e) => {
    if (dropped) return;
    setDropped(true);
    const r = e.currentTarget.getBoundingClientRect();
    onDrop(r.left + r.width * 0.22, r.top + r.height * 0.55);
  };
  return (
    <button type="button" key={pass} className="sf-sleigh" style={{ top }} onClick={click} onAnimationEnd={(e) => e.target === e.currentTarget && end()} aria-label="Сани Деда Мороза">
      <span className="sf-sleigh-body">
      {/* волшебство: золотое свечение под санями и шлейф звёздной пыли */}
      <span className="sf-magic-glow" aria-hidden />
      {[
        ['sf-magic', MAGIC],
        ['sf-magic sf-hooves', HOOVES],
      ].map(([cls, parts]) => (
        <span key={cls} className={cls} aria-hidden>
          {parts.map((m, i) => (
            <i key={i} style={{ '--dx': `${m.dx}px`, '--dy': `${m.dy}px`, animationDelay: `${m.delay}s`, fontSize: m.size }}>
              {m.ch}
            </i>
          ))}
        </span>
      ))}
      <svg viewBox="0 0 260 90" aria-hidden>
        {/* упряжка */}
        <path d="M108 58 L170 52 M108 62 L212 54" stroke="#c9a227" strokeWidth="1.6" fill="none" />
        {/* олени: место — в атрибуте внешней группы, галоп — CSS на внутренних (иначе анимация затирает место) */}
        {[168, 212].map((x, k) => (
          <g key={x} transform={`translate(${x} ${k ? 40 : 44})`}>
            <g className={`sf-deer${k ? ' sf-deer-2' : ''}`}>
              <path className="sf-leg-b" d="M4 14 l-3 15 M10 15 l1 14" stroke="#6b4220" strokeWidth="3" strokeLinecap="round" />
              <path className="sf-leg-f" d="M20 15 l-2 14 M25 14 l4 15" stroke="#6b4220" strokeWidth="3" strokeLinecap="round" />
              <path d="M0 6 q14 -6 28 0 q2 8 -2 12 h-24 q-4 -4 -2 -12z" fill="#9a6232" />
              <path d="M2 7 q-6 -2 -6 -6" stroke="#9a6232" strokeWidth="3" fill="none" strokeLinecap="round" />
              <path d="M26 6 q4 -10 10 -12 q6 2 6 8 q-4 4 -10 4z" fill="#a86d38" />
              <circle cx="41" cy="2" r="2.6" fill={k ? '#e63946' : '#2b1712'} />
              {k > 0 && <circle cx="41" cy="2" r="6" fill="#ff6b6b" opacity=".35" />}
              <circle cx="34" cy="-2" r="1.2" fill="#2b1712" />
              <path d="M32 -6 l-3 -9 l-4 -2 M29 -15 l3 -4 M36 -6 l2 -10 l4 -2" stroke="#6b4220" strokeWidth="2" fill="none" strokeLinecap="round" />
            </g>
          </g>
        ))}
        {/* сани */}
        <path d="M14 70 h104 q10 0 12 -8" stroke="#c9a227" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M20 66 q-8 -24 8 -32 h40 q6 0 8 6 l6 14 h30 q6 0 6 6 v6z" fill="#c1121f" />
        <path d="M24 62 q-4 -16 6 -22" stroke="#f4c95d" strokeWidth="2.5" fill="none" />
        {/* мешок с подарками */}
        <path d="M30 36 q-4 -22 14 -24 q16 2 12 24z" fill="#8d5a2b" />
        <rect x="34" y="14" width="10" height="8" rx="1" fill="#2a9d8f" />
        <rect x="44" y="18" width="8" height="7" rx="1" fill="#e85d9a" />
        <g transform="translate(78 30) scale(.85)">
          <ElephantHead scarf="#e63946" look={SANTA_LOOK} />
        </g>
      </svg>
      </span>
    </button>
  );
}

// ---------- эффекты поверх сцены ----------

export const fxConfetti = (x, y) => ({
  type: 'confetti',
  x,
  y,
  ms: 1500,
  parts: Array.from({ length: 26 }, (_, i) => ({
    c: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    dx: rnd(-120, 120),
    dy: rnd(-170, -60),
    r: rnd(-540, 540),
    w: rnd(5, 9),
  })),
});
export const fxNotes = (x, y) => ({
  type: 'notes',
  x,
  y,
  ms: 2600,
  parts: Array.from({ length: 6 }, (_, i) => ({ ch: i % 2 ? '♫' : '♪', dx: rnd(-50, 50), delay: i * 0.25 })),
});
export const fxGold = () => ({
  type: 'gold',
  ms: 3400,
  parts: Array.from({ length: 36 }, () => ({ left: rnd(0, 100), delay: rnd(0, 1.2), size: rnd(4, 9), dur: rnd(1.8, 2.6) })),
});
export const fxJack = (x, y) => ({ type: 'jack', x, y, ms: 2000, look: LOOKS[(Math.random() * LOOKS.length) | 0] });
export const fxSay = (x, y, text, ms = 2600) => ({ type: 'say', x, y, text, ms });
export const fxDrop = (x, y, fall) => ({ type: 'drop', x, y, fall, ms: 1500 });
export const fxLetter = (x, y, tx, ty) => ({ type: 'letter', x, y, dx: tx - x, dy: ty - y, ms: 1600 });

export function FxLayer({ fx }) {
  return (
    <div className="sf-fx" aria-hidden>
      {fx.map((f) => {
        const at = { left: f.x, top: f.y };
        switch (f.type) {
          case 'confetti':
            return (
              <div key={f.id} className="sf-confetti" style={at}>
                {f.parts.map((p, i) => (
                  <i key={i} style={{ background: p.c, width: p.w, height: p.w * 0.5, '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--r': `${p.r}deg` }} />
                ))}
              </div>
            );
          case 'notes':
            return (
              <div key={f.id} className="sf-notes" style={at}>
                {f.parts.map((p, i) => (
                  <i key={i} style={{ '--dx': `${p.dx}px`, animationDelay: `${p.delay}s` }}>
                    {p.ch}
                  </i>
                ))}
              </div>
            );
          case 'gold':
            return (
              <div key={f.id} className="sf-gold">
                {f.parts.map((p, i) => (
                  <i key={i} style={{ left: `${p.left}%`, width: p.size, height: p.size, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }} />
                ))}
              </div>
            );
          case 'jack':
            return (
              <div key={f.id} className="sf-jack" style={at}>
                <svg viewBox="-34 -46 68 70">
                  <ElephantHead scarf="#2a9d8f" look={f.look} />
                </svg>
                <span>Ку-ку!</span>
              </div>
            );
          case 'say':
            return (
              <div key={f.id} className="sf-say" style={at}>
                {f.text}
              </div>
            );
          case 'drop':
            return (
              <div key={f.id} className="sf-drop" style={{ ...at, '--fall': `${f.fall}px` }}>
                <svg viewBox="-16 -20 32 34">
                  <path d="M-12 -14 q12 -12 24 0" fill="none" stroke="#fff" strokeWidth="1.2" />
                  <rect x="-10" y="-6" width="20" height="18" rx="2" fill="#e63946" />
                  <rect x="-2" y="-6" width="4" height="18" fill="#f4c95d" />
                  <path d="M0 -6q-7 -7 -8 -1q3 2 8 1q7 -7 8 -1q-3 2 -8 1" fill="#f4c95d" />
                </svg>
              </div>
            );
          case 'letter':
            return (
              <div key={f.id} className="sf-letter" style={{ ...at, '--dx': `${f.dx}px`, '--dy': `${f.dy}px` }}>
                ✉️
              </div>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
