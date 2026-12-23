import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { memoData } from '../lib/memo.js';
import { watchSpeed } from '../lib/prefs.js';
import { unlock } from '../lib/secrets.js';
import { boom, coin, pop, ufoSound } from '../lib/sfx.js';
import QuickBar from './QuickBar.jsx';
import MandarinGame from './FairMandarin.jsx';
import { toast } from './Toasts.jsx';
import { createPortal } from 'react-dom';
import { ElephantArt, ElephantHead, LOOKS, toneStyle } from './Elephant.jsx';
import { WebTechTree } from './WebTechTree.jsx';
import MagicCursor from './MagicCursor.jsx';
import Fireworks, { FIRE_AT } from './Fireworks.jsx';
import Basket, { DRINKS, FOOD } from './FairBasket.jsx';
import { Confetti, Countdown, Rink, SantaWalk, ThanksBubble } from './FairLife.jsx';
import { DanceFella } from './FairDance.jsx';
import { Ufo, UfoFella, UfoGift, UfoStar, UFO_ITEM, UFO_TIMES, UFO_TONES, walkMs } from './FairUfo.jsx';
import { FairBulbs, FairGlows, FairPeople, FairSky, FairSnow, FairWires, SnowballFight, FairWatchers, FairFamily } from './FairAmbient.jsx';
import {
  CABIN_GIFT,
  GIFTS_TOTAL,
  GamesMenu,
  GiftHuntHud,
  HiddenGifts,
  PRIZE_KEY,
  SmallGift,
  SnowCatch,
  TirHud,
  TirScene,
  useTir,
} from './FairGames.jsx';

// Пасхалка: новогодняя ярмарка. Открывается нажатием на ёлочку в шапке или на миниатюру на фоне.
// Можно нажимать: кабинки колеса, ларьки, звезду на ёлке и небо (салют).

/** Свойства для кликабельного SVG-элемента (мышь + клавиатура). */
const act = (fn, label) => ({
  'data-act': '',
  role: 'button',
  tabIndex: 0,
  'aria-label': label,
  onClick: fn,
  onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), fn(e)),
});

const WHEEL = { cx: 300, cy: 290, r: 190 };
const CABIN_COLORS = ['#e63946', '#f4c95d', '#2a9d8f', '#457bd6', '#e85d9a', '#f4a261', '#8bc34a', '#b388ff'];
const RIDERS = ['#6c4bd1', '#2a9d8f', '#e85d9a', '#457bd6', '#f4a261', '#8bc34a', '#b5179e', '#e63946'];

const STARS = Array.from({ length: 60 }, (_, i) => [(i * 197) % 1200, (i * 83) % 330, 0.6 + ((i * 7) % 5) / 4]);

// Колесо — отдельный HTML-слой: обод с лампочками крутит видеокарта (CSS transform),
// кабинки — свои маленькие SVG, которые вращаются в обратную сторону и поэтому висят ровно.
const BOX = 420; // сторона квадрата колеса в единицах сцены
const pct = (v) => `${(v / BOX) * 100}%`;

function Cabin({ i, x, y, active, onClick, gift, onGift }) {
  const color = CABIN_COLORS[i % CABIN_COLORS.length];
  const look = LOOKS[(i + 3) % LOOKS.length];
  return (
    <div
      className={`fw-cabin${active ? ' active' : ''}`}
      style={{ left: pct(x - 30), top: pct(y - 2), width: pct(60), height: pct(60) }}
      {...act(onClick, 'Кабинка колеса обозрения')}
    >
      <svg viewBox="-30 -2 60 60" overflow="visible">
        <line x1="0" y1="0" x2="0" y2="14" stroke="#8d99ae" strokeWidth="3" />
        <path d="M-27 16 Q0 2 27 16 Z" fill={color} />
        <rect x="-24" y="15" width="48" height="40" rx="7" fill={color} />
        <rect x="-19" y="20" width="38" height="22" rx="4" fill="#bde0fe" />
        <g transform="translate(0 36) scale(.68)">
          <g className={active ? 'cabin-head' : undefined}>
            <ElephantHead scarf={RIDERS[i % RIDERS.length]} look={look} flip={i % 3 === 0} />
          </g>
        </g>
        {active && (
          <g className="cabin-wave" style={toneStyle(look.tone)}>
            <path d="M-12 42 C-16 34 -18 28 -15 21" fill="none" stroke="#2b1712" strokeWidth="7.5" strokeLinecap="round" />
            <path d="M-12 42 C-16 34 -18 28 -15 21" fill="none" style={{ stroke: 'var(--ep-body)' }} strokeWidth="5.5" strokeLinecap="round" />
          </g>
        )}
        {gift && (
          <g
            transform="translate(12 41)"
            data-act=""
            role="button"
            tabIndex={0}
            aria-label="Спрятанный подарок"
            onClick={(e) => {
              e.stopPropagation();
              onGift(e.currentTarget);
            }}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), e.stopPropagation(), onGift(e.currentTarget))}
          >
            <circle cy="-8" r="14" fill="transparent" />
            <g className="hidden-gift">
              <SmallGift color="#b388ff" size={0.8} />
            </g>
          </g>
        )}
        <rect x="-24" y="41" width="48" height="14" rx="5" fill={color} />
        <rect x="-24" y="41" width="48" height="3" fill="rgba(255,255,255,.5)" />
      </svg>
    </div>
  );
}

/** Опоры колеса — в неподвижном заднем слое. */
const WheelSupports = memo(function WheelSupports() {
  const { cx, cy } = WHEEL;
  return (
    <>
      <path d={`M${cx} ${cy}L${cx - 95} 600M${cx} ${cy}L${cx + 95} 600`} stroke="#6c7a93" strokeWidth="12" strokeLinecap="round" />
      <rect x={cx - 120} y="592" width="240" height="14" rx="5" fill="#5a667d" />
    </>
  );
});

/** Ось колеса — поверх вращающегося обода. */
const WheelHub = memo(function WheelHub() {
  const { cx, cy } = WHEEL;
  return (
    <>
      <circle cx={cx} cy={cy} r="20" fill="#f4c95d" stroke="#c48f1a" strokeWidth="4" />
      <circle cx={cx} cy={cy} r="7" className="lamp lamp1" />
    </>
  );
});

const FerrisWheel = memo(function FerrisWheel({ onCabin, giftCabin, onGift }) {
  const [active, setActive] = useState({});
  const timers = useRef({});
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
  const click = (i) => (e) => {
    setActive((a) => ({ ...a, [i]: true }));
    clearTimeout(timers.current[i]);
    timers.current[i] = setTimeout(() => setActive((a) => ({ ...a, [i]: false })), 3000);
    onCabin(e.currentTarget);
  };
  const { cx, cy, r } = WHEEL;
  const at = (a, rr = r) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  const x0 = cx - BOX / 2;
  const y0 = cy - BOX / 2;
  return (
    <div className="fw-box fair-live">
      <svg viewBox={`${x0} ${y0} ${BOX} ${BOX}`}>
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
      </svg>
      {Array.from({ length: 8 }, (_, i) => {
        const [x, y] = at((i / 8) * Math.PI * 2 + 0.2);
        return (
          <Cabin key={i} i={i} x={x - x0} y={y - y0} active={active[i]} onClick={click(i)} gift={i === giftCabin} onGift={onGift} />
        );
      })}
    </div>
  );
});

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
          <path className="steam steam2" d={`M${cx + 12} 532q4 -6 0 -12q-4 -6 0 -12`} fill="none" stroke="rgba(255,255,255,.5)" strokeWidth="2" />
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

const Stall = memoData(function Stall({ x, color, sign, goods, seller, sellerLook, chimney, sale, onBuy }) {
  const stripes = Array.from({ length: 8 }, (_, k) => k);
  return (
    <g className="stall" {...act(onBuy, `Купить в ларьке «${sign}»`)}>
      {chimney && (
        <g>
          <rect x={x + 112} y="404" width="16" height="30" fill="#6b3b22" />
          <rect x={x + 109} y="400" width="22" height="7" rx="2" fill="#f2f7ff" />
          <g className="train-smoke chimney-smoke" transform={`translate(${x + 120} 396)`}>
            <circle r="5" />
            <circle r="5" />
            <circle r="5" />
          </g>
        </g>
      )}
      {/* крыша со снегом */}
      <path d={`M${x - 8} 452L${x + 80} 414L${x + 168} 452Z`} fill="#7a4a2a" />
      <path d={`M${x - 10} 452L${x + 80} 412L${x + 170} 452Q${x + 140} 444 ${x + 120} 450Q${x + 90} 440 ${x + 60} 450Q${x + 30} 442 ${x - 10} 452Z`} fill="#f2f7ff" />
      {/* стенка и окно */}
      <rect x={x} y="452" width="160" height="148" fill="#a0663b" />
      {[470, 500, 530, 560, 590].map((y) => <line key={y} x1={x} y1={y} x2={x + 160} y2={y} stroke="#8a5531" strokeWidth="2" />)}
      <rect x={x + 12} y="486" width="136" height="72" rx="4" fill="#3b2416" />
      <rect x={x + 12} y="486" width="136" height="72" rx="4" fill="url(#stall-glow)" />
      <g transform={`translate(${x + 80} 528) scale(1.05)`}>
        <g key={sale?.id} className={sale ? 'seller-nod' : undefined}>
          <ElephantHead scarf={seller} look={sellerLook} flip />
        </g>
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
      {/* продавец протягивает товар, над ларьком — «+1» */}
      {sale && (
        <g key={sale.id}>
          <g transform={`translate(${x + 80} 540)`}>
            <text className="sold-item" textAnchor="middle" fontSize="26">{sale.item}</text>
          </g>
          <g transform={`translate(${x + 80} 380)`}>
            <text className="sold-plus" textAnchor="middle" fontSize="22" fontWeight="900" fill="#fff" fontFamily="Nunito, sans-serif">
              +1 {sale.item}
            </text>
          </g>
        </g>
      )}
    </g>
  );
});

const STALLS = [
  { x: 650, color: '#e63946', sign: 'Подарки', goods: 'gifts', seller: '#2a9d8f', sellerLook: LOOKS[7], items: ['🎁', '🍪', '🍬'] },
  { x: 830, color: '#2a9d8f', sign: 'Какао', goods: 'cocoa', seller: '#e85d9a', sellerLook: LOOKS[1], items: ['☕', '🥛'], chimney: true },
  { x: 1010, color: '#457bd6', sign: 'Игрушки', goods: 'toys', seller: '#f4a261', sellerLook: LOOKS[6], items: ['🎈', '🧸', '⭐'] },
];
// idle — чем слоник занят, пока стоит (раз в несколько секунд, см. useIdle и [data-idle] в styles.css)
const BUYERS = [
  { x: 628, scarf: '#6c4bd1', hold: 'bag', look: LOOKS[2], idle: 'bag' },
  { x: 808, scarf: '#f4a261', hold: 'cocoa', look: LOOKS[3], idle: 'cocoa' },
  { x: 990, scarf: '#e85d9a', hold: 'gift', look: LOOKS[4], idle: 'stomp' },
];
const IDLE_MS = 2600; // сколько длится занятие

/**
 * Стоящие слоники время от времени заняты своим делом: один заглядывает в пакет, другой пьёт какао,
 * третий притопывает от холода, экскурсовод ловит снежинку и чихает.
 * Класс .act ставим прямо на элемент (без React) — ярмарка из-за этого не перерисовывается;
 * пока играет музыка (танцуют) или слоника утащило НЛО — пропускаем.
 */
function useIdle(svgRef) {
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timers = [];
    const act = (el) => {
      const busy = document.querySelector('.player.is-playing') || el.closest('.ufo-away') || el.closest('.fed-jump, .ask-dance');
      if (!busy) {
        el.classList.add('act');
        timers.push(setTimeout(() => el.classList.remove('act'), IDLE_MS));
      }
      // в лёгком режиме — вдвое реже (SVG-анимация перерисовывает сцену)
      // экскурсовод чихает втрое реже остальных — иначе надоедает
      const slow = (document.body.classList.contains('lite') ? 2 : 1) * (el.dataset.idle === 'sneeze' ? 3 : 1);
      timers.push(setTimeout(() => act(el), (9000 + Math.random() * 9000) * slow));
    };
    svgRef.current?.ownerDocument.querySelectorAll('.fair [data-idle]').forEach((el, k) => {
      timers.push(setTimeout(() => act(el), 2500 + k * 2300 + Math.random() * 1500));
    });
    return () => timers.forEach(clearTimeout);
  }, [svgRef]);
}

/**
 * Время суток на ярмарке — по часам посетителя: утро 7–11, день 11–15, вечер 15–19, ночь 19–7.
 * Небо, горы и звёзды перекрашивает CSS по атрибуту data-time; проверяем раз в минуту.
 */
const daytime = (h = new Date().getHours()) => (h >= 7 && h < 11 ? 'morning' : h >= 11 && h < 15 ? 'day' : h >= 15 && h < 19 ? 'evening' : 'night');
function useDaytime() {
  const [time, setTime] = useState(daytime);
  useEffect(() => {
    const id = setInterval(() => setTime(daytime()), 60000);
    return () => clearInterval(id);
  }, []);
  return time;
}

const WISHES = [
  'Пусть всё задуманное сбудется! ✨',
  'Тёплого какао и уютных вечеров ☕',
  'Больше снега и меньше багов ❄️',
  'Пусть каждый день будет праздником!',
  'Здоровья, смеха и чудес 🎁',
  'Новых открытий в Новом году 🚀',
  'Пусть код работает с первого раза!',
  'Мандаринов и отличного настроения 🍊',
  'Ярких идей и смелых проектов 💡',
  'Тепла, уюта и верных друзей 🤝',
  'Побольше поводов для салюта 🎆',
  'Пусть мечты сбываются! 🌟',
];

/** Ноты над слоником — видны и плывут вверх, только пока играет музыка (CSS). */
const DanceNotes = memo(function DanceNotes() {
  return (
    <g className="dance-notes" aria-hidden>
      {['♪', '♫', '♪'].map((n, k) => (
        <text key={k} x={-40 + k * 40} y="-190" fontSize="34" fill={['#ffd23f', '#ff8fab', '#7de2ff'][k]} style={{ animationDelay: `${k * 0.6}s` }}>
          {n}
        </text>
      ))}
    </g>
  );
});

const DANCE_ASK = ['Включи музыку — потанцуем! 🎵', 'Эх, сейчас бы музыку… 🎶', 'Нажми ▶ внизу — и я спляшу! 💃'];
const DANCE_YES = ['Отличная музыка! 💃', 'Танцуем! 🎶', 'Ещё, ещё! 🕺'];

const BASKET_KEY = 'fair-basket';
const DECOR_KEY = 'fair-tree-decor';
const MAX_DECOR = 40;
const load = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));

// ёлка на ярмарке: translate(556 606) scale(1.1); игрушку вешаем внутрь силуэта
const TREE = { x: 556, y: 606, s: 1.1 };
// полосы между рядами флажков (координаты ёлки) — чтобы игрушки не закрывали буквы
const FREE_BANDS = [[-174, -146], [-66, -54], [-15, -12]];
function onTree(x, y) {
  const raw = (y - TREE.y) / TREE.s;
  const ly = FREE_BANDS.map(([a, b]) => Math.min(Math.max(raw, a), b)).reduce((best, v) => (Math.abs(v - raw) < Math.abs(best - raw) ? v : best));
  const half = ((ly + 200) / 200) * 74 - 6;
  const lx = Math.min(Math.max((x - TREE.x) / TREE.s, -half), half);
  return [TREE.x + lx * TREE.s, TREE.y + ly * TREE.s];
}

// кого можно угостить: где стоит и где над ним облачко
const FRIENDS = [
  ...[628, 808, 990].map((x, i) => ({ key: `el-${i}`, bx: x, by: 560 })),
  { key: 'el-g', bx: 90, by: 552 },
];
const thanks = (item) => {
  if (item === UFO_ITEM) return `${item} Ого, с другой планеты! Спасибо!`;
  if (DRINKS.includes(item)) return `${item} Тёпленькое! Спасибо!`;
  if (FOOD.includes(item)) return `${item} Ням-ням! Спасибо!`;
  return `${item} Ура, подарок! Спасибо!`;
};

export default function Fair({ onClose }) {
  const svgRef = useRef(null);
  useIdle(svgRef);
  const [effects, setEffects] = useState([]); // конфетти
  const [sales, setSales] = useState({}); // ларёк → последняя покупка
  const [basket, setBasket] = useState(() => load(BASKET_KEY, {}));
  const [selected, setSelected] = useState(null); // выбранная в корзинке покупка
  const [decor, setDecor] = useState(() => load(DECOR_KEY, [])); // игрушки на ёлке
  const [ufo, setUfo] = useState(null); // { i, phase } — пасхалка с НЛО (FairUfo.jsx)
  const [ufoGift, setUfoGift] = useState(null); // { id, x } — подарок от НЛО на снегу
  const [tones, setTones] = useState({});
  const live = useRef({});
  const cabinCb = useCallback((el) => live.current.onCabin(el), []);
  const cabinGiftCb = useCallback((el) => live.current.onFind('cabin', el), []);
  const santaX = useRef(null); // где сейчас Дед Мороз (пишет SantaWalk)
  const [santaSay, setSantaSay] = useState(null); // { id, text } — реплика Деда Мороза // слоник → новый оттенок после похищения (до перезагрузки)
  const [fed, setFed] = useState(null); // { key, id, text, ask } — кого угостили (ask — просится танцевать)
  const askN = useRef(-1);
  const [note, setNote] = useState(null); // подсказка над корзинкой
  const [menu, setMenu] = useState(null); // позиция меню игр у луны
  const [wish, setWish] = useState(null); // { id, text }
  const nextId = useRef(0);
  const timers = useRef([]);
  const clicks = useRef([]);
  const [game, setGame] = useState(null); // 'snow' | 'gifts' | 'tir'
  const [round, setRound] = useState(0);
  const [found, setFound] = useState([]); // найденные подарки
  const [prize, setPrize] = useState(() => localStorage.getItem(PRIZE_KEY) === '1');
  const tir = useTir(round, game === 'tir');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    const t = timers.current;
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      t.forEach(clearTimeout);
    };
  }, [onClose]);

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => watchSpeed(() => toast('🍃 Компьютер не успевает — включил лёгкий режим. Кнопка 🍃 вверху вернёт всю красоту')), []);

  /** Экранная точка → координаты сцены. */
  const toScene = useCallback((clientX, clientY) => {
    const m = svgRef.current.getScreenCTM().inverse();
    const p = new DOMPoint(clientX, clientY).matrixTransform(m);
    return [p.x, p.y];
  }, []);

  const getThrowOrigin = () => [toScene(window.innerWidth / 2, 0)[0], 660];

  // кабинка: подсветка и взмах — в FerrisWheel; если кабинка наверху — конфетти
  const confettiAt = (el) => {
    const b = el.getBoundingClientRect();
    const [x, y] = toScene(b.left + b.width / 2, b.top + b.height / 2);
    const id = ++nextId.current;
    setEffects((l) => [...l, { id, x, y }]);
    later(() => setEffects((l) => l.filter((f) => f.id !== id)), 1800);
    return y;
  };
  const onCabin = (el) => {
    const b = el.getBoundingClientRect();
    const [, y] = toScene(b.left + b.width / 2, b.top + b.height / 2);
    if (y <= WHEEL.cy - WHEEL.r * 0.7) confettiAt(el);
  };

  const startGame = (g) => {
    setMenu(null);
    setGame(g);
    setRound((r) => r + 1);
    setFound([]);
  };
  const exitGame = () => setGame(null);
  const onFind = (id, el) => {
    if (found.includes(id)) return;
    confettiAt(el);
    const next = [...found, id];
    setFound(next);
    if (next.length >= GIFTS_TOTAL) {
      window.dispatchEvent(new CustomEvent(FIRE_AT, { detail: { finale: true } }));
      unlock('gift-hunt');
    }
  };
  const onPrize = useCallback(() => {
    localStorage.setItem(PRIZE_KEY, '1');
    setPrize(true);
    unlock('tir');
  }, []);

  const addToBasket = (item) =>
    setBasket((b) => {
      const next = { ...b, [item]: (b[item] || 0) + 1 };
      save(BASKET_KEY, next);
      return next;
    });
  const onBuy = (stall) => {
    const item = stall.items[(Math.random() * stall.items.length) | 0];
    const id = ++nextId.current;
    setSales((s) => ({ ...s, [stall.x]: { id, item } }));
    later(() => setSales((s) => (s[stall.x]?.id === id ? { ...s, [stall.x]: null } : s)), 1600);
    addToBasket(item);
    coin();
  };

  const showNote = (text) => {
    const id = ++nextId.current;
    setNote({ id, text });
    later(() => setNote((n) => (n?.id === id ? null : n)), 2200);
  };

  // отдать покупку: target — элемент сцены с data-drop (слоник или ёлка)
  const giveItem = (item, target, clientX, clientY) => {
    const kind = target?.getAttribute('data-drop');
    if (!kind) return showNote('Отдай покупку слонику или повесь на ёлку 🎄');
    if (kind === 'tree') {
      if (DRINKS.includes(item)) return showNote(`${item} на ёлку не повесишь — угости слоника!`);
      const [x, y] = onTree(...toScene(clientX, clientY));
      setDecor((d) => {
        const next = [...d, { id: Date.now(), item, x: Math.round(x), y: Math.round(y) }].slice(-MAX_DECOR);
        save(DECOR_KEY, next);
        return next;
      });
    } else {
      const id = ++nextId.current;
      // прохожий и игроки в снежки — HTML-слои: останавливаются и прыгают, облачко — над ними
      let at;
      if (kind.startsWith('wk-') || kind.startsWith('sb-')) {
        const r = target.getBoundingClientRect();
        at = toScene(r.left + r.width / 2, r.top);
        target.classList.add('fw-fed');
        later(() => target.classList.remove('fw-fed'), 2400);
        if (kind.startsWith('wk-')) unlock('feed-walker');
      }
      pop();
      setFed({ key: kind, id, text: thanks(item), at });
      later(() => setFed((f) => (f?.id === id ? null : f)), 2400);
    }
    setBasket((b) => {
      const next = { ...b, [item]: b[item] - 1 };
      if (next[item] <= 0) {
        delete next[item];
        setSelected((s) => (s === item ? null : s));
      }
      save(BASKET_KEY, next);
      return next;
    });
  };
  const dropItem = (item, x, y) => giveItem(item, document.elementFromPoint(x, y)?.closest('[data-drop]'), x, y);

  const openMenu = (e) => {
    const m = e.currentTarget.getBoundingClientRect();
    const f = e.currentTarget.closest('.fair').getBoundingClientRect();
    setMenu((open) =>
      open ? null : { top: Math.round(m.bottom - f.top + 10), right: Math.max(10, Math.round(f.right - m.right - 20)) }
    );
  };

  const onStar = () => {
    const id = ++nextId.current;
    setWish((w) => {
      const pool = WISHES.filter((t) => t !== w?.text);
      return { id, text: pool[(Math.random() * pool.length) | 0] };
    });
    later(() => setWish((w) => (w?.id === id ? null : w)), 6500);
  };

  // клик по небу — ракета туда; 4 клика за 1,5 с — большой финал
  // нажали на стоящего слоника: без музыки — просится танцевать и подсвечивает плеер, с музыкой — радуется
  const askDance = (key) => {
    const playing = Boolean(document.querySelector('.player.is-playing'));
    const list = playing ? DANCE_YES : DANCE_ASK;
    const id = ++nextId.current;
    askN.current = (askN.current + 1) % list.length;
    setFed({ key, id, text: list[askN.current], ask: !playing });
    if (playing) unlock('dance');
    later(() => setFed((f) => (f?.id === id ? null : f)), 2400);
    if (!playing) {
      const player = document.querySelector('.player');
      player?.classList.remove('wants-music');
      void player?.offsetWidth; // перезапуск подсветки при повторном нажатии
      player?.classList.add('wants-music');
      later(() => player?.classList.remove('wants-music'), 2600);
    }
  };

  // пасхалка: НЛО утаскивает слоника, сбрасывает подарок, слоник возвращается пешком другого цвета
  const startUfo = () => {
    if (ufo) return;
    const i = (Math.random() * BUYERS.length) | 0;
    const T = UFO_TIMES;
    const walk = walkMs(BUYERS[i].x);
    setUfo({ i, phase: 'in' });
    ufoSound();
    unlock('ufo');
    later(() => setUfo({ i, phase: 'beam' }), T.beam);
    later(() => {
      setUfo((current) => ({ ...current, phase: 'out' }));
      setUfoGift({ id: ++nextId.current, x: BUYERS[i].x + 70 });
      ufoWitness(i);
    }, T.out);
    later(() => setUfo({ i, phase: 'gone' }), T.gone);
    later(() => {
      setTones((t) => {
        const pool = UFO_TONES.filter((tone) => tone !== t[i]);
        return { ...t, [i]: pool[(Math.random() * pool.length) | 0] };
      });
      setUfo({ i, phase: 'back' });
    }, T.back);
    later(() => {
      const id = ++nextId.current;
      setUfo({ i, phase: 'dizzy' });
      setFed({ key: `el-${i}`, id, text: 'Что это было? 👽', dizzy: true });
      later(() => setFed((f) => (f?.id === id ? null : f)), T.dizzy);
    }, T.back + walk);
    later(() => setUfo(null), T.back + walk + T.dizzy);
  };
  const greetUfo = () => {
    setUfo((current) => current?.phase === 'beam' && !current.greeted ? { ...current, greeted: true } : current);
  };
  // кто видел, как НЛО сбросило подарок: Дед Мороз, если он сейчас на ярмарке, иначе соседний слоник
  const ufoWitness = (i) => {
    const id = ++nextId.current;
    const x = santaX.current;
    if (x != null && x > 40 && x < 1160) {
      setSantaSay({ id, text: 'О как! 😮' });
      later(() => setSantaSay((s) => (s?.id === id ? null : s)), 2600);
      return;
    }
    const j = i === 1 ? (Math.random() < 0.5 ? 0 : 2) : 1;
    setFed({ key: `el-${j}`, id, text: 'Ты это видел?! 😲' });
    later(() => setFed((f) => (f?.id === id ? null : f)), 2600);
  };
  const takeUfoGift = (el) => {
    confettiAt(el);
    setUfoGift(null);
    addToBasket(UFO_ITEM);
    unlock('ufo-gift');
    showNote(`${UFO_ITEM} Подарок от инопланетян — в корзинке! 👽`);
  };

  const onSky = (e) => {
    if (menu && !e.target.closest('[data-moon]')) {
      setMenu(null);
      return;
    }
    if (selected && !game) {
      giveItem(selected, e.target.closest('[data-drop]'), e.clientX, e.clientY);
      return;
    }
    if (game === 'tir') {
      tir.miss(getThrowOrigin(), toScene(e.clientX, e.clientY));
      return;
    }
    const stand = !game && e.target.closest('[data-drop^="el-"]');
    if (stand) return askDance(stand.getAttribute('data-drop'));
    if (e.target.closest('[data-act]')) return;
    const [, y] = toScene(e.clientX, e.clientY);
    if (y > 460) return;
    const now = performance.now();
    clicks.current = [...clicks.current.filter((t) => now - t < 1500), now];
    if (clicks.current.length >= 4) {
      clicks.current = [];
      window.dispatchEvent(new CustomEvent(FIRE_AT, { detail: { finale: true } }));
      unlock('finale');
    } else {
      boom();
      window.dispatchEvent(new CustomEvent(FIRE_AT, { detail: { x: e.clientX, y: e.clientY } }));
    }
  };

  // постоянные обработчики для колеса (оно не перерисовывается из-за новых функций)
  live.current = { onCabin, onFind };
  const rinkFed = useMemo(() => (fed?.key.startsWith('sk-') ? { i: Number(fed.key.slice(3)), id: fed.id, text: fed.text } : null), [fed]);
  const basketItems = Object.entries(basket);
  const ufoInSky = Boolean(ufo && ['in', 'beam', 'out'].includes(ufo.phase));
  const time = useDaytime();
  const wishW = wish ? wish.text.length * 8.4 + 36 : 0;

  return createPortal(
    <div className={`fair${game ? ` game-${game}` : ''}${selected ? ' holding' : ''}`} data-time={time} role="dialog" aria-modal="true" aria-label="Новогодняя ярмарка WebTech">
      {/* пока НЛО в небе — без новых салютов и сияния */}
      <FairSky calm={ufoInSky} />
      <Fireworks loop area={0.3} className="fair-fireworks" paused={ufoInSky} />
      <MagicCursor theme="fair" />
      <div className="fair-scene" onClick={onSky}>
        <div className="fair-stage">
          {/* слои сцены: неподвижные SVG + отдельные живые слои (колесо, каток, Дед Мороз), чтобы анимация не перерисовывала всю сцену */}
          <svg ref={svgRef} className="fair-layer" viewBox="0 0 1200 700">
            <defs>
              <radialGradient id="stall-glow" cx=".5" cy=".4" r=".7">
                <stop offset="0" stopColor="#ffd88a" stopOpacity=".55" />
                <stop offset="1" stopColor="#ffd88a" stopOpacity="0" />
              </radialGradient>
            </defs>
            <g className="fair-stars">
              {STARS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" className={i % 4 ? undefined : 'twinkle'} />)}
            </g>
            {/* луна — открывает меню мини-игр */}
            <g className={`fair-moon${menu ? ' open' : ''}`} data-moon="" {...act(openMenu, 'Мини-игры')}>
              <circle className="moon-glow" cx="1080" cy="90" r="46" />
              <circle cx="1080" cy="90" r="34" fill="#fff6d5" />
              <circle className="moon-bite" cx="1094" cy="80" r="30" fill="#152c57" opacity=".9" />
            </g>
            {/* горы и лес */}
            <path className="fair-mtn" d="M-600 700V470H0L140 360L260 430L420 320L560 440L700 330L860 430L1000 340L1200 450H1800V700Z" fill="#3c5f95" />
            <path d="M140 360L172 386L150 384L126 372ZM420 320L456 350L430 346L396 340ZM700 330L736 360L708 356L676 350ZM1000 340L1034 368L1008 364L978 358Z" fill="#eaf2ff" />
            <path d="M-600 700V520H0Q300 470 600 510T1200 500H1800V700Z" fill="#dfe9f8" />
            <FairWires />
            <Countdown />
            <WheelSupports />
          </svg>
          <FairBulbs />
          <FairWatchers />
          <FairFamily />
          <SnowballFight />
          <FerrisWheel
            onCabin={cabinCb}
            giftCabin={game === 'gifts' && !found.includes('cabin') ? CABIN_GIFT : -1}
            onGift={cabinGiftCb}
          />
          <svg className="fair-layer" viewBox="0 0 1200 700">
            <WheelHub />
            <g transform="translate(556 606) scale(1.1)" data-drop="tree">
              <WebTechTree onStar={onStar} lit={wish ? wish.id : 0} />
            </g>
            {decor.map((d) => (
              <g key={d.id} transform={`translate(${d.x} ${d.y})`}>
                <text className="tree-decor" textAnchor="middle" dominantBaseline="middle" fontSize="17">
                  {d.item}
                </text>
              </g>
            ))}
            {STALLS.map((s) => <Stall key={s.x} {...s} sale={sales[s.x]} onBuy={() => onBuy(s)} />)}
            {game === 'gifts' && <HiddenGifts layer="back" found={found} onFind={onFind} />}
            <path d="M-600 700V600H0Q300 584 600 598T1200 592H1800V700Z" fill="#eef4fc" />
          </svg>
          <FairGlows stalls={STALLS} />
          <FairPeople />
          <svg className="fair-layer fair-live" viewBox="0 0 1200 700">
            <Rink fed={rinkFed} />
          </svg>
          <svg className="fair-layer fair-live" viewBox="0 0 1200 700">
            {BUYERS.map((b, i) => {
              const look = tones[i] ? { ...b.look, tone: tones[i] } : b.look;
              // пока слоника утащило НЛО (и пока он идёт назад), вместо него — HTML-копия UfoFella
              const away = ufo?.i === i && ufo.phase !== 'in';
              return (
                <g key={i} transform={`translate(${b.x} 676) scale(.56)`} data-drop={`el-${i}`} className={away ? 'ufo-away' : undefined}>
                  <DanceNotes />
                  <g className={`fair-dance d${i}`}>
                    <g key={fed?.key === `el-${i}` ? fed.id : 0} className={fed?.key === `el-${i}` && !fed.dizzy ? (fed.ask ? 'ask-dance' : 'fed-jump') : undefined}>
                      <g className="stand-art" transform="translate(-95 -176)">
                        <g data-idle={b.idle}>
                          <ElephantArt pose="wave" scarf={b.scarf} look={look} hold={b.hold} waving={false} />
                        </g>
                      </g>
                      <g className="dance-art">
                        <DanceFella look={look} scarf={b.scarf} />
                      </g>
                    </g>
                  </g>
                </g>
              );
            })}
            <g transform="translate(90 676) scale(.6)" data-drop="el-g">
              <DanceNotes />
              <g className="fair-dance d3">
                <g key={fed?.key === 'el-g' ? fed.id : 0} className={fed?.key === 'el-g' ? (fed.ask ? 'ask-dance' : 'fed-jump') : undefined}>
                  <g className="stand-art" transform="translate(-95 -176)">
                    <g data-idle="sneeze">
                      <ElephantArt pose="wave" scarf="#2a9d8f" look={prize ? { ...LOOKS[0], hat: 'beanie', hatColor: '#f4c95d' } : LOOKS[0]} hold="none" waving />
                      {/* снежинка падает на хобот, слоник чихает */}
                      <text className="idle-flake" x="150" y="70" textAnchor="middle" fontSize="16" fill="#fff">❄</text>
                      <g className="idle-puff" fill="#fff">
                        <circle cx="160" cy="76" r="6" />
                        <circle cx="168" cy="70" r="4" />
                        <circle cx="166" cy="84" r="3.5" />
                      </g>
                      <text className="idle-achoo" x="150" y="30" textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff" stroke="#2b3550" strokeWidth="3" paintOrder="stroke" fontFamily="Nunito, sans-serif">
                        Апчхи!
                      </text>
                    </g>
                  </g>
                  <g className="dance-art">
                    <DanceFella look={prize ? { ...LOOKS[0], hat: 'beanie', hatColor: '#f4c95d' } : LOOKS[0]} scarf="#2a9d8f" scale={1.65} />
                  </g>
                </g>
              </g>
            </g>
          </svg>
          {/* пасхалка с НЛО (FairUfo.jsx): похищенный слоник и подарок — под Дедом Морозом, тарелка и звёздочка — над всеми */}
          <div className="ufo-layer">
            {ufo && ufo.phase !== 'in' && (
              <UfoFella
                x={BUYERS[ufo.i].x}
                phase={ufo.phase}
                greeted={ufo.greeted}
                look={tones[ufo.i] ? { ...BUYERS[ufo.i].look, tone: tones[ufo.i] } : BUYERS[ufo.i].look}
                scarf={BUYERS[ufo.i].scarf}
                hold={BUYERS[ufo.i].hold}
              />
            )}
            {ufoGift && !game && <UfoGift key={ufoGift.id} x={ufoGift.x} onTake={takeUfoGift} />}
          </div>
          <svg className="fair-layer fair-live" viewBox="0 0 1200 700">
            <SantaWalk buyers={BUYERS} posRef={santaX} say={santaSay} />
          </svg>
          <div className="ufo-layer">
            {((!ufo && !game) || ufo?.phase === 'in') && (
              <UfoStar onClick={startUfo} activated={ufo?.phase === 'in'} />
            )}
            {ufo && ['in', 'beam', 'out'].includes(ufo.phase) && (
              <Ufo x={BUYERS[ufo.i].x} phase={ufo.phase} greeted={ufo.greeted} onGreet={greetUfo} />
            )}
          </div>
          <svg className="fair-layer" viewBox="0 0 1200 700">
            {wish && (
              <g key={wish.id} className="wish" transform="translate(556 640)">
                <rect x={-wishW / 2} y="-20" width={wishW} height="40" rx="20" fill="#fff4e0" stroke="#f4c95d" strokeWidth="3" />
                <text y="6" textAnchor="middle" fontSize="16" fontWeight="800" fill="#7a2a12" fontFamily="Nunito, sans-serif">
                  {wish.text}
                </text>
              </g>
            )}
            {fed &&
              FRIENDS.filter((f) => f.key === fed.key).map((f) => (
                <g key={fed.id} transform={`translate(${Math.max(f.bx, 110)} ${f.by})`}>
                  <g className="fed-bubble">
                    <rect x={-(fed.text.length * 4.6 + 16)} y="-38" width={fed.text.length * 9.2 + 32} height="32" rx="16" fill="#fff" stroke="#f4c95d" strokeWidth="2.5" />
                    <path d={`M${f.bx < 110 ? f.bx - 110 : 0} 0l-6 -8h12z`} fill="#fff" />
                    <text y="-17" textAnchor="middle" fontSize="15" fontWeight="800" fill="#7a2a12" fontFamily="Nunito, sans-serif">
                      {fed.text}
                    </text>
                  </g>
                </g>
              ))}
            {fed?.at && (
              <g key={fed.id} transform={`translate(${Math.min(Math.max(fed.at[0], 130), 1070)} ${fed.at[1] - 4})`}>
                <ThanksBubble text={fed.text} />
              </g>
            )}
            {game === 'gifts' && <HiddenGifts layer="front" found={found} onFind={onFind} />}
            {game === 'tir' && <TirScene tir={tir} toScene={toScene} getThrowOrigin={getThrowOrigin} />}
            {effects.map((f) => <Confetti key={f.id} x={f.x} y={f.y} />)}
          </svg>
        </div>
      </div>
      <FairSnow hidden={game === 'snow' || game === 'tir'} />
      <div className="fair-head">
        <div>
          <h2>🎡 Ярмарка WebTech</h2>
          <p className="fair-hint">Нажимай на кабинки, ларьки, звезду и небо ✨ Мини-игры — на луне 🌙</p>
        </div>
        {/* корзинка — справа от заголовка (на телефоне — под ним), чтобы не закрывать слоников и колесо */}
        {basketItems.length > 0 && !game && (
          <Basket items={basketItems} selected={selected} onSelect={setSelected} onDrop={dropItem} />
        )}
        <QuickBar top />
        <button className="icon-btn big" onClick={onClose} aria-label="Закрыть">✕</button>
      </div>
      {menu && !game && <GamesMenu pos={menu} onStart={startGame} onClose={() => setMenu(null)} />}
      {game === 'snow' && <SnowCatch round={round} onAgain={() => startGame('snow')} onExit={exitGame} />}
      {game === 'mandarin' && <MandarinGame round={round} onAgain={() => startGame('mandarin')} onExit={exitGame} />}
      {game === 'gifts' && <GiftHuntHud found={found} round={round} onAgain={() => startGame('gifts')} onExit={exitGame} />}
      {game === 'tir' && <TirHud tir={tir} onAgain={() => startGame('tir')} onExit={exitGame} onPrize={onPrize} />}
      {note && (
        <p key={note.id} className="fair-note">
          {note.text}
        </p>
      )}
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
      </svg>
      {/* колесо — отдельный слой, его крутит видеокарта; кабинки вращаются обратно и висят ровно */}
      <div className="mini-rotor">
        <svg viewBox="2 8 84 84">
          <circle cx="44" cy="50" r="36" fill="none" stroke="#d9a520" strokeWidth="3" />
          {lamps.map((a, i) => (
            <g key={i}>
              <line x1="44" y1="50" x2={44 + 36 * Math.cos(a)} y2={50 + 36 * Math.sin(a)} stroke="#c48f1a" strokeWidth="1.2" />
              <circle cx={44 + 36 * Math.cos(a)} cy={50 + 36 * Math.sin(a)} r="2.2" className={`lamp lamp${i % 3}`} />
            </g>
          ))}
        </svg>
        {cabins.map((a, i) => {
          const at = (v) => `${(v / 84) * 100}%`;
          return (
            <svg
              key={i}
              className="mini-cabin"
              viewBox="-6 0 12 12"
              style={{ left: at(36 * Math.cos(a) + 36), top: at(36 * Math.sin(a) + 42), width: at(12), height: at(12) }}
            >
              <rect x="-6" y="2" width="12" height="10" rx="2.5" fill={CABIN_COLORS[i]} />
              <circle cy="6" r="3" fill="#e8452f" />
            </svg>
          );
        })}
      </div>
      <svg className="mini-front" viewBox="0 0 160 120">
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
