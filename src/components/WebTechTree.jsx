import { useEffect, useState } from 'react';
import { ElephantArt, LOOKS } from './Elephant.jsx';

// Ёлка с флажками «WEB / TECH / DEPARTMENT» и мигающей гирляндой.
// Координаты: центр ствола — x=0, низ — y=0, высота ≈ 200.
const ROWS = [
  { text: 'WEB', y: -128, half: 22, size: 15 },
  { text: 'TECH', y: -92, half: 34, size: 15 },
  { text: 'DEPARTMENT', y: -52, half: 78, size: 11 },
];

export function WebTechTree() {
  const tiers = [
    [-196, 60, 62],
    [-160, 92, 70],
    [-118, 126, 78],
    [-72, 160, 80],
  ];
  return (
    <g>
      <rect x="-10" y="-14" width="20" height="18" rx="3" fill="#6b4226" />
      {tiers.map(([top, w, h], i) => (
        <g key={i}>
          <path d={`M0 ${top}L${w / 2} ${top + h}Q0 ${top + h - 12} ${-w / 2} ${top + h}Z`} fill="#2f7d4f" />
          <path d={`M0 ${top}L${w / 2} ${top + h}Q${w * 0.15} ${top + h - 8} 0 ${top + h - 10}Z`} fill="#256840" />
        </g>
      ))}
      {/* звезда */}
      <path className="tree-star" d="M0 -214l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffd54a" />
      {/* флажки с надписью */}
      {ROWS.map(({ text, y, half, size }, r) => {
        const n = text.length;
        const pts = [...text].map((ch, i) => {
          const t = n === 1 ? 0.5 : i / (n - 1);
          const x = -half + t * half * 2;
          return [ch, x, y + 10 * Math.sin(Math.PI * t)];
        });
        const fw = Math.min(16, ((half * 2) / n) * 0.95);
        return (
          <g key={r}>
            <path d={`M${-half - 6} ${y - 3}Q0 ${y + 17} ${half + 6} ${y - 3}`} fill="none" stroke="#f4e3b0" strokeWidth="1.2" />
            {pts.map(([ch, x, yy], i) => (
              <g key={i} transform={`translate(${x} ${yy})`}>
                <path d={`M${-fw / 2} -3H${fw / 2}L0 ${fw * 1.2}Z`} fill="#f4c95d" stroke="#d9a520" strokeWidth=".6" />
                <text y={fw * 0.55} textAnchor="middle" fontSize={size * (fw / 16)} fontWeight="800" fill="#c1121f" fontFamily="Nunito, sans-serif">
                  {ch}
                </text>
              </g>
            ))}
          </g>
        );
      })}
      {/* гирлянда */}
      {[-146, -110, -70, -28].map((y, r) =>
        Array.from({ length: 5 + r * 2 }, (_, i) => {
          const half = 20 + r * 17;
          const t = i / (4 + r * 2);
          return (
            <circle key={`${r}-${i}`} cx={-half + t * half * 2} cy={y + 7 * Math.sin(Math.PI * t)} r="2.6" className={`lamp lamp${(i + r) % 3}`} />
          );
        })
      )}
    </g>
  );
}

const DANCERS = ['#6c4bd1', '#2a9d8f', '#e85d9a', '#457bd6', '#f4a261', '#8bc34a', '#b5179e'];

/** Хоровод слоников вокруг ёлки WebTech. */
export default function RoundDance({ className = '' }) {
  const [angle, setAngle] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf;
    const start = performance.now();
    const tick = (t) => {
      setAngle(((t - start) / 9000) * Math.PI * 2);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const dancers = DANCERS.map((scarf, i) => {
    const a = angle + (i / DANCERS.length) * Math.PI * 2;
    return { scarf, i, x: Math.cos(a) * 150, y: Math.sin(a) * 26, front: Math.sin(a) > 0, hop: Math.abs(Math.sin(a * 3)) * 4 };
  });
  const dancer = (d) => (
    <g key={d.i} transform={`translate(${200 + d.x} ${236 + d.y - d.hop}) scale(${(d.front ? 0.34 : 0.3) * (d.front ? 1 : -1)} ${d.front ? 0.34 : 0.3})`}>
      <g transform="translate(-95 -176)">
        <ElephantArt pose="wave" scarf={d.scarf} look={LOOKS[d.i % LOOKS.length]} hold="none" waving />
      </g>
    </g>
  );

  return (
    <svg className={`round-dance ${className}`} viewBox="0 0 400 270" aria-hidden>
      <ellipse cx="200" cy="244" rx="175" ry="30" fill="rgba(255,255,255,.12)" />
      {dancers.filter((d) => !d.front).map(dancer)}
      <g transform="translate(200 236)">
        <WebTechTree />
      </g>
      {dancers.filter((d) => d.front).map(dancer)}
    </svg>
  );
}
