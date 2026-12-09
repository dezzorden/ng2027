import { memo, useEffect, useRef, useState } from 'react';
import { ElephantArt, LOOKS, POSE_VIEW } from './Elephant.jsx';
import { FIRE_AT } from './Fireworks.jsx';
import { boop } from '../lib/sfx.js';
import { unlock } from '../lib/secrets.js';
import { lookOf, readMine } from './MyElephant.jsx';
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
      aria-hidden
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
    <div className="fair-people">
      {WALKERS.map((w, i) => (
        <Walker key={i} i={i} w={w} y={612 + i * 5} />
      ))}
      <MyWalker i={WALKERS.length} y={612 + WALKERS.length * 5} />
    </div>
  );
}

/**
 * Свой слоник (наряд из «Моего снегопада») гуляет по ярмарке с табличкой-именем.
 * Нажали — останавливается, машет и здоровается; с покупкой в руках — его можно угостить, как любого прохожего.
 */
function MyWalker({ i, y }) {
  const [mine, setMine] = useState(readMine);
  const [hi, setHi] = useState(0);
  const [tag, setTag] = useState(true); // табличка с именем видна только первые секунды
  const ref = useRef(null);
  const timer = useRef(0);
  useEffect(() => {
    const t = setTimeout(() => setTag(false), 5000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const sync = () => setMine(readMine());
    window.addEventListener('my-elephant', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('my-elephant', sync);
      window.removeEventListener('storage', sync);
      clearTimeout(timer.current);
    };
  }, []);
  if (!mine) return null;
  const w = { dir: 1, dur: 32, delay: -12 };
  const width = ART_W * WALK_SCALE;
  const height = ART_H * WALK_SCALE;
  const travel = ((1200 + width * 2 + 120) / width) * 100;
  const wave = (e) => {
    if (e.currentTarget.closest('.fair')?.classList.contains('holding')) return; // с покупкой — это угощение, его делает ярмарка
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    e.stopPropagation();
    e.preventDefault();
    boop();
    unlock('my-walker');
    const el = ref.current;
    el.classList.add('fw-fed');
    setHi((n) => n + 1);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      el.classList.remove('fw-fed');
      setHi(0);
    }, 2400);
  };
  const name = mine.name || 'Твой слоник';
  const hello = mine.name ? `Привет! Я твой слоник ${mine.name} 👋` : 'Привет! Я твой слоник 👋';
  return (
    <div
      ref={ref}
      className="fw-walker my-walker"
      data-drop={`wk-${i}`}
      role="button"
      tabIndex={0}
      aria-label={`${name} — твой слоник, помахать`}
      onClick={wave}
      onKeyDown={wave}
      style={{ ...place(-width - 60, y - height, width, height), '--travel': `${travel}%`, animationDuration: `${w.dur}s`, animationDelay: `${w.delay}s` }}
    >
      <span className={`my-walker-tag${hi || tag ? '' : ' hide'}`}>{hi ? hello : name}</span>
      <div className="fw-step ep-walk">
        <svg viewBox={POSE_VIEW.wave} overflow="visible">
          <ElephantArt pose="wave" look={lookOf(mine)} scarf={mine.scarf} hold="none" waving={hi > 0} />
        </svg>
      </div>
    </div>
  );
}

// ---------- вдалеке на вершине горы слоники смотрят салют ----------

const WATCH_S = 0.16;
const WATCHERS = [
  { x: 681, y: 347, look: LOOKS[1], scarf: '#f4c95d' },
  { x: 704, y: 334, look: LOOKS[4], scarf: '#6c4bd1' },
  { x: 728, y: 348, look: LOOKS[2], scarf: '#2a9d8f', flip: true },
];

/** Головы подняты к небу; когда пускают ракету (или просто от восторга) — подпрыгивают. */
function FairWatchersImpl() {
  const box = useRef(null);
  useEffect(() => {
    if (reduceMotion()) return undefined;
    let off = 0;
    let idle = 0;
    const cheer = () => {
      const el = box.current;
      if (!el || el.classList.contains('cheer')) return;
      el.classList.add('cheer');
      off = setTimeout(() => el.classList.remove('cheer'), 1400);
    };
    const wow = () => {
      cheer();
      idle = setTimeout(wow, 12000 + Math.random() * 10000);
    };
    idle = setTimeout(wow, 6000);
    window.addEventListener(FIRE_AT, cheer);
    return () => {
      clearTimeout(off);
      clearTimeout(idle);
      window.removeEventListener(FIRE_AT, cheer);
    };
  }, []);
  const w = ART_W * WATCH_S;
  const h = ART_H * WATCH_S;
  return (
    <div className="fair-people fair-watchers" ref={box} aria-hidden>
      {WATCHERS.map((m, i) => (
        <div key={i} className="fair-watch" style={{ ...place(m.x - w / 2, m.y - h, w, h), '--d': `${i * 0.12}s` }}>
          <svg viewBox={POSE_VIEW.wave} style={m.flip ? { transform: 'scaleX(-1)' } : undefined}>
            <ElephantArt pose="wave" look={m.look} scarf={m.scarf} hold="none" waving={false} />
          </svg>
        </div>
      ))}
    </div>
  );
}

// ---------- семья за колесом обозрения: мама и папа обнялись щекой к щеке, между ними слонёнок ----------

const FAM = { x: 300, y: 580, s: 0.32 };
const DAD = LOOKS[3];
const MOM = LOOKS[2];
const KID = { tone: 'coral', hat: 'beanie', hatColor: '#f4c95d', eyes: 'happy', stripes: false };
const FAM_W = 286; // ширина рисунка пары: папа смотрит вправо, мама (отражённая) — влево

/** Нажали на семью — все трое машут лапками и здороваются. */
function FairFamilyImpl() {
  const [wave, setWave] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const hello = (e) => {
    e.stopPropagation(); // не запускать ракету и не «отдавать покупку» небу
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    boop();
    unlock('family');
    setWave((n) => n + 1);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setWave(0), 2600);
  };
  const waving = wave > 0;
  const s = FAM.s;
  const pw = FAM_W * s;
  const ph = 192 * s;
  const kw = ART_W * s * 0.55;
  const kh = ART_H * s * 0.55;
  return (
    <div className={`fair-people fam${waving ? ' waving' : ''}`} onClick={hello} onKeyDown={hello}>
      <div className="fam-parents" style={place(FAM.x - pw / 2, FAM.y - ph, pw, ph)}>
        <svg viewBox={`0 -10 ${FAM_W} 192`}>
          {/* оба чуть наклонились друг к другу */}
          <g transform="rotate(7 95 182)">
            <ElephantArt pose="wave" look={DAD} scarf="#457bd6" hold="none" waving={waving} />
          </g>
          <g transform={`translate(${FAM_W} 0) scale(-1 1) rotate(7 95 182)`}>
            <ElephantArt pose="wave" look={MOM} scarf="#ff8fab" hold="none" waving={waving} />
          </g>
        </svg>
      </div>
      <div className="fam-kid" style={place(FAM.x - kw / 2 + 4, FAM.y - kh + 2, kw, kh)}>
        <svg viewBox={POSE_VIEW.wave}>
          <ElephantArt pose="wave" look={KID} scarf="#8bc34a" hold="none" waving={waving} />
        </svg>
      </div>
      {/* невидимая кнопка поверх семьи — для клавиатуры и экранных дикторов */}
      <div className="fam-hit" role="button" tabIndex={0} aria-label="Семья слоников — помахать" style={place(FAM.x - pw / 2, FAM.y - ph, pw, ph)} />
      {waving && (
        <div key={wave} className="fam-hi" style={place(FAM.x - 40, FAM.y - ph - 34, 80, 22)}>
          <svg viewBox="0 0 80 22">
            <rect x="1" y="1" width="78" height="20" rx="10" fill="#fff" stroke="#f4c95d" strokeWidth="2" />
            <text x="40" y="15.5" textAnchor="middle" fontSize="12" fontWeight="800" fill="#7a2a12" fontFamily="Nunito, sans-serif">Привет! 👋</text>
          </svg>
        </div>
      )}
      <div className="fam-heart" style={place(FAM.x - 9, FAM.y - ph - 12, 18, 18)}>
        <svg viewBox="0 0 20 20">
          <path d="M10 17 C2 11 1 7 3.5 4.5 C6 2 9 3.5 10 6 C11 3.5 14 2 16.5 4.5 C19 7 18 11 10 17Z" fill="#ff5d73" stroke="#fff" strokeWidth="1.4" />
        </svg>
      </div>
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
export const FairWatchers = memo(FairWatchersImpl);
export const FairFamily = memo(FairFamilyImpl);
