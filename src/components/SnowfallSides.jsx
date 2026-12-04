import { useEffect, useRef, useState } from 'react';
import { boop, chime, pop } from '../lib/sfx.js';
import { ElephantHead, LOOKS, toneStyle } from './Elephant.jsx';

// Края сцены «Моего снегопада» — на широком экране там было пусто:
// слева горка со слоником на санках и снеговик, которого лепят нажатиями,
// справа домик с дымком и почтовый ящик «Письмо Деду Морозу».
// На вертикальном экране края сцены обрезаны — всё это просто не видно.

/** Блок в координатах сцены 1200×700 (1cqw = 12 единиц). */
function Spot({ x, y, w, h, z, className = '', children, spotRef }) {
  return (
    <div ref={spotRef} className={`sf-spot ${className}`} style={{ left: `${x / 12}cqw`, top: `${y / 12}cqw`, width: `${w / 12}cqw`, height: `${h / 12}cqw`, zIndex: z }}>
      {children}
    </div>
  );
}

// ---------- фон: ёлочки на холмах и огоньки дальней деревни ----------

const FIRS = [
  [-110, 66], [-75, 52], [-40, 74], [-5, 58], [30, 48], [62, 70], [100, 56], [140, 44], [175, 62], [215, 50], [250, 40],
  [880, 42], [915, 58], [950, 46], [990, 64], [1025, 50], [1180, 60], [1215, 72], [1250, 54], [1290, 66], [1330, 50],
];
const VILLAGE = [[905, 536], [948, 540], [1196, 538], [1238, 534], [1272, 540]];

/** Рисуется внутри фона сцены — между тёмными холмами и снегом. Неподвижно. */
export function Forest() {
  return (
    <g aria-hidden>
      {FIRS.map(([x, h], i) => (
        <g key={i} transform={`translate(${x} 556)`}>
          <path d={`M0 ${-h}L${h * 0.32} ${-h * 0.45}H${h * 0.16}L${h * 0.42} 0H${-h * 0.42}L${-h * 0.16} ${-h * 0.45}H${-h * 0.32}Z`} fill={i % 2 ? '#1f3d6e' : '#24477c'} />
          <path d={`M0 ${-h}L${h * 0.16} ${-h * 0.72}L0 ${-h * 0.78}L${-h * 0.16} ${-h * 0.72}Z`} fill="#cfdcf0" />
        </g>
      ))}
      {VILLAGE.map(([x, y], i) => (
        <g key={i}>
          <rect x={x - 11} y={y - 12} width="22" height="16" fill="#1a3462" />
          <path d={`M${x - 14} ${y - 11}L${x} ${y - 22}L${x + 14} ${y - 11}Z`} fill="#cfdcf0" />
          <rect x={x - 5} y={y - 7} width="5" height="5" fill="#ffd56b" />
        </g>
      ))}
    </g>
  );
}

/** Горка слева — тоже часть неподвижного фона. Склон идёт прямо, по нему едут санки. */
export function Hill() {
  return (
    <g aria-hidden>
      <path d="M-260 578C-130 470 -40 422 40 422Q75 422 95 434L330 576Z" fill="#eef4fc" />
      <path d="M95 434L330 576" stroke="#cddcf1" strokeWidth="5" />
      <path d="M-30 440Q20 426 60 430" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".8" />
    </g>
  );
}

// ---------- слоник на санках: едет вниз, исчезает, снова наверху (только CSS-анимация) ----------

const SLED_LOOK = LOOKS[2];
const SLED_SAY = ['Ух-х!', 'Ура-а-а!', 'Быстрее!', 'Ещё разок!'];

export function Sledder({ refs }) {
  const n = useRef(0);
  const say = (e) => {
    boop();
    refs.current.say?.(e.clientX, e.clientY - 20, SLED_SAY[n.current++ % SLED_SAY.length]);
  };
  return (
    <Spot x={70} y={387} w={60} h={50} z={5} className="sf-sled">
      <svg viewBox="-30 -50 60 50" aria-hidden>
        <g className="sf-hit" onClick={say} style={toneStyle(SLED_LOOK.tone)}>
          <path d="M-14 -24q-12 2 -18 -6" fill="none" stroke="#e85d9a" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="-4" cy="-17" rx="14" ry="11" style={{ fill: 'var(--ep-body)' }} />
          <g transform="translate(8 -32) scale(.72)">
            <ElephantHead scarf="#e85d9a" look={SLED_LOOK} />
          </g>
          <rect x="-24" y="-9" width="46" height="6" rx="2" fill="#e63946" />
          <path d="M-26 -1H20q7 0 8 -8" fill="none" stroke="#7a3b1e" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M-16 -3v-1M10 -3v-1" stroke="#7a3b1e" strokeWidth="3" />
        </g>
      </svg>
    </Spot>
  );
}

// ---------- снеговик: каждое нажатие добавляет деталь, готовый — машет и говорит ----------

const SNOWMAN_DONE = 5;
const SNOWMAN_SAY = ['С Новым годом!', 'Я снеговик!', 'Холодно, но весело!', 'Кто слепил такого красавца?', 'Не таю от радости!'];
const SNOW = { fill: '#f6f9ff', stroke: '#c9d8ee', strokeWidth: 2 };

export function Snowman({ refs }) {
  const [stage, setStage] = useState(0);
  const [wave, setWave] = useState(0);
  const said = useRef(0);
  const ref = useRef(null);
  const click = () => {
    const r = ref.current?.getBoundingClientRect();
    if (stage < SNOWMAN_DONE) {
      setStage(stage + 1);
      if (stage + 1 === SNOWMAN_DONE) {
        chime();
        if (r) refs.current.say?.(r.left + r.width / 2, r.top, 'Ура, я готов!');
      } else pop();
      return;
    }
    boop();
    setWave((n) => n + 1);
    if (r) refs.current.say?.(r.left + r.width / 2, r.top, SNOWMAN_SAY[said.current++ % SNOWMAN_SAY.length]);
  };
  return (
    <Spot x={40} y={482} w={140} h={190} z={470} className="sf-snowman" spotRef={ref}>
      <svg viewBox="0 0 140 190">
        <g className="sf-hit" onClick={click} role="button" aria-label={stage < SNOWMAN_DONE ? 'Слепить снеговика' : 'Снеговик'}>
          <ellipse cx="70" cy="184" rx="48" ry="6" fill="rgba(40, 70, 120, .18)" />
          <circle cx="70" cy="150" r="36" {...SNOW} />
          {stage === 0 && <text x="70" y="104" textAnchor="middle" className="sf-snowman-hint">слепи меня!</text>}
          {stage >= 1 && <circle className="sf-pop" cx="70" cy="96" r="27" {...SNOW} />}
          {stage >= 2 && <circle className="sf-pop" cx="70" cy="55" r="20" {...SNOW} />}
          {stage >= 3 && (
            <g className="sf-pop">
              <circle cx="63" cy="50" r="2.6" fill="#223" />
              <circle cx="77" cy="50" r="2.6" fill="#223" />
              <path d="M70 55l22 4l-22 4z" fill="#f08a24" />
              <path d="M62 64q8 5 16 0" fill="none" stroke="#223" strokeWidth="2" strokeLinecap="round" strokeDasharray="0.1 4" />
              <circle cx="70" cy="88" r="3" fill="#223" />
              <circle cx="70" cy="101" r="3" fill="#223" />
            </g>
          )}
          {stage >= 4 && (
            <g className="sf-pop">
              <path d="M56 40L60 18H80L84 40Z" fill="#e63946" />
              <rect x="52" y="37" width="36" height="6" rx="3" fill="#b3122b" />
              <path d="M44 92L18 76M24 80l-8 -2M95 92L120 74" stroke="#6b4423" strokeWidth="3.5" strokeLinecap="round" />
            </g>
          )}
          {stage >= 5 && (
            <g className="sf-pop">
              <path d="M52 72q18 10 36 0l2 7q-20 10 -40 0z" fill="#2a9d8f" />
              <path d="M80 77l6 20l-8 1l-4 -18z" fill="#2a9d8f" />
              <g key={wave} className={wave ? 'sf-broom wave' : 'sf-broom'}>
                <path d="M120 74L128 20" stroke="#8a5a2b" strokeWidth="4" strokeLinecap="round" />
                <path d="M120 22l16 -2l-4 -18l-10 1z" fill="#d9a441" />
              </g>
            </g>
          )}
        </g>
      </svg>
    </Spot>
  );
}

// ---------- домик: дымок из трубы, по нажатию зажигается гирлянда на крыше ----------

const ROOF_LIGHTS = Array.from({ length: 13 }, (_, i) => {
  const t = i / 12;
  return t <= 0.5 ? [10 + t * 2 * 75, 70 - t * 2 * 60] : [85 + (t - 0.5) * 2 * 75, 10 + (t - 0.5) * 2 * 60];
});
const LIGHT_COLORS = ['#ff5d73', '#ffd56b', '#7dff6a', '#6bc7ff'];

export function House({ refs }) {
  const [lit, setLit] = useState(false);
  const ref = useRef(null);
  const click = () => {
    const r = ref.current?.getBoundingClientRect();
    if (lit) boop();
    else chime();
    setLit(!lit);
    if (r) refs.current.say?.(r.left + r.width / 2, r.top + r.height * 0.1, lit ? 'Спокойной ночи!' : 'Дома тепло и уютно!');
  };
  return (
    <Spot x={1000} y={400} w={170} h={165} z={5} className="sf-house" spotRef={ref}>
      {[0, 1, 2].map((i) => (
        <i key={i} className="sf-smoke" style={{ animationDelay: `${i * 1.3}s` }} />
      ))}
      <svg viewBox="0 0 170 165">
        <g className="sf-hit" onClick={click} role="button" aria-label="Домик">
          <rect x="115" y="22" width="18" height="40" fill="#7a3b2e" />
          <rect x="111" y="16" width="26" height="8" rx="2" fill="#f6f9ff" />
          <rect x="14" y="66" width="142" height="94" fill="#c9844f" />
          <path d="M14 90H156M14 114H156M14 138H156" stroke="#a9673a" strokeWidth="2" />
          <path d="M0 72L85 8L170 72Z" fill="#8d2f2f" />
          <path d="M-5 74L85 3L175 74L168 80L85 15L2 80Z" fill="#f6f9ff" />
          {[30, 108].map((x) => (
            <g key={x}>
              <rect x={x} y="88" width="32" height="30" rx="3" fill="#ffd56b" />
              <rect x={x} y="88" width="32" height="30" rx="3" fill="url(#sf-window)" />
              <path d={`M${x + 16} 88V118M${x} 103H${x + 32}`} stroke="#fff" strokeWidth="3" />
              <rect x={x - 3} y="117" width="38" height="5" rx="2" fill="#f6f9ff" />
            </g>
          ))}
          <rect x="72" y="112" width="26" height="48" rx="3" fill="#5a2e1e" />
          <circle cx="92" cy="138" r="2.4" fill="#f4c95d" />
          <ellipse cx="85" cy="161" rx="96" ry="8" fill="#f6f9ff" />
          <path d="M40 66q8 8 16 0q8 8 16 0" fill="none" stroke="#2a9d8f" strokeWidth="3" />
          <circle cx="56" cy="66" r="5" fill="#e63946" />
        </g>
        <defs>
          <radialGradient id="sf-window">
            <stop offset="0" stopColor="#fff6c8" stopOpacity=".9" />
            <stop offset="1" stopColor="#ffb84d" stopOpacity=".2" />
          </radialGradient>
        </defs>
      </svg>
      {lit &&
        [0, 1].map((g) => (
          <svg key={g} viewBox="0 0 170 165" className={`sf-roof-lights sf-roof-lights${g}`} aria-hidden>
            {ROOF_LIGHTS.map(([x, y], i) =>
              i % 2 === g ? <circle key={i} cx={x} cy={y} r="4.5" fill={LIGHT_COLORS[i % LIGHT_COLORS.length]} /> : null
            )}
          </svg>
        ))}
    </Spot>
  );
}

// ---------- почтовый ящик: письмо Деду Морозу улетает в небо звёздочкой ----------

export function Mailbox({ refs }) {
  return (
    <Spot x={1062} y={548} w={70} h={110} z={455} className="sf-mailbox" spotRef={(el) => (refs.current.mailbox = el)}>
      <svg viewBox="0 0 70 110">
        <g className="sf-hit" onClick={() => refs.current.mail?.()} role="button" aria-label="Написать письмо Деду Морозу">
          <ellipse cx="35" cy="105" rx="22" ry="4" fill="rgba(40, 70, 120, .18)" />
          <rect x="31" y="54" width="8" height="52" fill="#5b4636" />
          <path d="M6 58V32a29 20 0 0 1 58 0V58Z" fill="#e63946" stroke="#9e1b2a" strokeWidth="2" />
          <path d="M4 34a31 22 0 0 1 62 0l-4 2a27 18 0 0 0 -54 0z" fill="#f6f9ff" />
          <rect x="18" y="40" width="34" height="5" rx="2" fill="#5a0f17" />
          <path d="M26 41l9 -6h10l-9 6z" fill="#fff" />
          <text x="35" y="55" textAnchor="middle" fontSize="8" fontWeight="800" fill="#ffd56b">ПОЧТА</text>
          <g className="sf-flag">
            <rect x="64" y="14" width="3" height="30" fill="#5b4636" />
            <path d="M67 14h14v10h-14z" fill="#f4c95d" />
          </g>
        </g>
      </svg>
    </Spot>
  );
}

const LETTERS_KEY = 'snow-letters';
const LETTER_MAX = 100;
const STARS_MAX = 24;

export function readLetters() {
  try {
    const v = JSON.parse(localStorage.getItem(LETTERS_KEY));
    return Array.isArray(v)
      ? v.filter((s) => s && typeof s.t === 'string' && Number.isFinite(s.x) && Number.isFinite(s.y)).slice(-STARS_MAX)
      : [];
  } catch {
    return [];
  }
}

function saveLetters(list) {
  try {
    localStorage.setItem(LETTERS_KEY, JSON.stringify(list));
  } catch {
    /* без сохранения — звёзды останутся до закрытия страницы */
  }
}

/** Новая звезда-желание: слева от ёлки или справа от неё, но не на созвездии. */
export function addLetter(list, text) {
  const left = Math.random() < 0.55;
  const star = {
    id: Date.now(),
    t: text.slice(0, LETTER_MAX),
    x: left ? 4 + Math.random() * 26 : 64 + Math.random() * 14,
    y: 20 + Math.random() * 22,
  };
  const next = [...list, star].slice(-STARS_MAX);
  saveLetters(next);
  return [next, star];
}

/** Звёзды-желания на небе. Нажатие — облачко с текстом письма. */
export function WishStars({ letters, onPick }) {
  return (
    <div className="sf-wstars">
      {letters.map((s, i) => (
        <button
          key={s.id}
          type="button"
          className="sf-wstar"
          style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${(i * 0.7) % 3}s` }}
          aria-label={`Желание: ${s.t}`}
          title={s.t}
          onClick={(e) => onPick(s, e)}
        >
          ★
        </button>
      ))}
    </div>
  );
}

/** Окно письма Деду Морозу. */
export function LetterForm({ onSend, onClose }) {
  const [text, setText] = useState('');
  const ref = useRef(null);
  useEffect(() => ref.current?.focus(), []);
  const send = (e) => {
    e.preventDefault();
    const t = text.trim();
    if (t) onSend(t);
  };
  return (
    <div className="mw-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="mw mw-letter" role="dialog" aria-modal="true" aria-label="Письмо Деду Морозу" onSubmit={send}>
        <div className="mw-head">
          <h3>✉️ Письмо Деду Морозу</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>
        <p className="mw-note">Напиши желание — письмо улетит в небо и станет звёздочкой. Звёзды видно только в этом браузере.</p>
        <textarea
          ref={ref}
          className="mw-name mw-text"
          value={text}
          maxLength={LETTER_MAX}
          rows={3}
          placeholder="Дорогой Дедушка Мороз, я хочу…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send(e)}
        />
        <div className="mw-actions">
          <span className="mw-count">{text.length}/{LETTER_MAX}</span>
          <button type="submit" className="btn primary" disabled={!text.trim()}>Отправить ✨</button>
        </div>
      </form>
    </div>
  );
}
