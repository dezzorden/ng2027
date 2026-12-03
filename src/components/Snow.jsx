import { useMemo } from 'react';
import { useGallery } from '../hooks/useStore.js';
import { buildSnowflakeSvg } from '../lib/snowflake.js';
import { svgToDataUrl } from '../lib/svg.js';
import { ElephantHead, LOOKS } from './Elephant.jsx';

const MY_FLAKES = 14;

// Снег — три слоя (дальний, средний, ближний). Каждый слой — один элемент с узором из снежинок,
// который сдвигается вниз целиком: браузер двигает 3 слоя на видеокарте вместо 60 отдельных снежинок.
// Внутри слоя узор повторён дважды по высоте, поэтому сдвиг на высоту экрана зацикливается бесшовно.
const LAYERS = [
  { n: 26, size: [3, 5], opacity: [0.35, 0.6], duration: 26 },
  { n: 20, size: [5, 8], opacity: [0.5, 0.8], duration: 17 },
  { n: 12, size: [8, 12], opacity: [0.7, 1], duration: 11 },
];
const rnd = ([a, b]) => a + Math.random() * (b - a);

export default function Snow({ mine = false }) {
  const layers = useMemo(
    () =>
      LAYERS.map((l) =>
        Array.from({ length: l.n }, (_, i) => ({
          id: i,
          left: Math.random() * 100,
          top: Math.random() * 100,
          size: rnd(l.size),
          opacity: rnd(l.opacity),
        }))
      ),
    []
  );
  return (
    <div className="snow" aria-hidden>
      {LAYERS.map((l, k) => (
        <div key={k} className="snow-layer" style={{ animationDuration: `${l.duration}s` }}>
          {[0, 1].map((copy) =>
            layers[k].map((f) => (
              <span
                key={`${copy}-${f.id}`}
                className="flake"
                style={{ left: `${f.left}%`, top: `${copy * 50 + f.top / 2}%`, width: f.size, height: f.size, opacity: f.opacity }}
              />
            ))
          )}
        </div>
      ))}
      {mine && <MyFlakes />}
      <Drifts />
    </div>
  );
}

/** Снежинки, вырезанные пользователем и сохранённые в галерею. */
function MyFlakes() {
  const gallery = useGallery();
  const urls = useMemo(
    () =>
      (gallery || [])
        .filter((i) => i.kind === 'snowflake' && i.snowflake)
        .map((i) => svgToDataUrl(buildSnowflakeSvg({ ...i.snowflake, bg: null }, `f${i.id.replace(/\W/g, '')}`))),
    [gallery]
  );
  const flakes = useMemo(
    () =>
      Array.from({ length: MY_FLAKES }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 22 + Math.random() * 32,
        duration: 12 + Math.random() * 14,
        delay: -Math.random() * 26,
        drift: (Math.random() - 0.5) * 160,
        spin: (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 360),
        opacity: 0.55 + Math.random() * 0.35,
      })),
    []
  );
  if (!urls.length) return null;
  return flakes.map((f) => (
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
  ));
}

// Линии сугробов (во viewBox 1440×170): задняя гряда и передняя.
const backHill = (x) => 116 - 20 * Math.sin((x + 100) / 230) - 9 * Math.sin(x / 97 + 1);
const frontHill = (x) => 148 - 9 * Math.sin(x / 170 + 2) - 5 * Math.sin(x / 61);
const hillPath = (f) => {
  let d = `M0 ${f(0).toFixed(1)}`;
  for (let x = 20; x <= 1440; x += 20) d += `L${x} ${f(x).toFixed(1)}`;
  return `${d}V170H0Z`;
};
const BACK = hillPath(backHill);
const FRONT = hillPath(frontHill);

// Ёлка из трёх ярусов со снегом на лапах; низ ствола уходит в сугроб.
function Fir({ x, h, hill }) {
  const base = hill(x) + h * 0.08;
  const tiers = [
    [0.0, 0.42, 0.46],
    [0.24, 0.66, 0.4],
    [0.48, 0.9, 0.42],
  ];
  const top = base - h;
  return (
    <g>
      <rect x={x - h * 0.05} y={base - h * 0.16} width={h * 0.1} height={h * 0.18} fill="#5b3a24" />
      {tiers.map(([t, w, th], i) => {
        const y0 = top + t * h;
        const ww = w * h * 0.75;
        const hh = th * h;
        return (
          <g key={i}>
            <path d={`M${x} ${y0}L${x + ww / 2} ${y0 + hh}Q${x} ${y0 + hh * 0.84} ${x - ww / 2} ${y0 + hh}Z`} fill="#1f5e4a" />
            <path d={`M${x} ${y0}L${x + ww / 2} ${y0 + hh}Q${x + ww * 0.2} ${y0 + hh * 0.9} ${x} ${y0 + hh * 0.86}Z`} fill="#174a3a" />
            <path
              d={`M${x} ${y0}L${x + ww * 0.2} ${y0 + hh * 0.36}Q${x + ww * 0.08} ${y0 + hh * 0.3} ${x} ${y0 + hh * 0.38}Q${x - ww * 0.1} ${y0 + hh * 0.3} ${x - ww * 0.2} ${y0 + hh * 0.36}Z`}
              fill="#f2f7ff"
            />
            <path d={`M${x - ww / 2} ${y0 + hh}Q${x - ww * 0.3} ${y0 + hh * 0.86} ${x - ww * 0.12} ${y0 + hh * 0.9}`} fill="none" stroke="#f2f7ff" strokeWidth={h * 0.03} strokeLinecap="round" />
          </g>
        );
      })}
    </g>
  );
}
const BACK_FIRS = [[70, 62], [118, 44], [520, 36], [560, 28], [930, 40], [1196, 66], [1250, 48], [1318, 58], [1372, 38]];
const FRONT_FIRS = [[28, 74], [1410, 70]];

/** Сугробы с ёлочками внизу экрана, по ним иногда проезжает паровозик. */
function Drifts() {
  return (
    <>
      <div className="moon" />
      <svg className="mountains" viewBox="0 0 1440 300" preserveAspectRatio="xMidYMax slice">
        <path d="M0 210L120 150L210 190L340 96L470 200L600 140L720 190L860 80L1000 190L1120 120L1250 180L1360 110L1440 150V300H0Z" fill="#1d3a66" />
        <path d="M340 96L376 128L356 124L340 134L322 122L304 126ZM860 80L900 116L878 112L860 124L842 110L822 114ZM1360 110L1392 138L1374 134L1360 144L1346 132L1330 136ZM120 150L146 172L128 170L114 176L100 168Z" fill="#dfe9f8" opacity=".75" />
        <path d="M0 250L160 200L300 236L440 176L580 230L740 190L900 236L1050 186L1200 228L1340 196L1440 220V300H0Z" fill="#244a7d" />
        <path d="M440 176L466 196L452 194L438 202L424 194L414 196ZM1050 186L1074 204L1060 202L1048 210L1034 202L1024 204Z" fill="#dfe9f8" opacity=".6" />
      </svg>
      <svg className="drifts" viewBox="0 0 1440 170" preserveAspectRatio="xMidYMax slice">
        {BACK_FIRS.map(([x, h]) => <Fir key={x} x={x} h={h} hill={backHill} />)}
        <path d={BACK} fill="#b9cdea" opacity=".5" />
        {FRONT_FIRS.map(([x, h]) => <Fir key={x} x={x} h={h} hill={frontHill} />)}
        <path d={FRONT} fill="#e3edfb" opacity=".62" />
      </svg>
      <div className="rails" />
      <Train />
    </>
  );
}

// Колесо: сдвиг — на внешней группе, вращение — на внутренней (иначе CSS-анимация затирает сдвиг).
const Wheel = ({ x, y, r }) => (
  <g transform={`translate(${x} ${y})`}>
    <g className="wheel">
      <circle r={r} fill="#2b2b2b" />
      <circle r={r * 0.35} fill="#888" />
      <path d={`M${-r + 1} 0H${r - 1}M0 ${-r + 1}V${r - 1}`} stroke="#aaa" strokeWidth={r > 8 ? 2 : 1.5} />
    </g>
  </g>
);

const WAGONS = [
  ['#2a9d8f', [['#e63946', 12, 18], ['#f4c95d', 30, 14]]],
  ['#457bd6', [['#f4c95d', 10, 14], ['#e85d9a', 26, 20]]],
  ['#b5179e', [['#2a9d8f', 12, 18], ['#e63946', 30, 12]]],
];

/** Паровозик Деда Мороза: машинист-слоник в шапке и вагончики с подарками. */
function Train() {
  return (
    <div className="train" aria-hidden>
      <svg viewBox="0 0 330 92">
        <g className="train-smoke">
          <circle cx="282" cy="18" r="7" /><circle cx="270" cy="10" r="5" /><circle cx="258" cy="5" r="3.5" />
        </g>
        {/* вагоны (едут вправо, паровоз впереди) */}
        {WAGONS.map(([color, gifts], i) => {
          const x = i * 66;
          return (
            <g key={i} transform={`translate(${x} 0)`}>
              {gifts.map(([gc, gx, gh], k) => (
                <g key={k}>
                  <rect x={gx} y={60 - gh - 14} width="16" height={gh} rx="2" fill={gc} />
                  <rect x={gx + 6} y={60 - gh - 14} width="4" height={gh} fill="#fff" opacity=".8" />
                </g>
              ))}
              <rect x="4" y="44" width="54" height="22" rx="4" fill={color} />
              <rect x="4" y="44" width="54" height="5" rx="2" fill="#f4c95d" />
              {[12, 24, 36, 48].map((lx, k) => <circle key={k} cx={lx} cy="47" r="2" className={`lamp lamp${k % 3}`} />)}
              <path d="M58 58 h8" stroke="#333" strokeWidth="3" />
              <Wheel x={18} y={73} r={7} />
              <Wheel x={44} y={73} r={7} />
            </g>
          );
        })}
        {/* паровоз */}
        <g transform="translate(200 0)">
          <rect x="2" y="22" width="40" height="44" rx="4" fill="#c1121f" />
          <rect x="8" y="28" width="28" height="18" rx="3" fill="#bde0fe" />
          <g transform="translate(22 42) scale(.8)"><ElephantHead scarf="#2a9d8f" look={LOOKS[7]} /></g>
          <rect x="0" y="16" width="46" height="8" rx="3" fill="#7a1010" />
          <rect x="40" y="36" width="70" height="30" rx="12" fill="#e63946" />
          <rect x="76" y="20" width="14" height="18" rx="2" fill="#333" />
          <rect x="72" y="16" width="22" height="6" rx="2" fill="#555" />
          <circle cx="108" cy="50" r="5" fill="#ffe08a" className="lamp lamp0" />
          <path d="M108 66 l12 6 h-12 z" fill="#555" />
          {[56, 76, 96].map((lx, k) => <circle key={k} cx={lx} cy="40" r="2" className={`lamp lamp${k % 3}`} />)}
          <Wheel x={20} y={70} r={10} />
          <Wheel x={62} y={72} r={8} />
          <Wheel x={92} y={72} r={8} />
        </g>
      </svg>
    </div>
  );
}
