import { memo, useEffect, useRef, useState } from 'react';
import { ElephantArt, ElephantHead, LOOKS, toneStyle } from './Elephant.jsx';
import { jingle } from '../lib/sfx.js';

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

/** Облачко «спасибо» над угощённым слоником; (0, 0) — над головой. */
export function ThanksBubble({ text }) {
  return (
    <g className="fed-bubble">
      <rect x={-(text.length * 4.6 + 16)} y="-38" width={text.length * 9.2 + 32} height="32" rx="16" fill="#fff" stroke="#f4c95d" strokeWidth="2.5" />
      <path d="M0 0l-6 -8h12z" fill="#fff" />
      <text y="-17" textAnchor="middle" fontSize="15" fontWeight="800" fill="#7a2a12" fontFamily="Nunito, sans-serif">
        {text}
      </text>
    </g>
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
const MAX_RINK_STEP = 50; // мс: после паузы продолжаем движение от последнего кадра
const SKATE_SCALE = 0.6;
const STRIDE = 4.2; // рад/с — шаг толчка ногой

/** Конёк на ноге: ботинок, шнуровка и лезвие с загнутым носком. Ступня — в (x, 0). */
function Skate({ x }) {
  return (
    <g>
      <path d={`M${x - 7} -9h11q6 0 6 6v3h-17z`} fill="#f4f6fb" stroke="#9aa8b8" strokeWidth="1" />
      <path d={`M${x - 3} -7l4 2M${x - 3} -4l4 2`} stroke="#e63946" strokeWidth="1.2" strokeLinecap="round" />
      <path d={`M${x - 4} 0v3M${x + 7} 0v3`} stroke="#7d8a99" strokeWidth="1.6" />
      <path d={`M${x - 10} 3.5H${x + 12}q4 0 3.5 -4`} fill="none" stroke="#c9d3de" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  );
}

/**
 * Слоник на коньках, смотрит вправо, коньки — в (0, 0). Ноги, руки и наклон корпуса
 * двигает Rink через ref (setAttribute) — без перерисовки React.
 */
function Skater({ sk, setPart }) {
  const arm = (k) => (
    <g ref={setPart(`arm${k}`)}>
      <path d="M0 0Q3 10 1 19" fill="none" stroke="#2b1712" strokeWidth="9.5" strokeLinecap="round" />
      <path d="M0 0Q3 10 1 19" fill="none" style={{ stroke: 'var(--ep-body)' }} strokeWidth="6.5" strokeLinecap="round" />
    </g>
  );
  const leg = (k) => (
    <g ref={setPart(`leg${k}`)}>
      <rect x="-6" y="-28" width="12" height="22" rx="5" style={{ fill: k ? 'var(--ep-dark)' : 'var(--ep-body)' }} />
      <Skate x={0} />
    </g>
  );
  return (
    <g style={toneStyle(sk.look.tone)}>
      {leg(1)}
      <g ref={setPart('body')}>
        <g transform="translate(-6 -50)">{arm(1)}</g>
        <ellipse cx="0" cy="-41" rx="17" ry="18" style={{ fill: 'var(--ep-body)' }} />
        <ellipse cx="4" cy="-38" rx="9" ry="11" style={{ fill: 'var(--ep-light)' }} opacity=".8" />
        <path d="M-15 -36q-8 3 -7 12" fill="none" style={{ stroke: 'var(--ep-dark)' }} strokeWidth="3" strokeLinecap="round" />
        <g ref={setPart('head')}>
          <g transform="translate(2 -69) scale(1.05)">
            <ElephantHead scarf={sk.scarf} look={sk.look} />
          </g>
        </g>
        <path ref={setPart('scarf')} d="M-8 -55q-10 2 -20 -2l-1 6q10 4 20 1z" fill={sk.scarf} />
        <g transform="translate(6 -50)">{arm(0)}</g>
      </g>
      {leg(0)}
    </g>
  );
}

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

/** fed — { i, id, text }: кого из конькобежцев угостили; он подпрыгивает, облачко едет за ним. */
function RinkImpl({ fed }) {
  const fedRef = useRef(null);
  if (fed && fedRef.current?.id !== fed.id) fedRef.current = { ...fed, at: performance.now() };
  if (!fed) fedRef.current = null;
  const followRefs = useRef([]);
  const boxRef = useRef(null);
  const skRefs = useRef([]);
  const parts = useRef([]);
  const setPart = (i) => (key) => (el) => ((parts.current[i] ??= {})[key] = el);
  const fxRef = useRef(null);
  const sim = useRef({ last: 0, time: 0, angle0: SKATERS[0].phase, inner: 0, order: '', kind: '' });
  const [fx, setFx] = useState({ kind: '', flip: false }); // 💫 или снежные брызги у упавшего

  useFrame((elapsed) => {
    const m = sim.current;
    const step = Math.max(0, Math.min(elapsed - m.last, MAX_RINK_STEP));
    m.last = elapsed;
    m.time += step;
    const t = m.time;
    const pose = fallPose((t % FALL_EVERY) / 1000);
    // Пока слоник лежит и отряхивается, его место на льду не меняется.
    // Затем он догоняет своё место в кругу по внутренней дорожке.
    if (pose.moving) {
      const { phase, speed } = SKATERS[0];
      const target = phase + (t / 1000) * speed;
      const lag = Math.max(0, target - m.angle0);
      const dt = step / 1000;
      m.angle0 += Math.min(lag, dt * (speed + Math.min(lag * 0.6, 0.6)));
      const inner = Math.min(Math.max(0, target - m.angle0) / 0.5, 1);
      m.inner += Math.max(-2 * dt, Math.min(inner - m.inner, 2 * dt));
    }

    const pos = SKATERS.map((sk, i) => {
      const a = i === 0 ? m.angle0 : sk.phase + (t / 1000) * sk.speed;
      const p = i === 0 ? pose : { rot: 0, dx: 0 };
      const flip = Math.sin(a) < 0; // едут против часовой: внизу — вправо, вверху — влево
      const x = RINK.cx + Math.cos(a) * (RINK.rx - 40 - (i === 0 ? m.inner * 42 : 0)) + p.dx;
      const y = RINK.cy + Math.sin(a) * (RINK.ry - 10 - (i === 0 ? m.inner * 9 : 0)) + 4;
      // толчок: нога уходит назад и чуть вверх, другая скользит; руки машут навстречу ногам
      const moving = i !== 0 || pose.moving;
      const ph = (t / 1000) * STRIDE + i * 1.7;
      const push = [Math.max(0, Math.sin(ph)), Math.max(0, -Math.sin(ph))];
      const f = fedRef.current;
      const since = f && f.i === i ? performance.now() - f.at : Infinity;
      const cheer = since < 900 ? Math.abs(Math.sin((since / 900) * Math.PI * 2)) * 14 : 0;
      const bob = (moving ? Math.abs(Math.sin(ph)) * 1.6 : 0) + cheer / SKATE_SCALE;
      followRefs.current[i]?.setAttribute('transform', `translate(${x} ${y - 62})`);
      skRefs.current[i]?.setAttribute('transform', `translate(${x} ${y - bob * SKATE_SCALE}) rotate(${p.rot * (flip ? -1 : 1)}) scale(${flip ? -SKATE_SCALE : SKATE_SCALE} ${SKATE_SCALE})`);
      const el = parts.current[i];
      if (el?.body) {
        const falling = !moving;
        [0, 1].forEach((k) => {
          const r = moving ? push[k] * 48 - 4 : k ? -10 : 14;
          el[`leg${k}`].setAttribute('transform', `translate(0 ${moving ? -push[k] * 3 : 0}) rotate(${r.toFixed(1)} 0 -26)`);
          const a = falling ? (k ? -150 : -120) : Math.sin(ph + (k ? Math.PI : 0)) * 48 + (k ? 10 : -10);
          el[`arm${k}`].setAttribute('transform', `rotate(${a.toFixed(1)})`);
        });
        const lean = moving ? 12 + Math.sin(ph * 2) * 2 : -6;
        el.body.setAttribute('transform', `rotate(${lean.toFixed(1)} 0 -26)`);
        el.head.setAttribute('transform', `rotate(${(moving ? -6 + Math.sin(ph) * 3 : 0).toFixed(1)} 0 -58)`);
        el.scarf.setAttribute('transform', `rotate(${(Math.sin(t / 90 + i) * 9).toFixed(1)} -8 -53)`);
      }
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
          <g key={i} ref={(el) => (skRefs.current[i] = el)} data-drop={`sk-${i}`}>
            <Skater sk={sk} setPart={setPart(i)} />
          </g>
        ))}
      </g>
      {SKATERS.map((_, i) => (
        <g key={i} ref={(el) => (followRefs.current[i] = el)}>
          {fed?.i === i && <ThanksBubble key={fed.id} text={fed.text} />}
        </g>
      ))}
      <g ref={fxRef}>
        {fx.kind === 'dazed' && (
          // позиция — на внешней группе: CSS-покачивание .dizzy заменяет transform своей группы
          <g transform={`translate(${fx.flip ? 44 : -44} -16)`}>
            <g className="dizzy">
              <text fontSize="12" textAnchor="middle">💫</text>
            </g>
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

/**
 * buyers — [{x}] слоников, которым он дарит подарки (по пути слева направо).
 * posRef — сюда каждый кадр пишется x Деда Мороза (null, когда его нет на сцене);
 * say — { id, text }: реплика в облачке над ним, идёт вместе с ним.
 */
function SantaWalkImpl({ buyers, posRef, say }) {
  const santaRef = useRef(null);
  const giftRef = useRef(null);
  const [st, setSt] = useState({ on: false, walking: true, reach: false, flying: false, pop: -1 });
  const lastKey = useRef('');

  // остановка у слоника (доли SANTA_PAUSE): достаёт подарок из мешка → подарок летит слонику в руки →
  // слоник радуется, подарок раскрывается искорками и сердечками и тает
  useFrame((t) => {
    if (!t) return; // при «уменьшении движения» Дед Мороз не выходит
    const s = santaAt(t / 1000, buyers.map((b) => b.x - 86));
    if (posRef) posRef.current = s ? s.x : null;
    const at = s && s.stop >= 0 ? s.into : -1;
    const next = s
      ? { on: true, walking: s.stop < 0, reach: at >= 0 && at < GIVE.fly, flying: at >= GIVE.fly && at < GIVE.land, pop: at >= GIVE.land ? s.stop : -1 }
      : { on: false, walking: true, reach: false, flying: false, pop: -1 };
    const key = `${next.on}${next.walking}${next.reach}${next.flying}${next.pop}`;
    if (key !== lastKey.current) {
      // подарок долетел — слоник подпрыгивает от радости (класс прямо на элементе, без перерисовки ярмарки)
      if (next.pop >= 0) {
        const fella = document.querySelector(`[data-drop="el-${next.pop}"] .fair-dance`);
        fella?.classList.add('santa-joy');
        jingle();
        setTimeout(() => fella?.classList.remove('santa-joy'), 1000);
      }
      lastKey.current = key;
      setSt(next);
    }
    if (!s) return;
    // подпрыгивает дважды за шаг ногами (шаг — CSS .santa-walk, 0,42 с)
    const bob = s.stop < 0 ? -Math.abs(Math.sin(((t / 1000) * Math.PI) / 0.21)) * 3 : 0;
    santaRef.current?.setAttribute('transform', `translate(${s.x} ${694 + bob}) scale(0.6 0.6)`);
    if (next.flying && giftRef.current) {
      // из мешка за спиной — по высокой дуге прямо в руки слонику
      const k = (s.into - GIVE.fly) / (GIVE.land - GIVE.fly);
      const e = k * k * (3 - 2 * k);
      const from = [s.x - 58, 616];
      const to = handOf(buyers[s.stop]);
      const gx = from[0] + (to[0] - from[0]) * e;
      const gy = from[1] + (to[1] - from[1]) * e - Math.sin(Math.PI * e) * 74;
      giftRef.current.setAttribute('transform', `translate(${gx} ${gy}) rotate(${(1 - e) * -340}) scale(${0.55 + 0.45 * e})`);
    }
  });

  if (!st.on) return null;
  return (
    <g>
      <g ref={santaRef} transform="translate(-200 694) scale(0.6 0.6)" className={st.walking ? 'ep-walk santa-walk' : st.reach ? 'santa-reach' : undefined}>
        <FellaArt scarf="#e63946" look={SANTA_LOOK} hold="none" waving={!st.walking}>
          {/* мешок с подарками за спиной */}
          <g transform="translate(-100 -64) scale(1.25)">
           <g className="santa-sack">
            <rect x="-14" y="-58" width="14" height="14" rx="2" fill="#2a9d8f" transform="rotate(-14)" />
            <rect x="2" y="-60" width="13" height="16" rx="2" fill="#f4c95d" transform="rotate(10)" />
            <path d="M-26 8 Q-34 -40 0 -48 Q34 -40 26 8 Z" fill="#7b1e2b" />
            <path d="M-20 -6 Q0 2 20 -6" fill="none" stroke="#5c1420" strokeWidth="3" />
            <path d="M-12 -44 q12 8 24 0" fill="none" stroke="#f4c95d" strokeWidth="5" strokeLinecap="round" />
            <circle cx="-8" cy="-20" r="4" fill="#f4c95d" />
            <circle cx="9" cy="-10" r="3" fill="#fff" />
            <circle cx="2" cy="-30" r="2.5" fill="#fff" />
           </g>
          </g>
        </FellaArt>
        {say && (
          <g key={say.id} transform="translate(0 -205) scale(1.67)">
            <ThanksBubble text={say.text} />
          </g>
        )}
      </g>
      {st.flying && (
        <g ref={giftRef} transform="translate(-100 -100)">
          <Gift />
        </g>
      )}
      {st.pop >= 0 && <GiftPop key={st.pop} at={handOf(buyers[st.pop])} />}
    </g>
  );
}

// доли остановки: до fly — достаёт из мешка, fly…land — подарок летит, после land — радость
const GIVE = { fly: 0.14, land: 0.45 };
/** Куда слонику-покупателю (рисунок 0.56) прилетает подарок — в протянутую руку. */
const handOf = (b) => [b.x + 10, 646];

/** Подарок Деда Мороза: красный в белый горошек, с большим золотым бантом — не спутать с подарками из игры. */
function Gift() {
  return (
    <g>
      <rect x="-11" y="-18" width="22" height="18" rx="3" fill="#e63946" stroke="#9b1426" strokeWidth="1.2" />
      <g fill="#fff" opacity=".9">
        <circle cx="-6" cy="-12" r="1.6" /><circle cx="6" cy="-5" r="1.6" /><circle cx="-6" cy="-4" r="1.3" /><circle cx="6" cy="-14" r="1.3" />
      </g>
      <rect x="-2.2" y="-18" width="4.4" height="18" fill="#ffd23f" />
      <rect x="-13" y="-21" width="26" height="5" rx="2" fill="#ff5a6a" stroke="#9b1426" strokeWidth="1.2" />
      <path d="M0 -21c-4 -9 -14 -10 -12 -3c1 3 7 3 12 3c5 0 11 0 12 -3c2 -7 -8 -6 -12 3z" fill="#ffd23f" stroke="#c98d00" strokeWidth="1" />
      <circle cy="-21" r="2.4" fill="#ffb800" />
    </g>
  );
}

/** Подарок в руках: подскакивает, раскрывается вспышкой искорок и сердечек и тает. */
function GiftPop({ at }) {
  return (
    <g transform={`translate(${at[0]} ${at[1]})`} aria-hidden>
      <g className="gift-pop-box">
        <Gift />
      </g>
      <circle className="gift-pop-flash" cy="-8" r="11" fill="#fff6c8" />
      {[0, 60, 120, 180, 240, 300].map((a, k) => (
        <g key={a} transform={`translate(0 -10) rotate(${a})`}>
          <text className="gift-pop-spark" x="0" y="0" textAnchor="middle" dominantBaseline="middle" fontSize="15" fill={k % 2 ? '#ffd23f' : '#ff8fab'} stroke="#7a2a12" strokeWidth="1" paintOrder="stroke" style={{ animationDelay: `${0.32 + (k % 3) * 0.03}s` }}>
            ✦
          </text>
        </g>
      ))}
      {/* сердечки — над головой слоника */}
      {[-22, -4, 14].map((x, k) => (
        <text key={x} className="gift-pop-heart" x={x} y={-72 - (k % 2) * 8} textAnchor="middle" fontSize="17" fill="#ff5d73" stroke="#fff" strokeWidth="1.5" paintOrder="stroke" style={{ animationDelay: `${0.25 + k * 0.1}s` }}>
          ♥
        </text>
      ))}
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
function CountdownImpl() {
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

// перерисовываются, только когда меняются их данные (а не при каждом рендере ярмарки)
export const Rink = memo(RinkImpl);
export const SantaWalk = memo(SantaWalkImpl);
export const Countdown = memo(CountdownImpl);
