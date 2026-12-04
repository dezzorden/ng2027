import { useEffect, useRef, useState } from 'react';
import { ElephantArt, LOOKS } from './Elephant.jsx';

// Жизнь на ярмарке без кликов: каток, Дед Мороз-слоник, новогодний отсчёт; плюс конфетти для кликов.

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Вызывает frame(t) каждый кадр (t — мс с появления). Без setState на каждом кадре:
 * анимация двигает элементы через ref, а React перерисовывается только при смене состояния.
 * При «уменьшении движения» frame вызывается один раз с t = 0.
 */
function useFrame(frame) {
  const fn = useRef(frame);
  fn.current = frame;
  useEffect(() => {
    if (reduceMotion()) {
      fn.current(0);
      return undefined;
    }
    let raf;
    const start = performance.now();
    const tick = (now) => {
      fn.current(now - start);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
}

/** Слоник в сцене: ноги в (0, 0), положение задаёт внешний transform. */
function FellaArt({ children, ...art }) {
  return (
    <>
      {children}
      <g transform="translate(-95 -176)">
        <ElephantArt pose="wave" {...art} />
      </g>
    </>
  );
}

/* ---------- каток ---------- */
const RINK = { cx: 360, cy: 656, rx: 150, ry: 26 };
const SKATERS = [
  { scarf: '#457bd6', look: LOOKS[3], speed: 0.55, phase: 0 },
  { scarf: '#e85d9a', look: LOOKS[2], speed: 0.55, phase: 2.1 },
  { scarf: '#8bc34a', look: LOOKS[4], speed: 0.55, phase: 4.2 },
];
const FALL_EVERY = 11000; // раз в 11 с первый слоник падает

/** Падение по фазам (секунды цикла): едет → падает → лежит → встаёт → отряхивается. */
function fallPose(p) {
  if (p < 6) return { rot: 0, dx: 0, moving: true };
  if (p < 6.35) return { rot: -82 * ((p - 6) / 0.35), dx: 0, moving: false };
  if (p < 8) return { rot: -82, dx: 0, moving: false, dazed: true };
  if (p < 8.6) return { rot: -82 * (1 - (p - 8) / 0.6), dx: 0, moving: false };
  if (p < 9.8) {
    const k = Math.sin((p - 8.6) * 38);
    return { rot: k * 7, dx: k * 2.5, moving: false, shake: true };
  }
  return { rot: 0, dx: 0, moving: true };
}

export function Rink() {
  const boxRef = useRef(null);
  const skRefs = useRef([]);
  const fxRef = useRef(null);
  const sim = useRef({ last: 0, angle0: SKATERS[0].phase, order: '', kind: '' });
  const [fx, setFx] = useState({ kind: '', flip: false }); // 💫 или снежные брызги у упавшего

  useFrame((t) => {
    const m = sim.current;
    const pose = fallPose((t % FALL_EVERY) / 1000);
    // первый слоник стоит на месте, пока лежит и отряхивается, а потом догоняет своё место в кругу
    // (иначе отстаёт ровно на расстояние до соседа и сливается с ним)
    const lag = SKATERS[0].phase + (t / 1000) * SKATERS[0].speed - m.angle0;
    if (pose.moving) m.angle0 += ((t - m.last) / 1000) * (SKATERS[0].speed + Math.min(lag * 0.6, 0.6));
    m.last = t;
    // пока отстаёт — едет по внутренней дорожке, чтобы не наезжать на других
    const inner = Math.min(lag / 0.5, 1);

    const pos = SKATERS.map((sk, i) => {
      const a = i === 0 ? m.angle0 : sk.phase + (t / 1000) * sk.speed;
      const p = i === 0 ? pose : { rot: 0, dx: 0 };
      const flip = Math.sin(a) < 0; // едут против часовой: внизу — вправо, вверху — влево
      const x = RINK.cx + Math.cos(a) * (RINK.rx - 40 - (i === 0 ? inner * 42 : 0)) + p.dx;
      const y = RINK.cy + Math.sin(a) * (RINK.ry - 10 - (i === 0 ? inner * 9 : 0)) + 4;
      skRefs.current[i]?.setAttribute('transform', `translate(${x} ${y}) rotate(${p.rot * (flip ? -1 : 1)}) scale(${flip ? -0.3 : 0.3} 0.3)`);
      return { i, x, y, flip };
    });
    // кто ниже на льду — тот ближе к нам: переставляем порядок, только когда он меняется
    const sorted = [...pos].sort((a, b) => a.y - b.y);
    const order = sorted.map((p) => p.i).join();
    if (order !== m.order && boxRef.current) {
      sorted.forEach((p) => skRefs.current[p.i] && boxRef.current.appendChild(skRefs.current[p.i]));
      m.order = order;
    }
    fxRef.current?.setAttribute('transform', `translate(${pos[0].x} ${pos[0].y})`);
    const kind = pose.dazed ? 'dazed' : pose.shake ? 'shake' : '';
    if (kind !== m.kind) {
      m.kind = kind;
      setFx({ kind, flip: pos[0].flip });
    }
  });

  return (
    <g>
      <ellipse cx={RINK.cx} cy={RINK.cy + 4} rx={RINK.rx + 10} ry={RINK.ry + 8} fill="#f6faff" />
      <ellipse cx={RINK.cx} cy={RINK.cy} rx={RINK.rx} ry={RINK.ry} fill="#bfe2fb" />
      <ellipse cx={RINK.cx - 30} cy={RINK.cy - 6} rx={RINK.rx * 0.55} ry={RINK.ry * 0.35} fill="rgba(255,255,255,.45)" />
      <path d={`M${RINK.cx - 60} ${RINK.cy + 8}q40 6 90 -2M${RINK.cx + 40} ${RINK.cy - 10}q30 4 60 -4`} fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="1.5" />
      <g ref={boxRef}>
        {SKATERS.map((sk, i) => (
          <g key={i} ref={(el) => (skRefs.current[i] = el)}>
            <FellaArt scarf={sk.scarf} look={sk.look} hold="none" waving={false}>
              {/* коньки */}
              <path d="M-46 4h40M10 4h40" stroke="#dfe6ee" strokeWidth="5" strokeLinecap="round" />
            </FellaArt>
          </g>
        ))}
      </g>
      <g ref={fxRef}>
        {fx.kind === 'dazed' && (
          <g className="dizzy" transform={`translate(${fx.flip ? 26 : -26} -22)`}>
            <text fontSize="12" textAnchor="middle">💫</text>
          </g>
        )}
        {fx.kind === 'shake' && [-14, 0, 14].map((dx) => <circle key={dx} className="snow-puff" cx={dx} cy={-6} r="4" />)}
      </g>
    </g>
  );
}

/* ---------- Дед Мороз-слоник ---------- */
const SANTA_LOOK = { tone: 'red', hat: 'santa', eyes: 'happy', coat: true }; // шуба и борода
const SANTA_SPEED = 95; // ед./с
const SANTA_PAUSE = 1.8; // с у каждого слоника
const SANTA_CYCLE = 38; // с
const SANTA_DELAY = 3; // первый выход через 3 с

/** Где Дед Мороз в момент sec: { x, stop } (stop — номер слоника, у которого стоит), до выхода — null. */
function santaAt(sec, stops) {
  let tt = ((sec - SANTA_DELAY) % SANTA_CYCLE + SANTA_CYCLE) % SANTA_CYCLE;
  if (sec < SANTA_DELAY) return null;
  let x = -140;
  for (let k = 0; k < stops.length; k++) {
    const walk = (stops[k] - x) / SANTA_SPEED;
    if (tt < walk) return { x: x + tt * SANTA_SPEED, stop: -1, done: k };
    tt -= walk;
    x = stops[k];
    if (tt < SANTA_PAUSE) return { x, stop: k, into: tt / SANTA_PAUSE, done: k };
    tt -= SANTA_PAUSE;
  }
  const end = x + tt * SANTA_SPEED;
  return end > 1340 ? null : { x: end, stop: -1, done: stops.length };
}

/** buyers — [{x}] слоников, которым он дарит подарки (по пути слева направо). */
export function SantaWalk({ buyers }) {
  const santaRef = useRef(null);
  const giftRef = useRef(null);
  const [st, setSt] = useState({ on: false, walking: true, given: 0, flying: false });
  const lastKey = useRef('');

  useFrame((t) => {
    if (!t) return; // при «уменьшении движения» Дед Мороз не выходит
    const s = santaAt(t / 1000, buyers.map((b) => b.x - 86));
    const flying = Boolean(s && s.stop >= 0 && s.into < 0.55);
    const next = s
      ? { on: true, walking: s.stop < 0, given: s.stop >= 0 && !flying ? s.stop + 1 : s.done, flying }
      : { on: false, walking: true, given: 0, flying: false };
    const key = `${next.on}${next.walking}${next.given}${next.flying}`;
    if (key !== lastKey.current) {
      lastKey.current = key;
      setSt(next);
    }
    if (!s) return;
    const bob = s.stop < 0 ? -Math.abs(Math.sin((t / 1000) * 7)) * 4 : 0;
    santaRef.current?.setAttribute('transform', `translate(${s.x} ${694 + bob}) scale(0.6 0.6)`);
    if (flying && giftRef.current) {
      // подарок летит по дуге в первой половине остановки
      const k = s.into / 0.55;
      const from = [s.x + 30, 640];
      const to = [buyers[s.stop].x + 30, 668];
      const gx = from[0] + (to[0] - from[0]) * k;
      const gy = from[1] + (to[1] - from[1]) * k - Math.sin(Math.PI * k) * 46;
      giftRef.current.setAttribute('transform', `translate(${gx} ${gy}) rotate(${k * 360})`);
    }
  });

  if (!st.on) return null;
  return (
    <g>
      {/* уже подаренные — лежат у ног */}
      {buyers.slice(0, st.given).map((b, i) => (
        <g key={i} transform={`translate(${b.x + 30} 668)`}>
          <g className="santa-gift">
            <Gift />
          </g>
        </g>
      ))}
      <g ref={santaRef} transform="translate(-200 694) scale(0.6 0.6)">
        <FellaArt scarf="#e63946" look={SANTA_LOOK} hold="none" waving={!st.walking}>
          {/* мешок с подарками за спиной */}
          <g transform="translate(-100 -64) scale(1.25)">
            <rect x="-14" y="-58" width="14" height="14" rx="2" fill="#2a9d8f" transform="rotate(-14)" />
            <rect x="2" y="-60" width="13" height="16" rx="2" fill="#f4c95d" transform="rotate(10)" />
            <path d="M-26 8 Q-34 -40 0 -48 Q34 -40 26 8 Z" fill="#7b1e2b" />
            <path d="M-20 -6 Q0 2 20 -6" fill="none" stroke="#5c1420" strokeWidth="3" />
            <path d="M-12 -44 q12 8 24 0" fill="none" stroke="#f4c95d" strokeWidth="5" strokeLinecap="round" />
            <circle cx="-8" cy="-20" r="4" fill="#f4c95d" />
            <circle cx="9" cy="-10" r="3" fill="#fff" />
            <circle cx="2" cy="-30" r="2.5" fill="#fff" />
          </g>
        </FellaArt>
      </g>
      {st.flying && (
        <g ref={giftRef} transform="translate(-100 -100)">
          <Gift />
        </g>
      )}
    </g>
  );
}

function Gift() {
  return (
    <g>
      <rect x="-9" y="-16" width="18" height="16" rx="2" fill="#2a9d8f" />
      <rect x="-2" y="-16" width="4" height="16" fill="#f4c95d" />
      <path d="M0 -16q-7 -7 -8 -1q1 2 8 1q7 -7 8 -1q-1 2 -8 1" fill="#f4c95d" />
    </g>
  );
}

/* ---------- новогодний отсчёт ---------- */
const plural = (n, [one, few, many]) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};

export function countdownText(now = new Date()) {
  if (now.getMonth() === 0 && now.getDate() <= 14) return `С Новым ${now.getFullYear()} годом! 🎉`;
  const ms = new Date(now.getFullYear() + 1, 0, 1) - now;
  const days = Math.floor(ms / 864e5);
  const hours = Math.floor((ms % 864e5) / 36e5);
  const mins = Math.floor((ms % 36e5) / 6e4);
  const d = `${days} ${plural(days, ['день', 'дня', 'дней'])}`;
  const h = `${hours} ${plural(hours, ['час', 'часа', 'часов'])}`;
  const m = `${mins} ${plural(mins, ['минута', 'минуты', 'минут'])}`;
  return `До Нового года: ${days ? `${d} ${h}` : `${h} ${m}`}`;
}

/** Арка над ларьками с табличкой-отсчётом. */
export function Countdown() {
  const [text, setText] = useState(countdownText);
  useEffect(() => {
    const id = setInterval(() => setText(countdownText()), 30000);
    return () => clearInterval(id);
  }, []);
  const w = Math.max(300, text.length * 9.6 + 40);
  const cx = 915;
  return (
    <g>
      {/* столбы арки */}
      {[640, 1186].map((x) => (
        <g key={x}>
          <rect x={x - 5} y="318" width="10" height="282" fill="#7a4a2a" />
          <circle cx={x} cy="316" r="9" fill="#f4c95d" />
        </g>
      ))}
      <path d={`M640 322Q${(640 + cx - w / 2) / 2} 340 ${cx - w / 2} 330M1186 322Q${(1186 + cx + w / 2) / 2} 340 ${cx + w / 2} 330`} fill="none" stroke="#f4e3b0" strokeWidth="2" />
      <rect x={cx - w / 2} y="306" width={w} height="46" rx="10" fill="#7a4a2a" />
      <rect x={cx - w / 2 + 5} y="311" width={w - 10} height="36" rx="7" fill="#fff4e0" />
      {Array.from({ length: Math.floor(w / 22) }, (_, i) => (
        <circle key={i} cx={cx - w / 2 + 11 + i * 22} cy="306" r="3" className={`lamp lamp${i % 3}`} />
      ))}
      <text x={cx} y="335" textAnchor="middle" fontSize="18" fontWeight="800" fill="#c1121f" fontFamily="Nunito, sans-serif">
        {text}
      </text>
    </g>
  );
}

/* ---------- конфетти ---------- */
const CONFETTI_COLORS = ['#e63946', '#f4c95d', '#2a9d8f', '#457bd6', '#e85d9a', '#b388ff', '#fff'];

export function Confetti({ x, y }) {
  const [bits] = useState(() =>
    Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2 + Math.random() * 0.3;
      const v = 40 + Math.random() * 60;
      return {
        c: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        style: {
          '--dx': `${Math.cos(a) * v}px`,
          '--dy': `${Math.sin(a) * v * 0.7 + 50}px`,
          '--r': `${(Math.random() - 0.5) * 720}deg`,
          animationDelay: `${Math.random() * 0.12}s`,
        },
      };
    })
  );
  return (
    <g transform={`translate(${x} ${y})`}>
      {bits.map((b, i) => (
        <rect key={i} className="confetti" x="-3" y="-4.5" width="6" height="9" rx="1" fill={b.c} style={b.style} />
      ))}
    </g>
  );
}
