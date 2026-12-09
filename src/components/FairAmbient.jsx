import { memo, useEffect, useRef, useState } from 'react';
import { ElephantArt, LOOKS, POSE_VIEW } from './Elephant.jsx';
import { Aurora } from './SnowfallFun.jsx';

// Атмосфера ярмарки, которая живёт сама, без кликов: снег с порывами ветра, гирлянды и фонари,
// прохожие слоники, снежки, падающие звёзды и северное сияние.
// Всё движение — CSS transform/opacity на своих слоях: видеокарта двигает готовые картинки,
// сцена не перерисовывается.

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** Положение в сцене 1200×700 — в процентах сцены. */
const place = (x, y, w, h) => ({ left: `${x / 12}%`, top: `${y / 7}%`, width: `${w / 12}%`, height: h ? `${h / 7}%` : undefined });

// ---------- снег и ветер ----------

const FLAKES = Array.from({ length: 56 }, (_, i) => ({
  left: (i * 37.3) % 100,
  size: 3.5 + ((i * 7) % 6),
  dur: 9 + ((i * 13) % 9),
  delay: -((i * 3.7) % 18),
  sway: 10 + ((i * 11) % 20),
  glyph: i % 9 === 0,
}));

/** Снег поверх ярмарки; раз в 12–20 с налетает порыв ветра и снег косит в сторону. */
function FairSnowImpl({ hidden }) {
  const wind = useRef(null);
  useEffect(() => {
    if (reduceMotion()) return undefined;
    let t;
    const gust = () => {
      const el = wind.current;
      if (el) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        el.style.transform = `skewX(${dir * (10 + Math.random() * 10)}deg) translateX(${-dir * 4}%)`;
        t = setTimeout(() => {
          el.style.transform = '';
          t = setTimeout(gust, 9000 + Math.random() * 9000);
        }, 2600 + Math.random() * 1500);
      }
    };
    t = setTimeout(gust, 6000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={`fair-snow${hidden ? ' off' : ''}`} aria-hidden>
      <div className="fair-snow-wind" ref={wind}>
        {FLAKES.map((f, i) => (
          <i key={i} style={{ left: `${f.left}%`, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }}>
            <b
              className={f.glyph ? 'glyph' : undefined}
              style={{ width: f.size, height: f.size, '--sway': `${f.sway}px`, animationDuration: `${2.4 + (i % 4) * 0.6}s` }}
            >
              {f.glyph ? '❄' : null}
            </b>
          </i>
        ))}
      </div>
    </div>
  );
}

// ---------- гирлянды и фонари ----------

const BULB_COLORS = ['#ff5d73', '#ffd56b', '#7dff6a', '#6bc7ff', '#ff9ef0'];
/** Лампочки на провисающем проводе (квадратичная кривая). */
const string = ([x0, y0], [cx, cy], [x1, y1], n) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    const u = 1 - t;
    return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
  });
const WIRES = [
  // между столбами табло, под вывеской с отсчётом
  [[640, 358], [913, 412], [1186, 358], 24],
  // от левого столба табло к фонарю у ёлки
  [[640, 372], [560, 420], [462, 446], 9],
  // от колеса к левому фонарю
  [[14, 450], [134, 478], [254, 440], 9],
];
const BULBS = WIRES.flatMap(([a, c, b, n]) => string(a, c, b, n));
const LAMPS = [14, 462];

/** Провода и столбы фонарей — неподвижная часть, рисуется внутри SVG сцены. */
function FairWiresImpl() {
  return (
    <g aria-hidden>
      {WIRES.map(([[x0, y0], [cx, cy], [x1, y1]], i) => (
        <path key={i} d={`M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}`} fill="none" stroke="#2b3550" strokeWidth="1.6" />
      ))}
      {LAMPS.map((x) => (
        <g key={x}>
          <rect x={x - 3.5} y="446" width="7" height="156" fill="#2f3b52" />
          <rect x={x - 9} y="596" width="18" height="8" rx="2" fill="#2f3b52" />
          <path d={`M${x - 12} 446h24l-4 -6h-16z`} fill="#2f3b52" />
          <path d={`M${x - 9} 446l-3 -26h24l-3 26z`} fill="#ffe9a8" stroke="#2f3b52" strokeWidth="2.5" />
          <path d={`M${x - 14} 420h28l-14 -12z`} fill="#2f3b52" />
          <path d={`M${x - 14} 420h28l-14 -12z`} fill="none" stroke="#eef4fc" strokeWidth="2" strokeDasharray="0 0 28 60" />
        </g>
      ))}
    </g>
  );
}

/** Лампочки: три слоя по очереди гаснут — по гирлянде бежит волна. */
function FairBulbsImpl() {
  return [0, 1, 2].map((g) => (
    <svg key={g} className={`fair-layer fair-live fair-bulbs fair-bulbs${g}`} viewBox="0 0 1200 700" aria-hidden>
      {BULBS.map(([x, y], i) =>
        i % 3 === g ? (
          <g key={i}>
            <circle cx={x} cy={y + 5} r="7" fill={BULB_COLORS[i % BULB_COLORS.length]} opacity=".3" />
            <circle cx={x} cy={y + 5} r="3.4" fill={BULB_COLORS[i % BULB_COLORS.length]} />
            <rect x={x - 1.6} y={y} width="3.2" height="3" fill="#2b3550" />
          </g>
        ) : null
      )}
    </svg>
  ));
}

/** Тёплые ореолы: у фонарей и у окошек ларьков. HTML-слой поверх сцены. */
function FairGlowsImpl({ stalls }) {
  return (
    <div className="fair-glows" aria-hidden>
      {LAMPS.map((x, i) => (
        <i key={x} className="fair-glow lamp-glow" style={{ ...place(x - 70, 433 - 70, 140, 140), animationDelay: `${-i * 1.7}s` }} />
      ))}
      {stalls.map((s, i) => (
        <i key={s.x} className="fair-glow window-glow" style={{ ...place(s.x - 30, 470, 220, 110), animationDelay: `${-i * 1.3}s` }} />
      ))}
    </div>
  );
}

// ---------- прохожие ----------

const WALK_SCALE = 0.4;
const ART_W = 190;
const ART_H = 182;
const WALKERS = [
  { look: LOOKS[5], scarf: '#457bd6', hold: 'none', extra: 'balloon', dir: 1, dur: 30, delay: -4 },
  { look: LOOKS[6], scarf: '#e63946', hold: 'none', extra: 'tree', dir: -1, dur: 38, delay: -22 },
  { look: LOOKS[1], scarf: '#f4c95d', hold: 'bag', extra: null, dir: 1, dur: 34, delay: -19 },
];

function Balloon() {
  return (
    <g className="fw-balloon">
      <path d="M48 140Q30 80 40 -6" fill="none" stroke="#fff" strokeWidth="2" />
      <ellipse cx="40" cy="-34" rx="24" ry="29" fill="#e63946" />
      <ellipse cx="31" cy="-45" rx="6" ry="9" fill="rgba(255,255,255,.45)" />
      <path d="M36 -5l4 -2l4 2z" fill="#b3122b" />
    </g>
  );
}

function CarriedTree() {
  return (
    <g transform="translate(40 40) rotate(-28)">
      <rect x="-5" y="20" width="10" height="26" fill="#7a4a2a" />
      <path d="M0 -70L26 -20H14L34 22H-34L-14 -20H-26Z" fill="#2f7d4a" />
      <path d="M0 -70L10 -50L0 -54L-10 -50Z" fill="#eef4fc" />
      <circle cx="-8" cy="-14" r="4" fill="#ffd56b" />
      <circle cx="12" cy="4" r="4" fill="#ff5d73" />
    </g>
  );
}

/** Слоник идёт через ярмарку перед ларьками: перемещение и шаг — CSS-анимации. */
function Walker({ w, y, i }) {
  const width = ART_W * WALK_SCALE;
  const travel = ((1200 + width * 2 + 120) / width) * 100; // в % от ширины самого слоника
  const startX = w.dir > 0 ? -width - 60 : 1200 + 60;
  return (
    <div
      className="fw-walker"
      data-drop={`wk-${i}`}
      style={{ ...place(startX, y - ART_H * WALK_SCALE, width, ART_H * WALK_SCALE), '--travel': `${w.dir * travel}%`, animationDuration: `${w.dur}s`, animationDelay: `${w.delay}s` }}
    >
      <div className="fw-step ep-walk" style={{ transform: w.dir < 0 ? 'scaleX(-1)' : undefined }}>
        <svg viewBox={POSE_VIEW.wave} overflow="visible">
          {w.extra === 'tree' && <CarriedTree />}
          <ElephantArt pose="wave" look={w.look} scarf={w.scarf} hold={w.hold} waving={false} />
          {w.extra === 'balloon' && <Balloon />}
        </svg>
      </div>
    </div>
  );
}

/** Двое слоников на снегу за колесом кидаются снежками — слой под колесом. */
function SnowballFightImpl() {
  const s = 0.3;
  const w = ART_W * s;
  const h = ART_H * s;
  const ax = 72;
  const bx = 186;
  const y = 532;
  return (
    <div className="fair-people" aria-hidden>
      <div className="fw-thrower a" data-drop="sb-a" style={place(ax - w / 2, y - h, w, h)}>
        <svg viewBox={POSE_VIEW.wave}>
          <ElephantArt pose="wave" look={LOOKS[4]} scarf="#8bc34a" hold="none" waving={false} />
        </svg>
      </div>
      <div className="fw-thrower b" data-drop="sb-b" style={place(bx - w / 2, y - h, w, h)}>
        <svg viewBox={POSE_VIEW.wave} style={{ transform: 'scaleX(-1)' }}>
          <ElephantArt pose="wave" look={LOOKS[2]} scarf="#b388ff" hold="none" waving={false} />
        </svg>
      </div>
      <div className="fw-ball-x" style={{ ...place(ax + 14, y - h * 0.62, 8, 8), '--to': `${((bx - ax - 28) / 8) * 100}%` }}>
        <i className="fw-ball-y" />
      </div>
      <i className="fw-puff a" style={place(bx - 18, y - h * 0.7, 20, 20)} />
      <i className="fw-puff b" style={place(ax - 2, y - h * 0.7, 20, 20)} />
    </div>
  );
}

/** Прохожие — HTML-слой внутри сцены, между ларьками и катком. Им можно отдать покупку. */
function FairPeopleImpl() {
  return (
    <div className="fair-people" aria-hidden>
      {WALKERS.map((w, i) => (
        <Walker key={i} i={i} w={w} y={612 + i * 5} />
      ))}
    </div>
  );
}

// ---------- небо: падающие звёзды и северное сияние ----------

/** calm — пока над ярмаркой НЛО: новое сияние не начинается, а идущее плавно гаснет. */
function FairSkyImpl({ calm = false }) {
  const [meteor, setMeteor] = useState(null);
  const [aurora, setAurora] = useState(0);
  const calmRef = useRef(calm);
  calmRef.current = calm;
  useEffect(() => {
    if (reduceMotion()) return undefined;
    const timers = [];
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));
    const shoot = () => {
      setMeteor({ id: Date.now(), left: 30 + Math.random() * 60, top: 4 + Math.random() * 22 });
      later(7000 + Math.random() * 8000, shoot);
    };
    const glow = () => {
      if (calmRef.current) return later(5000, glow); // НЛО ещё здесь — сияние попозже
      setAurora((n) => n + 1);
      later(10000, () => setAurora(0));
      // в лёгком режиме сияние вдвое реже
      later((40000 + Math.random() * 20000) * (document.body.classList.contains('lite') ? 2 : 1), glow);
    };
    later(3000, shoot);
    later(8000, glow);
    return () => timers.forEach(clearTimeout);
  }, []);
  return (
    <>
      <div className={`fair-sky-fx${calm ? ' calm' : ''}`}>
        <Aurora run={aurora} />
      </div>
      {meteor && <i key={meteor.id} className="fair-meteor" style={{ left: `${meteor.left}%`, top: `${meteor.top}%` }} aria-hidden />}
    </>
  );
}

// перерисовываются, только когда меняются их данные (а не при каждом рендере ярмарки)
export const FairSnow = memo(FairSnowImpl);
export const FairWires = memo(FairWiresImpl);
export const FairBulbs = memo(FairBulbsImpl);
export const FairGlows = memo(FairGlowsImpl);
export const SnowballFight = memo(SnowballFightImpl);
export const FairPeople = memo(FairPeopleImpl);
export const FairSky = memo(FairSkyImpl);
