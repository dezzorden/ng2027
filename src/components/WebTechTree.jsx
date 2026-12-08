import { useEffect, useRef } from 'react';
import { ElephantArt, LOOKS } from './Elephant.jsx';
import { memoData } from '../lib/memo.js';

// Ёлка с флажками «WEB / TECH / DEPARTMENT» и мигающей гирляндой.
// Координаты: центр ствола — x=0, низ — y=0, высота ≈ 200.
// Флажки — вымпелы с уголком внизу: буква помещается целиком. step — шаг между флажками, w — ширина флажка.
const ROWS = [
  { text: 'WEB', y: -134, step: 18, w: 16, font: 12.5 },
  { text: 'TECH', y: -98, step: 18, w: 16, font: 12.5 },
  { text: 'DEPARTMENT', y: -46, step: 13.6, w: 12.6, font: 9.6 },
];
const SAG = 6;
// гирлянда — между рядами флажков: [y, половина ширины]
const LIGHTS = [[-156, 14], [-62, 40], [-12, 56]];

function Bunting({ text, y, step, w, font }) {
  const n = text.length;
  const half = ((n - 1) * step) / 2;
  const h = w * 1.25;
  const sag = Math.min(SAG, half * 0.2); // короткие ряды провисают меньше
  return (
    <g>
      <path d={`M${-half - 8} ${y - 2}Q0 ${y + sag * 2 + 2} ${half + 8} ${y - 2}`} fill="none" stroke="#f4e3b0" strokeWidth="1" />
      {[...text].map((ch, i) => {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const x = -half + i * step;
        const yy = y + sag * Math.sin(Math.PI * t);
        const tilt = (Math.atan2(sag * Math.PI * Math.cos(Math.PI * t), half * 2 || 1) * 180) / Math.PI;
        return (
          <g key={i} transform={`translate(${x} ${yy}) rotate(${tilt})`}>
            <path
              d={`M${-w / 2} 0H${w / 2}V${h * 0.72}L0 ${h}L${-w / 2} ${h * 0.72}Z`}
              fill={i % 2 ? '#ffd66b' : '#f4c95d'}
              stroke="#c99318"
              strokeWidth=".7"
              strokeLinejoin="round"
            />
            <text
              y={h * 0.5}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={font}
              fontWeight="900"
              fill="#b5121b"
              fontFamily="Nunito, system-ui, sans-serif"
            >
              {ch}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** onStar — нажатие на звезду (на ярмарке: загадать желание); lit — номер вспышки, >0 — гирлянда горит ярко. */
function WebTechTreeImpl({ onStar, lit = 0 }) {
  const tiers = [
    [-196, 60, 62],
    [-160, 92, 70],
    [-118, 126, 78],
    [-72, 160, 80],
  ];
  const starAct = onStar && {
    'data-act': '',
    role: 'button',
    tabIndex: 0,
    'aria-label': 'Загадать желание',
    className: 'tree-star-btn',
    onClick: onStar,
    onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onStar(e)),
  };
  return (
    <g className={lit ? 'tree-lit' : undefined}>
      <rect x="-10" y="-14" width="20" height="18" rx="3" fill="#6b4226" />
      {tiers.map(([top, w, h], i) => (
        <g key={i}>
          <path d={`M0 ${top}L${w / 2} ${top + h}Q0 ${top + h - 12} ${-w / 2} ${top + h}Z`} fill="#2f7d4f" />
          <path d={`M0 ${top}L${w / 2} ${top + h}Q${w * 0.15} ${top + h - 8} 0 ${top + h - 10}Z`} fill="#256840" />
        </g>
      ))}
      {/* звезда */}
      <g {...starAct}>
        {onStar && <circle cy="-205" r="22" fill="transparent" />}
        <path key={lit} className={`tree-star${lit ? ' star-flash' : ''}`} d="M0 -214l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffd54a" />
      </g>
      {/* гирлянда */}
      {LIGHTS.map(([y, half], r) =>
        Array.from({ length: 4 + r * 2 }, (_, i) => {
          const t = i / (3 + r * 2);
          return (
            <circle key={`${r}-${i}`} cx={-half + t * half * 2} cy={y + 5 * Math.sin(Math.PI * t)} r="2.4" className={`lamp lamp${(i + r) % 3}`} />
          );
        })
      )}
      {/* флажки с надписью */}
      {ROWS.map((row) => <Bunting key={row.text} {...row} />)}
    </g>
  );
}

const DANCERS = ['#6c4bd1', '#2a9d8f', '#e85d9a', '#457bd6', '#f4a261', '#8bc34a', '#b5179e'];

/**
 * Хоровод слоников вокруг ёлки WebTech.
 * Каждый слоник — отдельный HTML-элемент со своей маленькой SVG; двигаем его через CSS transform
 * в requestAnimationFrame. Такое движение собирает видеокарта, и ёлку не надо перерисовывать на каждом кадре.
 * Слоники позади ёлки — под ней (z-index 0), впереди — над ней (z-index 2).
 * Координаты сцены — 400×270; 1cqw = 4 единицы сцены.
 */
export default function RoundDance({ className = '' }) {
  const refs = useRef([]);

  useEffect(() => {
    const place = (angle) =>
      DANCERS.forEach((_, i) => {
        const el = refs.current[i];
        if (!el) return;
        const a = angle + (i / DANCERS.length) * Math.PI * 2;
        const front = Math.sin(a) > 0;
        const s = front ? 0.34 : 0.3;
        const hop = Math.abs(Math.sin(a * 3)) * 4;
        const x = 200 + Math.cos(a) * 150 - 95;
        const y = 236 + Math.sin(a) * 26 - hop - 176;
        el.style.transform = `translate(${x / 4}cqw, ${y / 4}cqw) scale(${front ? s : -s}, ${s})`;
        el.style.zIndex = front ? 2 : 0;
      });
    place(0);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf;
    const start = performance.now();
    const tick = (t) => {
      place(((t - start) / 9000) * Math.PI * 2);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className={`round-dance ${className}`} aria-hidden>
      <svg className="round-dance-tree" viewBox="0 0 400 270">
        <ellipse cx="200" cy="244" rx="175" ry="30" fill="rgba(255,255,255,.12)" />
        <g transform="translate(200 236)">
          <WebTechTree />
        </g>
      </svg>
      {DANCERS.map((scarf, i) => (
        <div key={i} className="dancer ep-walk" ref={(el) => (refs.current[i] = el)}>
          <svg viewBox="0 0 190 182" overflow="visible">
            <ElephantArt pose="wave" scarf={scarf} look={LOOKS[i % LOOKS.length]} hold="none" waving />
          </svg>
        </div>
      ))}
    </div>
  );
}

// перерисовываются, только когда меняются их данные (а не при каждом рендере ярмарки)
export const WebTechTree = memoData(WebTechTreeImpl);
