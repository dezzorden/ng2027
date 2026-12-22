import { RouteLink } from '../lib/router.js';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useGallery } from '../hooks/useStore.js';
import { isMine } from '../lib/db.js';
import { buildSnowflakeSvg, randomCuts } from '../lib/snowflake.js';
import { svgToDataUrl } from '../lib/svg.js';
import { celebrate } from '../lib/celebrate.js';
import { boop, chime, jingle, melody, moonChime, pop } from '../lib/sfx.js';
import { ElephantHead, LOOKS, toneStyle } from './Elephant.jsx';
import MagicCursor from './MagicCursor.jsx';
import QuickBar from './QuickBar.jsx';
import { unlock } from '../lib/secrets.js';
import { watchSpeed } from '../lib/prefs.js';
import { toast } from './Toasts.jsx';
import Fireworks from './Fireworks.jsx';
import { Wardrobe, lookOf, readMine, saveMine } from './MyElephant.jsx';
import { Forest, Hill, House, LetterForm, Mailbox, Sledder, Snowman, WishStars, addLetter, readLetters } from './SnowfallSides.jsx';
import {
  Aurora, FxLayer, Gift, LEVELS, Moon, Sleigh, askTiltPermission, fxConfetti, fxDrop, fxGold, fxJack, fxLetter, fxNotes, fxSay,
  readLevel, useWind, writeLevel,
} from './SnowfallFun.jsx';

// «Мой снегопад»: слоники водят хоровод вокруг большой ёлки с гирляндой, а сверху падают
// снежинки из галереи — свои или всех (выбор хранится в куки).
// Сцена 1200×700 из слоёв: задний хоровод → ёлка (неподвижная) → передний хоровод → снег.

const SOURCE_COOKIE = 'snowfall-source';
const readSource = () => document.cookie.match(/(?:^|; )snowfall-source=(mine|all)/)?.[1] || 'all';
const writeSource = (v) => {
  document.cookie = `${SOURCE_COOKIE}=${v}; max-age=31536000; path=/; SameSite=Lax`;
};

const FLAKES = 40; // сколько падает — зависит от силы снегопада (LEVELS)
const RANDOM_FLAKES = 6;

// ---------- ёлка ----------

const TX = 600; // ось ёлки
const STAR_Y = 74;

// Ярусы снизу вверх: [верх, низ, полуширина]. Каждый — треугольник с волнистым низом.
const TIERS = [
  [418, 590, 240],
  [352, 524, 222],
  [288, 456, 196],
  [228, 384, 166],
  [172, 310, 132],
  [124, 236, 98],
  [86, 168, 62],
];
const LOBE = 26; // ширина «лапы» на краю яруса
const lobes = (w) => Math.max(4, Math.round((2 * w) / LOBE));
/** Ярус: треугольник с волнистым низом из округлых лап. */
function tierPath(top, bottom, w) {
  let d = `M${TX} ${top}L${TX + w} ${bottom}`;
  const n = lobes(w);
  for (let k = 0; k < n; k++) {
    const x0 = TX + w - (2 * w * k) / n;
    const x1 = TX + w - (2 * w * (k + 1)) / n;
    d += `Q${(x0 + x1) / 2} ${bottom + 15} ${x1} ${bottom}`;
  }
  return `${d}Z`;
}
/** Полуширина силуэта ёлки на высоте y. */
const hwAt = (y) => Math.max(0, ...TIERS.map(([t, b, w]) => (y >= t && y <= b ? (w * (y - t)) / (b - t) : 0)));

const quad = (p0, c, p2) => ({
  at: (u) => [
    (1 - u) ** 2 * p0[0] + 2 * (1 - u) * u * c[0] + u * u * p2[0],
    (1 - u) ** 2 * p0[1] + 2 * (1 - u) * u * c[1] + u * u * p2[1],
  ],
  angle: (u) =>
    (Math.atan2(2 * (1 - u) * (c[1] - p0[1]) + 2 * u * (p2[1] - c[1]), 2 * (1 - u) * (c[0] - p0[0]) + 2 * u * (p2[0] - c[0])) * 180) / Math.PI,
  d: `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`,
});

// гирлянды-огоньки: провисающие нитки над краем каждого яруса
const BULB_COLORS = ['#ff4d5e', '#ffd23f', '#4dc3ff', '#7dff6a', '#ff7ad9', '#ffa23f'];
const LIGHTS = TIERS.slice(0, -1).map(([top, bottom, w], t) => {
  const y = top + (bottom - top) * 0.86;
  const span = ((w * (y - top)) / (bottom - top)) * 0.94;
  const tilt = t % 2 ? 6 : -6;
  const q = quad([TX - span, y + tilt], [TX, y + 16], [TX + span, y - tilt]);
  const n = Math.max(5, Math.round((2 * span) / 24));
  return { d: q.d, bulbs: Array.from({ length: n }, (_, k) => q.at((k + 0.5) / n)) };
});

// игрушки: шары разных цветов с бликом
const ORNAMENT_COLORS = [
  ['#ff6b6b', '#b3121f'],
  ['#ffe08a', '#c98a00'],
  ['#7cc7ff', '#1f5fae'],
  ['#d6a8ff', '#6c2bb5'],
  ['#ff9fd2', '#c2185b'],
  ['#9af0c8', '#1b8a5a'],
];
const ORNAMENTS = TIERS.flatMap(([top, bottom, w], t) => {
  const y = top + (bottom - top) * 0.6;
  const hw = (w * (y - top)) / (bottom - top);
  const us = t > 4 ? [-0.35, 0.4] : [-0.62, -0.08, 0.5];
  return us.map((u, k) => [TX + (u + (t % 2 ? 0.1 : 0)) * hw, y + (k % 2) * 8, (t * 2 + k) % ORNAMENT_COLORS.length, t < 3 ? 11 : 9]);
});
// карамельные трости и бантики — по паре на ярусах
const CANES = [[470, 506, -14], [742, 440, 16], [548, 300, -10]];
const BOWS = [[688, 545], [512, 410], [662, 262], [600, 200]];
// искорки, которые мерцают вместе с огоньками
const SPARKLES = [[560, 150], [652, 214], [500, 330], [700, 360], [585, 470], [440, 520], [760, 515], [630, 560]];

// ---------- флажки с надписью ----------
// Наклоны рядов — как на наброске: «web» чуть вверх вправо, «Tech» провисает к правому краю,
// «DepARTMeNT» круто вверх вправо. Концы верёвок лежат на ёлке (85% ширины силуэта на своей высоте),
// поэтому флажки не висят в воздухе. Флажки только с буквами, ровно по середине ряда.
const ROWS = [
  { text: 'web', y: 222, slope: -0.14, sag: 6, flag: [38, 50], font: 28, gap: 1.18 },
  { text: 'Tech', y: 300, slope: 0.08, sag: 22, flag: [38, 50], font: 28, gap: 1.18 },
  { text: 'DepARTMeNT', y: 410, slope: -0.25, sag: 12, flag: [30, 44], font: 21, gap: 1.08 },
];
const BUNTING = ROWS.map((row) => {
  let span = 2 * 0.85 * hwAt(row.y);
  let yL;
  let yR;
  for (let i = 0; i < 3; i++) {
    yL = row.y - (row.slope * span) / 2;
    yR = row.y + (row.slope * span) / 2;
    span = 0.85 * (hwAt(yL) + hwAt(yR));
  }
  const p0 = [TX - 0.85 * hwAt(yL), yL];
  const p2 = [TX + 0.85 * hwAt(yR), yR];
  const q = quad(p0, [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2 + 2 * row.sag], p2);
  const len = p2[0] - p0[0];
  const n = row.text.length;
  // шаг флажков: вплотную (gap × ширина), но не шире, чем позволяет верёвка
  const step = Math.min((row.flag[0] * row.gap) / len, 0.94 / n);
  const w = Math.min(row.flag[0], step * len * 0.92);
  const k0 = w / row.flag[0];
  return {
    d: q.d,
    w,
    h: row.flag[1] * k0,
    font: row.font * k0,
    flags: [...row.text].map((ch, k) => {
      const u = 0.5 + (k - (n - 1) / 2) * step;
      const [x, y] = q.at(u);
      return { ch, x, y, angle: q.angle(u) };
    }),
  };
});

function Bunting() {
  return BUNTING.map((row, r) => (
    <g key={r}>
      <path d={row.d} fill="none" stroke="#b8860b" strokeWidth="2" strokeLinecap="round" />
      {row.flags.map((f, k) => (
        <g key={k} transform={`translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${f.angle.toFixed(1)})`}>
          {/* вымпел: прямой верх на верёвке, острый низ */}
          <path
            d={`M${-row.w / 2} 0H${row.w / 2}L${row.w * 0.44} ${row.h * 0.6}L0 ${row.h}L${-row.w * 0.44} ${row.h * 0.6}Z`}
            fill="url(#flag-fill)"
            stroke="#d99a1e"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <text
            y={row.h * 0.46}
            textAnchor="middle"
            fontSize={row.font}
            fontWeight="800"
            fill="#d33a26"
            fontFamily="'Comic Sans MS', 'Chalkboard SE', Nunito, sans-serif"
          >
            {f.ch}
          </text>
        </g>
      ))}
    </g>
  ));
}

const GIFTS = [
  [478, 600, 50, 38, '#e63946', '#f4c95d'],
  [528, 606, 36, 28, '#457bd6', '#fff'],
  [676, 604, 54, 36, '#2a9d8f', '#ffd54a'],
  [728, 608, 32, 26, '#e85d9a', '#fff'],
];
const starPath = (cx, cy, r1, r2) => {
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const r = k % 2 ? r2 : r1;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
};
const STAR = starPath(TX, STAR_Y, 38, 16);
const sparkle = (x, y, r) => `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;

// Ёлка разложена на три слоя: основа (ярусы с градиентами), огоньки с искорками и украшения.
// Огоньки мигают дважды в секунду — в отдельном лёгком слое мигание не перерисовывает всю ёлку.
function TreeBase() {
  return (
    <g>
      <defs>
        <linearGradient id="tree-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3fa463" />
          <stop offset="1" stopColor="#1f6f43" />
        </linearGradient>
        <linearGradient id="flag-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe17a" />
          <stop offset="1" stopColor="#f5b83a" />
        </linearGradient>
        <linearGradient id="star-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3a6" />
          <stop offset="1" stopColor="#f6b400" />
        </linearGradient>
        {ORNAMENT_COLORS.map(([light, dark], i) => (
          <radialGradient key={i} id={`orn-${i}`} cx=".35" cy=".35" r=".75">
            <stop offset="0" stopColor="#fff" stopOpacity=".95" />
            <stop offset=".18" stopColor={light} />
            <stop offset="1" stopColor={dark} />
          </radialGradient>
        ))}
      </defs>
      {/* юбка под ёлкой и ствол */}
      <ellipse cx={TX} cy="598" rx="150" ry="20" fill="#b7202e" />
      <ellipse cx={TX} cy="594" rx="150" ry="16" fill="#d7303f" />
      {Array.from({ length: 13 }, (_, k) => (
        <circle key={k} cx={TX - 138 + k * 23} cy={598 + Math.sin((k / 12) * Math.PI) * 10} r="4" fill="#fff" />
      ))}
      <rect x={TX - 18} y="566" width="36" height="30" rx="5" fill="#6b4226" />
      {/* ярусы: заливка, тень справа, снег на лапах */}
      {TIERS.map(([top, bottom, w], t) => {
        const n = lobes(w);
        return (
          <g key={t}>
            <path d={tierPath(top, bottom, w)} fill="url(#tree-fill)" />
            <path d={`M${TX} ${top}L${TX + w} ${bottom}Q${TX + w / 2} ${bottom + 15} ${TX} ${bottom + 6}Z`} fill="#0f4a2b" opacity=".35" />
            <path d={`M${TX - 6} ${top + 10}L${TX - w * 0.78} ${bottom - 8}`} stroke="#7fd08f" strokeWidth="3" strokeLinecap="round" opacity=".45" />
            {/* снег на кончиках лап: серп вдоль каждой волны края */}
            <path
              d={Array.from({ length: n }, (_, k) => {
                const x0 = TX + w - (2 * w * k) / n;
                const x1 = TX + w - (2 * w * (k + 1)) / n;
                const xm = (x0 + x1) / 2;
                return `M${x0.toFixed(1)} ${bottom}Q${xm.toFixed(1)} ${bottom + 15} ${x1.toFixed(1)} ${bottom}Q${xm.toFixed(1)} ${bottom + 4} ${x0.toFixed(1)} ${bottom}Z`;
              }).join('')}
              fill="#f4f9ff"
              opacity=".95"
            />
          </g>
        );
      })}
    </g>
  );
}

/** Провода гирлянды — статичные, лежат в основе ёлки. */
function TreeWires() {
  return LIGHTS.map((l, t) => <path key={t} d={l.d} fill="none" stroke="#173d26" strokeWidth="1.6" />);
}

/** Огоньки и искорки одной группы мигания (0, 1, 2). Каждая группа — свой слой: мигание гасит слой
 *  целиком прозрачностью, это делает видеокарта без перерисовки картинки. */
function TreeLights({ group }) {
  return (
    <g>
      {LIGHTS.map((l, t) =>
        l.bulbs.map(([x, y], k) => {
          if ((k + t) % 3 !== group) return null;
          const c = BULB_COLORS[(k + t * 2) % BULB_COLORS.length];
          return (
            <g key={`${t}-${k}`}>
              <circle cx={x} cy={y + 4} r="11" fill={c} opacity=".3" />
              <ellipse cx={x} cy={y + 5} rx="3.6" ry="5.2" fill={c} />
              <rect x={x - 2} y={y - 1.5} width="4" height="3" rx="1" fill="#2c3e35" />
            </g>
          );
        }),
      )}
      {SPARKLES.map(([x, y], i) => (i % 3 === group ? <path key={i} d={sparkle(x, y, 7)} fill="#fffbe0" /> : null))}
    </g>
  );
}

function TreeDecor() {
  return (
    <g>
      {/* игрушки, трости, банты */}
      {ORNAMENTS.map(([x, y, c, r], i) => (
        <g key={i}>
          <line x1={x} y1={y - r - 6} x2={x} y2={y - r} stroke="#c9a227" strokeWidth="1.2" />
          <rect x={x - 3} y={y - r - 3} width="6" height="4" rx="1" fill="#d4af37" />
          <circle cx={x} cy={y} r={r} fill={`url(#orn-${c})`} />
        </g>
      ))}
      {CANES.map(([x, y, a], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
          <path d="M0 22V0a7 7 0 0 1 14 0" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <path d="M0 22V0a7 7 0 0 1 14 0" fill="none" stroke="#e63946" strokeWidth="5" strokeLinecap="round" strokeDasharray="4 4" />
        </g>
      ))}
      {BOWS.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path d="M0 0C-10 -9 -16 -2 -12 4C-8 8 -3 4 0 0ZM0 0C10 -9 16 -2 12 4C8 8 3 4 0 0Z" fill="#e0283a" />
          <path d="M-1 1L-6 13M1 1L6 13" stroke="#e0283a" strokeWidth="3" strokeLinecap="round" />
          <circle r="3.2" fill="#b3121f" />
        </g>
      ))}
      <Bunting />
      {/* звезда с лучами */}
      <g stroke="#ffe27a" strokeWidth="2" strokeLinecap="round" opacity=".7">
        {Array.from({ length: 12 }, (_, k) => {
          const a = (k / 12) * Math.PI * 2;
          const r0 = 44;
          const r1 = k % 2 ? 56 : 66;
          return <line key={k} x1={TX + r0 * Math.cos(a)} y1={STAR_Y + r0 * Math.sin(a)} x2={TX + r1 * Math.cos(a)} y2={STAR_Y + r1 * Math.sin(a)} />;
        })}
      </g>
      <path d={STAR} fill="url(#star-fill)" stroke="#e0a000" strokeWidth="3" strokeLinejoin="round" />
      <path d={starPath(TX, STAR_Y + 2, 18, 8)} fill="#fff8c8" opacity=".7" />
    </g>
  );
}

// ---------- хоровод ----------
// Каждый слоник — HTML-блок из кусочков (тень с хвостиком, две ноги, тело, голова), каждый со своей
// маленькой SVG. Блок и кусочки двигаются CSS-трансформациями — это собирает видеокарта, без перерисовки.
// Сзади ёлки слоники лежат под ней (z-index), спереди — над ней.
// Руки — тоже кусочки слоника под его телом: нарисованы один раз, а к руке соседа их тянут поворот
// и растяжка. Поэтому рука уходит под своё тело и под тех, кто стоит ближе, — и не наезжает на слоников.

const RING = { cx: 600, cy: 612, rx: 335, ry: 74 };
const DANCERS = 12; // столько, чтобы соседям хватало рук
const SCARVES = ['#6c4bd1', '#2a9d8f', '#e85d9a', '#457bd6', '#f4a261', '#8bc34a', '#b5179e', '#e63946'];
const LAP = 26000; // мс на круг
const STEP = 1.7; // шагов в секунду
const SHOULDER = [15, -44]; // плечо слоника в его координатах (ноги — в 0,0)
// рамка кусочков слоника в его координатах: x −40…40, y −100…10
const BOX = { x: -40, y: -100, w: 80, h: 110 };
const VIEW = `${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`;
const pctX = (v) => `${((v / BOX.w) * 100).toFixed(2)}%`;
const pctY = (v) => `${((v / BOX.h) * 100).toFixed(2)}%`;
// свечение звезды — под ёлкой: над ней оно заставляет видеокарту пересобирать все верхние слои каждый кадр
const Z = { back: 10, glow: 199, tree: 200, front: 300 };
const ARM = 30; // длина нарисованной руки; к соседу её растягивают
const HOP_MS = 650; // прыжок слоника по нажатию
const PRESENTS = [
  'Дед Мороз прислал мандарин 🍊',
  'Подарок: тёплые варежки 🧤',
  'Тебе — горячее какао ☕',
  'Внутри — чуточку волшебства ✨',
  'Подарок: целый сугроб радости ☃️',
  'Тебе — новогодняя удача 🍀',
];
const WISHES = [
  'С Новым годом!',
  'Пусть сбудутся мечты!',
  'Мандаринов побольше!',
  'Обнимашки всем!',
  'Чудес и снега!',
  'Пусть код собирается с первого раза!',
  'Тёплых вечеров с какао!',
  'Ура, праздник!',
];

/** Слоник для хоровода, смотрит вправо. look/scarf — наряд своего слоника. */
const Dancer = memo(function Dancer({ i, refs, look = LOOKS[(i * 3) % LOOKS.length], scarf = SCARVES[i % SCARVES.length] }) {
  const set = (key) => (el) => {
    (refs.current[i] ??= {})[key] = el;
  };
  return (
    <div className="sf-dancer" ref={set('root')} style={toneStyle(look.tone)} onClick={() => refs.current.poke?.(i)}>
      <svg viewBox={VIEW}>
        <ellipse cx="0" cy="1" rx="22" ry="5" fill="rgba(0,0,0,.2)" />
        <path d="M-19 -34q-9 4 -8 14" fill="none" style={{ stroke: 'var(--ep-dark)' }} strokeWidth="3" strokeLinecap="round" />
      </svg>
      {[-9, 9].map((x, k) => (
        <svg key={x} viewBox={VIEW} className="sf-part" ref={set(`leg${k}`)}>
          <rect x={x - 6} y="-20" width="12" height="20" rx="5" style={{ fill: 'var(--ep-dark)' }} />
          <rect x={x - 6} y="-4" width="12" height="4" rx="2" fill="#f6e6d8" />
        </svg>
      ))}
      {[0, 1].map((k) => (
        <svg key={`a${k}`} viewBox={VIEW} className="sf-part sf-arm" ref={set(`arm${k}`)}>
          <path d={`M0 0Q${ARM / 2} 5 ${ARM} 0`} fill="none" stroke="#2b1712" strokeWidth="9.5" strokeLinecap="round" />
          <path d={`M0 0Q${ARM / 2} 5 ${ARM} 0`} fill="none" style={{ stroke: 'var(--ep-body)' }} strokeWidth="6.5" strokeLinecap="round" />
        </svg>
      ))}
      {[0, 1].map((k) => (
        <svg key={`h${k}`} viewBox={VIEW} className="sf-part sf-arm" ref={set(`hand${k}`)}>
          <circle r="5.5" style={{ fill: 'var(--ep-body)' }} stroke="#2b1712" strokeWidth="1.5" />
        </svg>
      ))}
      <svg viewBox={VIEW}>
        <ellipse cx="0" cy="-34" rx="20" ry="22" style={{ fill: 'var(--ep-body)' }} />
        <ellipse cx="3" cy="-30" rx="11" ry="14" style={{ fill: 'var(--ep-light)' }} opacity=".8" />
      </svg>
      <svg viewBox={VIEW} className="sf-part sf-head" ref={set('head')} overflow="visible">
        <g transform="translate(0 -64) scale(1.08)">
          <ElephantHead scarf={scarf} look={look} />
        </g>
      </svg>
    </div>
  );
});

function useRoundDance(refs) {
  useEffect(() => {
    const place = (t) => {
      const now = performance.now();
      const angle = (t / LAP) * Math.PI * 2;
      const st = DANCERS_STATE.map((_, i) => {
        const a = angle + (i / DANCERS) * Math.PI * 2;
        const depth = (Math.sin(a) + 1) / 2;
        const s = 1.1 + 0.4 * depth;
        const p = (t / 1000) * STEP * Math.PI + i * 1.3;
        const bob = Math.abs(Math.sin(p)) * 3 * s;
        const hop = refs.current.hops?.[i];
        const k = hop ? (now - hop) / HOP_MS : 1;
        const jump = k >= 0 && k < 1 ? Math.sin(Math.PI * k) * 34 * s : 0;
        return { s, p, front: Math.sin(a) > 0, x: RING.cx + RING.rx * Math.cos(a), y: RING.cy + RING.ry * Math.sin(a) - bob - jump };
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
        const el = refs.current[i];
        if (!el?.root) return;
        // 1cqw = 12 единиц сцены; поворот слоника — вокруг ног; спереди идут влево и смотрят влево
        el.root.style.transform = `translate(${((d.x + BOX.x) / 12).toFixed(3)}cqw, ${((d.y + BOX.y) / 12).toFixed(3)}cqw) scale(${d.front ? -d.s : d.s}, ${d.s})`;
        el.root.style.zIndex = (d.front ? Z.front : Z.back) + Math.round(d.y - 500);
        el.leg0.style.transform = `translateY(${pctY(-Math.max(0, Math.sin(d.p)) * 6)})`;
        el.leg1.style.transform = `translateY(${pctY(-Math.max(0, -Math.sin(d.p)) * 6)})`;
        el.head.style.transform = `rotate(${(Math.sin(d.p) * 6).toFixed(2)}deg)`;
        // руки к соседям — в координатах слоника (он отражён, когда идёт спереди)
        const fx = d.front ? -1 : 1;
        const local = ([px, py]) => [((px - d.x) / d.s) * fx, (py - d.y) / d.s];
        const nb = [st[(i + DANCERS - 1) % DANCERS], st[(i + 1) % DANCERS]];
        const hs = [hands[(i + DANCERS - 1) % DANCERS], hands[i]];
        [0, 1].forEach((k) => {
          const [sx, sy] = local(shoulder(d, nb[k].x));
          const [hx, hy] = local(hs[k]);
          const len = Math.hypot(hx - sx, hy - sy);
          const ang = Math.atan2(hy - sy, hx - sx);
          el[`arm${k}`].style.transform = `translate(${pctX(sx)}, ${pctY(sy)}) rotate(${ang.toFixed(3)}rad) scaleX(${(len / ARM).toFixed(3)})`;
          el[`hand${k}`].style.transform = `translate(${pctX(hx)}, ${pctY(hy)})`;
        });
      });
      // табличка с именем своего слоника (он всегда первый) — над головой, но прячется за облачком
      const tag = refs.current.nameTag;
      if (tag) {
        const d = st[0];
        tag.style.transform = `translate(${(d.x / 12).toFixed(3)}cqw, ${((d.y - 94 * d.s) / 12).toFixed(3)}cqw) translate(-50%, -100%)`;
        tag.style.zIndex = refs.current[0]?.root?.style.zIndex || '';
        // видна недолго: при открытии и после того, как свой слоник что-то сказал
        const talking = refs.current.wish?.until && refs.current.wish.i === 0;
        tag.style.opacity = !talking && now < (refs.current.tagUntil ??= now + 4000) ? 1 : 0;
      }
      const w = refs.current.wish;
      if (w?.until) {
        if (now > w.until) {
          w.el.style.display = 'none';
          w.until = 0;
        } else {
          const d = st[w.i];
          w.el.style.transform = `translate(${(d.x / 12).toFixed(3)}cqw, ${((d.y - 112 * d.s) / 12).toFixed(3)}cqw) translate(-50%, -100%)`;
        }
      }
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
// SVG-снежинка с масками и тенью дорого рисуется: если браузер перерисовывает её на лету, бывают фризы.
// Поэтому каждую снежинку один раз рисуем в картинку PNG (с запасом по размеру) и дальше крутим уже её.

const FLAKE_PX = 128;
const bitmapCache = new Map(); // svg data URL → blob URL картинки
async function toBitmap(svgUrl) {
  if (bitmapCache.has(svgUrl)) return bitmapCache.get(svgUrl);
  const img = new Image();
  img.src = svgUrl;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = FLAKE_PX;
  canvas.height = FLAKE_PX;
  canvas.getContext('2d').drawImage(img, 0, 0, FLAKE_PX, FLAKE_PX);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  const url = URL.createObjectURL(blob);
  bitmapCache.set(svgUrl, url);
  return url;
}

function useFlakeUrls(source) {
  const gallery = useGallery();
  const random = useMemo(
    () => Array.from({ length: RANDOM_FLAKES }, () => svgToDataUrl(buildSnowflakeSvg({ cuts: randomCuts(), paper: '#ffffff', bg: null }))),
    []
  );
  const info = useMemo(() => {
    const flakes = (gallery || []).filter((i) => i.kind === 'snowflake' && i.snowflake);
    const all = flakes.length;
    const mine = flakes.filter((i) => isMine(i.id));
    const list = source === 'mine' ? mine : flakes;
    // перемешиваем, чтобы при большом выборе падали разные
    const shuffled = [...list].sort(() => Math.random() - 0.5).slice(0, FLAKES);
    const svgs = shuffled.map((i) => svgToDataUrl(buildSnowflakeSvg({ ...i.snowflake, bg: null })));
    return { svgs: svgs.length ? svgs : random, mine: mine.length, all, loading: !gallery };
  }, [gallery, source, random]);

  // картинки готовим по одной, отдавая управление между ними, — чтобы не подвесить анимацию
  const [urls, setUrls] = useState([]);
  useEffect(() => {
    let alive = true;
    (async () => {
      const out = [];
      for (const svg of info.svgs) {
        try {
          out.push(await toBitmap(svg));
        } catch {
          out.push(svg);
        }
        await new Promise((r) => setTimeout(r, 0));
        if (!alive) return;
      }
      setUrls(out);
    })();
    return () => {
      alive = false;
    };
  }, [info.svgs]);
  return { ...info, urls };
}

const FlakeLayer = memo(function FlakeLayer({ urls, level, windRef }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: FLAKES }, (_, i) => ({
        id: i,
        left: -10 + Math.random() * 120, // с запасом по краям: ветер наклоняет слой
        size: 22 + Math.random() * 38,
        duration: 11 + Math.random() * 13,
        delay: -Math.random() * 24,
        drift: (Math.random() - 0.5) * 180,
        spin: (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 360),
        opacity: 0.6 + Math.random() * 0.4,
      })),
    []
  );
  const { count, speed } = LEVELS[level];
  return (
    <div className="sfall-snow" aria-hidden>
      <div className="sfall-wind" ref={windRef}>
      {urls.length > 0 && flakes.slice(0, count).map((f) => (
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
            animationDuration: `${(f.duration * speed).toFixed(2)}s`,
            animationDelay: `${f.delay}s`,
            '--drift': `${f.drift}px`,
            '--spin': `${f.spin}deg`,
          }}
        />
      ))}
      </div>
    </div>
  );
});

// ---------- страница ----------

const SKY_STARS = Array.from({ length: 70 }, (_, i) => [(i * 211) % 1200, (i * 89) % 380, 0.7 + ((i * 7) % 5) / 4]);

// ---------- созвездие Слоника ----------
// Слоник смотрит влево: хобот, голова с ухом, спина, хвостик, ноги. Глаз — самая яркая звезда.
const C_STARS = [
  [14, 60, 1.6], [8, 45, 1.8], [16, 29, 2], [31, 14, 2.2], [58, 16, 2.4], [91, 20, 2.2], [106, 35, 2],
  [115, 46, 1.4], [102, 66, 1.8], [88, 51, 1.6], [57, 51, 1.6], [45, 68, 1.8], [30, 44, 1.6], [50, 36, 1.5],
];
const C_EYE = [38, 25];
const C_LINES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [6, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 1], [3, 13], [13, 4]];

/** Созвездие: нажатие зажигает линии одну за другой, слоник подпрыгивает и пускает падающую звезду. */
function Constellation({ onLit }) {
  const [burst, setBurst] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const click = () => {
    setBurst((n) => n + 1);
    chime();
    onLit();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setBurst(0), 4200);
  };
  return (
    <button type="button" className={`sf-const${burst ? ' lit' : ''}`} onClick={click} aria-label="Созвездие Слоника">
      <svg viewBox="0 0 122 76" key={burst} aria-hidden>
        {C_LINES.map(([a, b], i) => (
          <line key={i} className="sf-const-line" x1={C_STARS[a][0]} y1={C_STARS[a][1]} x2={C_STARS[b][0]} y2={C_STARS[b][1]} pathLength="1" style={{ animationDelay: `${i * 0.07}s` }} />
        ))}
        {C_STARS.map(([x, y, r], i) => (
          <circle key={i} className="sf-const-star" cx={x} cy={y} r={r} />
        ))}
        <circle className="sf-const-star sf-const-eye" cx={C_EYE[0]} cy={C_EYE[1]} r="2.6" />
      </svg>
      {burst > 0 && <span key={`m${burst}`} className="sf-meteor" aria-hidden />}
      {burst > 0 && <span className="sf-const-cap">Созвездие Слоника — загадай желание ✨</span>}
    </button>
  );
}

export default function Snowfall({ onClose }) {
  const [source, setSource] = useState(readSource);
  const { urls, mine, all, loading } = useFlakeUrls(source);
  const refs = useRef([]);
  useRoundDance(refs);
  useEffect(() => watchSpeed(() => toast('🍃 Компьютер не успевает — включил лёгкий режим. Кнопка 🍃 вверху вернёт всю красоту')), []);
  const [party, setParty] = useState(0);
  const [level, setLevel] = useState(readLevel);
  const windRef = useRef(null);
  useWind(windRef, level);
  const [aurora, setAurora] = useState(0);
  const auroraTimer = useRef(0);
  useEffect(() => () => clearTimeout(auroraTimer.current), []);
  // эффекты поверх сцены: конфетти, ноты, золотой снег, слоник из коробки, облачка
  const [fx, setFx] = useState([]);
  const fxTimers = useRef([]);
  useEffect(() => () => fxTimers.current.forEach(clearTimeout), []);
  const addFx = (item) => {
    const id = Math.random();
    setFx((list) => [...list, { ...item, id }]);
    fxTimers.current.push(setTimeout(() => setFx((list) => list.filter((f) => f.id !== id)), item.ms));
  };
  const later = (ms, fn) => fxTimers.current.push(setTimeout(fn, ms));
  // подарок под ёлкой: каждый раз другой сюрприз
  refs.current.openGift = (i, x, y) => {
    const r = refs.current;
    const kinds = ['confetti', 'jack', 'notes', 'gold'].filter((k) => k !== r.lastGift);
    const kind = kinds[(Math.random() * kinds.length) | 0];
    r.lastGift = kind;
    if (kind === 'confetti') {
      pop();
      addFx(fxConfetti(x, y));
    } else if (kind === 'jack') {
      boop();
      addFx(fxJack(x, y));
    } else if (kind === 'notes') {
      melody();
      addFx(fxNotes(x, y));
    } else {
      chime();
      addFx(fxGold());
    }
  };
  const moon = () => {
    moonChime();
    unlock('snow-moon');
    setAurora((n) => n + 1);
    clearTimeout(auroraTimer.current);
    auroraTimer.current = setTimeout(() => setAurora(0), 9500);
  };
  // сани: подарок падает на снег и рассыпается конфетти с пожеланием
  const sleighDrop = (x, y) => {
    jingle();
    unlock('sleigh');
    const ground = window.innerHeight * 0.86;
    const fall = Math.max(60, ground - y);
    addFx(fxDrop(x, y, fall));
    later(1300, () => {
      pop();
      addFx(fxConfetti(x, y + fall));
      // облачко с текстом не уезжает за край экрана
      const sx = Math.min(Math.max(x, 130), window.innerWidth - 130);
      addFx(fxSay(sx, y + fall - 30, PRESENTS[(Math.random() * PRESENTS.length) | 0]));
    });
  };
  const partyTimer = useRef(0);
  useEffect(() => () => clearTimeout(partyTimer.current), []);
  const hopAll = () => {
    const now = performance.now();
    const hops = (refs.current.hops ??= {});
    DANCERS_STATE.forEach((_, i) => (hops[i] = now + i * 70));
  };
  // слоник по нажатию прыгает и говорит пожелание
  refs.current.poke = (i, text) => {
    const r = refs.current;
    (r.hops ??= {})[i] = performance.now();
    if (!text) r.wishN = ((r.wishN ?? -1) + 1) % WISHES.length;
    const w = r.wish;
    if (w?.el) {
      w.el.textContent = text || WISHES[r.wishN];
      w.i = i;
      w.until = performance.now() + 2600;
      if (i === 0) r.tagUntil = w.until + 3000;
      w.el.style.display = 'block';
    }
    boop();
  };
  // звезда на ёлке: салют, гирлянда мигает быстрее, все слоники подпрыгивают
  refs.current.star = () => {
    celebrate();
    chime();
    hopAll();
    setParty((n) => n + 1);
    clearTimeout(partyTimer.current);
    partyTimer.current = setTimeout(() => setParty(0), 4000);
  };
  // сцена не зависит от переключателя и галереи — собираем её один раз, иначе каждое нажатие
  // заново проходит по сотням элементов ёлки и слоников и анимация замирает
  // свой слоник (первый в хороводе) — вне useMemo: меняется после примерочной
  const scene = useMemo(
    () => (
      <>
        <svg className="fair-layer" viewBox="0 0 1200 700" aria-hidden>
          {SKY_STARS.map(([x, y, r], i) => (i % 4 ? <circle key={i} cx={x} cy={y} r={r} fill="#fff" /> : null))}
          <path d="M-600 700V500H0Q200 440 380 480T760 470T1200 480H1800V700Z" fill="#2c4f85" />
          <Forest />
          <path d="M-600 700V560H0Q300 520 600 552T1200 548H1800V700Z" fill="#dfe9f8" />
          <Hill />
          <ellipse cx="600" cy="625" rx="470" ry="92" fill="#eef4fc" />
          <ellipse cx="600" cy="612" rx="352" ry="70" fill="none" stroke="#cddcf1" strokeWidth="6" />
        </svg>
        <svg className="fair-layer fair-live sf-twinkle" viewBox="0 0 1200 700" aria-hidden>
          {SKY_STARS.map(([x, y, r], i) => (i % 4 ? null : <circle key={i} cx={x} cy={y} r={r} fill="#fff" />))}
        </svg>
        {DANCERS_STATE.map((_, i) => (i ? <Dancer key={i} i={i} refs={refs} /> : null))}
        <svg className="fair-layer" viewBox="0 0 1200 700" style={{ zIndex: Z.tree }} aria-hidden>
          <TreeBase />
          <TreeWires />
        </svg>
        {[0, 1, 2].map((g) => (
          <svg key={g} className={`fair-layer fair-live sf-lamps sf-lamps${g}`} viewBox="0 0 1200 700" style={{ zIndex: Z.tree }} aria-hidden>
            <TreeLights group={g} />
          </svg>
        ))}
        <svg className="fair-layer" viewBox="0 0 1200 700" style={{ zIndex: Z.tree }} aria-hidden>
          <TreeDecor />
        </svg>
        <Sledder refs={refs} />
        <Snowman refs={refs} />
        <House refs={refs} />
        <Mailbox refs={refs} />
        {GIFTS.map((g, i) => (
          <Gift key={i} g={g} i={i} refs={refs} z={Z.tree} />
        ))}
        <div className="sfall-star-glow" style={{ zIndex: Z.glow }} aria-hidden />
        <button type="button" className="sf-star-btn" style={{ zIndex: Z.front + 200 }} onClick={() => refs.current.star?.()} aria-label="Зажечь звезду" />
        <div className="sf-wish" ref={(el) => ((refs.current.wish ??= {}).el = el)} style={{ zIndex: Z.front + 300 }} aria-live="polite" />
      </>
    ),
    [refs]
  );
  refs.current.say = (x, y, text) => addFx(fxSay(x, y, text));
  // письмо Деду Морозу: конверт летит из ящика в небо и становится звездой
  const [letters, setLetters] = useState(readLetters);
  const [letterOpen, setLetterOpen] = useState(false);
  refs.current.mail = () => setLetterOpen(true);
  const sendLetter = (text) => {
    unlock('letter');
    setLetterOpen(false);
    const [next, star] = addLetter(letters, text);
    const box = refs.current.mailbox?.getBoundingClientRect();
    const tx = (star.x / 100) * window.innerWidth;
    const ty = (star.y / 100) * window.innerHeight;
    if (box) addFx(fxLetter(box.left + box.width / 2, box.top + box.height * 0.35, tx, ty));
    later(box ? 1500 : 0, () => {
      setLetters(next);
      chime();
    });
  };
  const pickStar = (s, e) => {
    moonChime();
    const r = e.currentTarget.getBoundingClientRect();
    addFx(fxSay(Math.min(Math.max(r.left + r.width / 2, 160), window.innerWidth - 160), r.top - 4, s.t, 4000));
  };
  const [myEl, setMyEl] = useState(readMine);
  // наряд поменяли снаружи (например, надели корону из окна «Все секреты найдены»)
  useEffect(() => {
    const sync = () => setMyEl(readMine());
    window.addEventListener('my-elephant', sync);
    return () => window.removeEventListener('my-elephant', sync);
  }, []);
  const [wardrobe, setWardrobe] = useState(false);
  const myLook = useMemo(() => myEl && lookOf(myEl), [myEl]);
  const saveMyEl = (v) => {
    saveMine(v);
    setMyEl(v);
    setWardrobe(false);
    refs.current.poke?.(0, `Привет! Я ${v.name || 'твой слоник'}!`);
  };
  const removeMyEl = () => {
    saveMine(null);
    setMyEl(null);
    setWardrobe(false);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (letterOpen) setLetterOpen(false);
      else if (wardrobe) setWardrobe(false);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, wardrobe, letterOpen]);

  const choose = (v) => {
    writeSource(v);
    setSource(v);
  };
  const noMine = source === 'mine' && !loading && !mine;
  const noAll = source === 'all' && !loading && !all;

  return (
    <div className={`sfall${party ? ' party' : ''}`} role="dialog" aria-modal="true" aria-label="Мой снегопад" onPointerDown={askTiltPermission}>
      <Aurora run={aurora} />
      <div className="fair-stage">
        {scene}
        <Dancer i={0} refs={refs} look={myLook || undefined} scarf={myEl?.scarf} />
        <div className="sf-name" ref={(el) => (refs.current.nameTag = el)} hidden={!myEl}>
          ★ {myEl?.name || 'Мой слоник'}
        </div>
      </div>
      <Moon onClick={moon} glow={aurora > 0} />
      <Constellation onLit={hopAll} />
      <WishStars letters={letters} onPick={pickStar} />
      <Sleigh onDrop={sleighDrop} />
      <Fireworks className="sfall-fireworks" />
      <FlakeLayer urls={urls} level={level} windRef={windRef} />
      <FxLayer fx={fx} />
      <MagicCursor theme="snow" />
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
          <div className="sfall-tools">
            <div className="sfall-level" role="radiogroup" aria-label="Сила снегопада">
              {LEVELS.map((l, i) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={level === i}
                  aria-label={l.label}
                  title={l.label}
                  className={level === i ? 'active' : ''}
                  onClick={() => {
                    writeLevel(i);
                    setLevel(i);
                  }}
                >
                  {l.icon}
                </button>
              ))}
            </div>
            <p className="sfall-hint">
              <span className="sfall-hint-long">Нажми на звезду, луну, подарки, слоников, снеговика, домик и почту ✨ Следи за небом!</span>
              <span className="sfall-hint-short">Нажимай на всё ✨</span>
            </p>
          </div>
          {(noMine || noAll) && (
            <p className="sfall-note">
              {noMine ? 'У тебя пока нет снежинок в галерее — падают случайные. ' : 'В галерее пока нет снежинок — падают случайные. '}
              <RouteLink to="/snowflake">Вырезать снежинку →</RouteLink>
            </p>
          )}
        </div>
        <div className="sfall-right">
          <button type="button" className="sfall-my" onClick={() => setWardrobe(true)} aria-label="Мой слоник" title="Наряди своего слоника">
            🐘<span> Мой слоник</span>
          </button>
          <QuickBar top />
          <button className="icon-btn big" onClick={onClose} aria-label="Закрыть">
            ✕
          </button>
        </div>
      </div>
      {/* поверх плеера музыки, поэтому не внутри .sfall */}
      {letterOpen && createPortal(<LetterForm onSend={sendLetter} onClose={() => setLetterOpen(false)} />, document.body)}
      {wardrobe && createPortal(<Wardrobe initial={myEl} onSave={saveMyEl} onRemove={removeMyEl} onClose={() => setWardrobe(false)} />, document.body)}
    </div>
  );
}
