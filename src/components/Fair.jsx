import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ElephantArt, ElephantHead, LOOKS } from './Elephant.jsx';
import { WebTechTree } from './WebTechTree.jsx';
import Fireworks from './Fireworks.jsx';

// Пасхалка: новогодняя ярмарка. Открывается нажатием на ёлочку в шапке.

const WHEEL = { cx: 300, cy: 290, r: 190 };
const CABIN_COLORS = ['#e63946', '#f4c95d', '#2a9d8f', '#457bd6', '#e85d9a', '#f4a261', '#8bc34a', '#b388ff'];
const RIDERS = ['#6c4bd1', '#2a9d8f', '#e85d9a', '#457bd6', '#f4a261', '#8bc34a', '#b5179e', '#e63946'];

const STARS = Array.from({ length: 60 }, (_, i) => [(i * 197) % 1200, (i * 83) % 330, 0.6 + ((i * 7) % 5) / 4]);

function Cabin({ i }) {
  const color = CABIN_COLORS[i % CABIN_COLORS.length];
  return (
    <g className="fw-cabin">
      <line x1="0" y1="0" x2="0" y2="14" stroke="#8d99ae" strokeWidth="3" />
      <path d="M-27 16 Q0 2 27 16 Z" fill={color} />
      <rect x="-24" y="15" width="48" height="40" rx="7" fill={color} />
      <rect x="-19" y="20" width="38" height="22" rx="4" fill="#bde0fe" />
      <g transform="translate(0 36) scale(.68)">
        <ElephantHead scarf={RIDERS[i % RIDERS.length]} look={LOOKS[(i + 3) % LOOKS.length]} flip={i % 3 === 0} />
      </g>
      <rect x="-24" y="41" width="48" height="14" rx="5" fill={color} />
      <rect x="-24" y="41" width="48" height="3" fill="rgba(255,255,255,.5)" />
    </g>
  );
}

function FerrisWheel() {
  const { cx, cy, r } = WHEEL;
  const at = (a, rr = r) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  return (
    <g>
      {/* опоры */}
      <path d={`M${cx} ${cy}L${cx - 95} 600M${cx} ${cy}L${cx + 95} 600`} stroke="#6c7a93" strokeWidth="12" strokeLinecap="round" />
      <rect x={cx - 120} y="592" width="240" height="14" rx="5" fill="#5a667d" />
      <g className="fw-rotor">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#d9a520" strokeWidth="7" />
        <circle cx={cx} cy={cy} r={r - 16} fill="none" stroke="#c48f1a" strokeWidth="3" />
        {Array.from({ length: 16 }, (_, i) => {
          const [x, y] = at((i / 16) * Math.PI * 2);
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#c48f1a" strokeWidth="3" />;
        })}
        {Array.from({ length: 32 }, (_, i) => {
          const [x, y] = at((i / 32) * Math.PI * 2);
          return <circle key={i} cx={x} cy={y} r="4.5" className={`lamp lamp${i % 3}`} />;
        })}
        {Array.from({ length: 8 }, (_, i) => {
          const [x, y] = at((i / 8) * Math.PI * 2 + 0.2);
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <Cabin i={i} />
            </g>
          );
        })}
      </g>
      <circle cx={cx} cy={cy} r="20" fill="#f4c95d" stroke="#c48f1a" strokeWidth="4" />
      <circle cx={cx} cy={cy} r="7" className="lamp lamp1" />
    </g>
  );
}

const GOODS = {
  gifts: (x) => (
    <g>
      {[[x + 20, '#e63946', 22], [x + 48, '#2a9d8f', 28], [x + 80, '#457bd6', 20], [x + 108, '#f4a261', 26]].map(([gx, c, h], i) => (
        <g key={i}>
          <rect x={gx} y={556 - h} width="24" height={h} rx="2" fill={c} />
          <rect x={gx + 10} y={556 - h} width="4" height={h} fill="#f4c95d" />
        </g>
      ))}
    </g>
  ),
  cocoa: (x) => (
    <g>
      {[x + 22, x + 52, x + 90, x + 120].map((cx, i) => (
        <g key={i}>
          <path d={`M${cx} 536h18l-3 20h-12z`} fill={['#fff', '#e63946', '#fff', '#2a9d8f'][i]} />
          <path d={`M${cx + 18} 540q7 2 0 9`} fill="none" stroke="#ccc" strokeWidth="2" />
          <path className="steam" d={`M${cx + 6} 530q-4 -6 0 -12q4 -6 0 -12`} fill="none" stroke="rgba(255,255,255,.6)" strokeWidth="2" />
        </g>
      ))}
    </g>
  ),
  toys: (x) => (
    <g>
      {[[x + 28, '#e63946'], [x + 58, '#f4c95d'], [x + 98, '#457bd6'], [x + 128, '#e85d9a']].map(([cx, c], i) => (
        <g key={i}>
          <circle cx={cx} cy="542" r="12" fill={c} />
          <rect x={cx - 4} y="526" width="8" height="5" fill="#aaa" />
          <path d={`M${cx - 12} 542h24`} stroke="rgba(255,255,255,.7)" strokeWidth="2" />
        </g>
      ))}
    </g>
  ),
};

function Stall({ x, color, sign, goods, seller, sellerLook }) {
  const stripes = Array.from({ length: 8 }, (_, k) => k);
  return (
    <g>
      {/* крыша со снегом */}
      <path d={`M${x - 8} 452L${x + 80} 414L${x + 168} 452Z`} fill="#7a4a2a" />
      <path d={`M${x - 10} 452L${x + 80} 412L${x + 170} 452Q${x + 140} 444 ${x + 120} 450Q${x + 90} 440 ${x + 60} 450Q${x + 30} 442 ${x - 10} 452Z`} fill="#f2f7ff" />
      {/* стенка и окно */}
      <rect x={x} y="452" width="160" height="148" fill="#a0663b" />
      {[470, 500, 530, 560, 590].map((y) => <line key={y} x1={x} y1={y} x2={x + 160} y2={y} stroke="#8a5531" strokeWidth="2" />)}
      <rect x={x + 12} y="486" width="136" height="72" rx="4" fill="#3b2416" />
      <rect x={x + 12} y="486" width="136" height="72" rx="4" fill="url(#stall-glow)" />
      <g transform={`translate(${x + 80} 528) scale(1.05)`}>
        <ElephantHead scarf={seller} look={sellerLook} flip />
      </g>
      {/* полосатый навес */}
      {stripes.map((k) => (
        <g key={k}>
          <rect x={x + k * 20} y="452" width="20" height="26" fill={k % 2 ? '#fff' : color} />
          <circle cx={x + k * 20 + 10} cy="478" r="10" fill={k % 2 ? '#fff' : color} />
        </g>
      ))}
      {stripes.map((k) => <circle key={k} cx={x + 10 + k * 20} cy="452" r="3" className={`lamp lamp${k % 3}`} />)}
      {/* прилавок с товаром */}
      <rect x={x - 4} y="556" width="168" height="44" rx="3" fill="#c98a50" />
      <rect x={x - 4} y="556" width="168" height="7" fill="#e0a76a" />
      {GOODS[goods](x)}
      {/* вывеска */}
      <rect x={x + 30} y="388" width="100" height="26" rx="6" fill="#fff4e0" stroke="#7a4a2a" strokeWidth="3" />
      <text x={x + 80} y="406" textAnchor="middle" fontSize="15" fontWeight="800" fill="#c1121f" fontFamily="Nunito, sans-serif">
        {sign}
      </text>
    </g>
  );
}

const STALLS = [
  { x: 650, color: '#e63946', sign: 'Подарки', goods: 'gifts', seller: '#2a9d8f', sellerLook: LOOKS[7] },
  { x: 830, color: '#2a9d8f', sign: 'Какао', goods: 'cocoa', seller: '#e85d9a', sellerLook: LOOKS[1] },
  { x: 1010, color: '#457bd6', sign: 'Игрушки', goods: 'toys', seller: '#f4a261', sellerLook: LOOKS[6] },
];
const BUYERS = [
  { x: 628, scarf: '#6c4bd1', hold: 'bag', look: LOOKS[2] },
  { x: 808, scarf: '#f4a261', hold: 'treat', look: LOOKS[3] },
  { x: 990, scarf: '#e85d9a', hold: 'gift', look: LOOKS[4] },
];

export default function Fair({ onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return createPortal(
    <div className="fair" role="dialog" aria-modal="true" aria-label="Новогодняя ярмарка WebTech">
      <Fireworks loop area={0.3} className="fair-fireworks" />
      <div className="fair-scene">
      <svg className="fair-svg" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax meet">
        <defs>
          <radialGradient id="stall-glow" cx=".5" cy=".4" r=".7">
            <stop offset="0" stopColor="#ffd88a" stopOpacity=".55" />
            <stop offset="1" stopColor="#ffd88a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {STARS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" className={i % 4 ? undefined : 'twinkle'} />)}
        <circle cx="1080" cy="90" r="34" fill="#fff6d5" />
        <circle cx="1094" cy="80" r="30" fill="#152c57" opacity=".9" />
        {/* горы и лес */}
        <path d="M0 470L140 360L260 430L420 320L560 440L700 330L860 430L1000 340L1200 450V700H0Z" fill="#3c5f95" />
        <path d="M140 360L172 386L150 384L126 372ZM420 320L456 350L430 346L396 340ZM700 330L736 360L708 356L676 350ZM1000 340L1034 368L1008 364L978 358Z" fill="#eaf2ff" />
        <path d="M0 520Q300 470 600 510T1200 500V700H0Z" fill="#dfe9f8" />
        <FerrisWheel />
        <g transform="translate(556 606) scale(1.1)">
          <WebTechTree />
        </g>
        {STALLS.map((s) => <Stall key={s.x} {...s} />)}
        <path d="M0 600Q300 584 600 598T1200 592V700H0Z" fill="#eef4fc" />
        {BUYERS.map((b, i) => (
          <g key={i} transform={`translate(${b.x} 676) scale(.56)`}>
            <g transform="translate(-95 -176)">
              <ElephantArt pose="wave" scarf={b.scarf} look={b.look} hold={b.hold} waving={false} />
            </g>
          </g>
        ))}
        <g transform="translate(210 676) scale(.6)">
          <g transform="translate(-95 -176)">
            <ElephantArt pose="wave" scarf="#2a9d8f" look={LOOKS[0]} hold="none" waving />
          </g>
        </g>
      </svg>
      </div>
      <div className="fair-head">
        <h2>🎡 Ярмарка WebTech</h2>
        <button className="icon-btn big" onClick={onClose} aria-label="Закрыть">✕</button>
      </div>
    </div>,
    document.body
  );
}

/** Миниатюра ярмарки на фоне: колесо крутится, огоньки мигают. Нажатие открывает ярмарку. */
export function FairMini() {
  const open = () => window.dispatchEvent(new Event('open-fair'));
  const lamps = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
  const cabins = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2 + 0.3);
  return (
    <button type="button" className="fair-mini" onClick={open} title="Ярмарка WebTech" aria-label="Открыть ярмарку WebTech">
      <svg viewBox="0 0 160 120">
        <path d="M44 50L28 112M44 50L60 112" stroke="#6c7a93" strokeWidth="4" strokeLinecap="round" />
        <g className="mini-rotor">
          <circle cx="44" cy="50" r="36" fill="none" stroke="#d9a520" strokeWidth="3" />
          {lamps.map((a, i) => (
            <g key={i}>
              <line x1="44" y1="50" x2={44 + 36 * Math.cos(a)} y2={50 + 36 * Math.sin(a)} stroke="#c48f1a" strokeWidth="1.2" />
              <circle cx={44 + 36 * Math.cos(a)} cy={50 + 36 * Math.sin(a)} r="2.2" className={`lamp lamp${i % 3}`} />
            </g>
          ))}
          {cabins.map((a, i) => (
            <g key={i} transform={`translate(${44 + 36 * Math.cos(a)} ${50 + 36 * Math.sin(a)})`}>
              <g className="mini-cabin">
                <rect x="-6" y="2" width="12" height="10" rx="2.5" fill={CABIN_COLORS[i]} />
                <circle cy="6" r="3" fill="#e8452f" />
              </g>
            </g>
          ))}
        </g>
        <circle cx="44" cy="50" r="5" fill="#f4c95d" />
        {[[92, '#e63946'], [126, '#2a9d8f']].map(([x, c]) => (
          <g key={x}>
            <rect x={x} y="84" width="30" height="28" fill="#a0663b" />
            <rect x={x + 4} y="92" width="22" height="12" fill="#3b2416" />
            <circle cx={x + 15} cy="100" r="5" fill="#e8452f" />
            <rect x={x} y="104" width="30" height="8" fill="#c98a50" />
            {[0, 1, 2].map((k) => (
              <rect key={k} x={x + k * 10} y="78" width="10" height="8" fill={k % 2 ? '#fff' : c} />
            ))}
            <path d={`M${x - 3} 79L${x + 15} 68L${x + 33} 79Z`} fill="#f2f7ff" />
            {[0, 1, 2].map((k) => <circle key={k} cx={x + 5 + k * 10} cy="86" r="1.5" className={`lamp lamp${k}`} />)}
          </g>
        ))}
        <path d="M0 112Q80 104 160 112V120H0Z" fill="#e3edfb" />
      </svg>
    </button>
  );
}
