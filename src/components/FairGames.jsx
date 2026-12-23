import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGallery } from '../hooks/useStore.js';
import { svgToDataUrl } from '../lib/svg.js';
import { buildSnowflakeSvg } from '../lib/snowflake.js';
import RoundDance from './WebTechTree.jsx';

// Мини-игры ярмарки: «Поймай снежинку», «Найди подарки», «Тир со снежками»; «Поймай мандарин» — в FairMandarin.jsx.

export const GAMES = [
  { id: 'snow', icon: '❄️', title: 'Поймай снежинку', about: '30 секунд, золотые — по 5 очков' },
  { id: 'gifts', icon: '🎁', title: 'Найди подарки', about: '5 подарков спрятаны на ярмарке' },
  { id: 'tir', icon: '🎯', title: 'Тир со снежками', about: 'Сбей сосульки — получи шапку' },
  { id: 'mandarin', icon: '🍊', title: 'Поймай мандарин', about: '40 секунд, рекорды всей команды' },
];

export const best = (key, value, better) => {
  const old = Number(localStorage.getItem(key)) || null;
  if (value != null && (old == null || better(value, old))) {
    localStorage.setItem(key, String(value));
    return { best: value, record: true };
  }
  return { best: old, record: false };
};

/**
 * Обратный отсчёт: сколько целых секунд осталось. Перезапускается при смене key.
 * Состояние меняется раз в секунду (а не на каждом тике), и только пока active —
 * иначе вся сцена ярмарки перерисовывалась бы 10 раз в секунду.
 */
function useTimer(sec, key, active = true) {
  const [left, setLeft] = useState(sec);
  useEffect(() => {
    if (!active) return undefined;
    const start = performance.now();
    setLeft(sec);
    const id = setInterval(() => {
      const l = Math.ceil(Math.max(0, sec - (performance.now() - start) / 1000));
      setLeft(l);
      if (l <= 0) clearInterval(id);
    }, 100);
    return () => clearInterval(id);
  }, [sec, key, active]);
  return left;
}

export const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Меню мини-игр: открывается нажатием на луну. pos — { top, right } в пикселях внутри ярмарки. */
export function GamesMenu({ pos, onStart, onClose }) {
  return (
    <div className="fair-games-menu" style={pos} role="menu" aria-label="Мини-игры">
      <div className="fair-games-menu-head">
        <b>🌙 Мини-игры</b>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть меню">
          ✕
        </button>
      </div>
      {GAMES.map((g) => (
        <button key={g.id} type="button" role="menuitem" className="fair-games-item" onClick={() => onStart(g.id)}>
          <span className="fair-games-icon" aria-hidden>
            {g.icon}
          </span>
          <span>
            <b>{g.title}</b>
            <small>{g.about}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

export function Hud({ icon, title, children, onExit }) {
  return (
    <div className="fair-game-hud">
      <span className="fair-game-hud-title">
        {icon} {title}
      </span>
      {children}
      <button type="button" className="icon-btn" onClick={onExit} aria-label="Выйти из игры">
        ✕
      </button>
    </div>
  );
}

export function ResultCard({ title, lines, children, onAgain, onExit }) {
  return (
    <div className="fair-game-result" role="dialog" aria-label={title}>
      <div className="fair-game-card">
        {children}
        <h3>{title}</h3>
        {lines.filter(Boolean).map((l) => (
          <p key={l}>{l}</p>
        ))}
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onExit}>
            Готово
          </button>
          <button type="button" className="btn primary" onClick={onAgain}>
            Ещё раз
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- 1. Поймай снежинку ---------- */
const SNOW_SECONDS = 30;

export function SnowCatch({ round, onAgain, onExit }) {
  const gallery = useGallery();
  const savedFlakes = useMemo(() => (gallery || []).filter((item) => item.kind === 'snowflake' && item.snowflake), [gallery]);
  const previews = useRef(new WeakMap());
  const left = useTimer(SNOW_SECONDS, round);
  const over = left <= 0;
  const [flakes, setFlakes] = useState([]);
  const [pops, setPops] = useState([]);
  const [score, setScore] = useState(0);
  const nextId = useRef(0);

  useEffect(() => {
    setScore(0);
    setFlakes([]);
  }, [round]);

  useEffect(() => {
    if (over) return undefined;
    const id = setInterval(() => {
      const gold = Math.random() < 0.13;
      let src = null;
      if (savedFlakes.length && Math.random() < 0.6) {
        const { snowflake } = savedFlakes[(Math.random() * savedFlakes.length) | 0];
        src = previews.current.get(snowflake);
        if (!src) {
          src = svgToDataUrl(buildSnowflakeSvg({ ...snowflake, bg: null }));
          previews.current.set(snowflake, src);
        }
      }
      setFlakes((l) => [
        ...l,
        {
          id: ++nextId.current,
          x: 4 + Math.random() * 88,
          size: gold ? 46 : 42 + Math.random() * 34,
          dur: (gold ? 4.5 : 6) + Math.random() * 3.5,
          sway: (Math.random() - 0.5) * 120,
          gold,
          src,
        },
      ]);
    }, 480);
    return () => clearInterval(id);
  }, [over, savedFlakes]);

  const caught = (f) => (e) => {
    if (over) return;
    const pts = f.gold ? 5 : 1;
    setScore((s) => s + pts);
    setFlakes((l) => l.filter((x) => x.id !== f.id));
    const pid = ++nextId.current;
    setPops((l) => [...l, { id: pid, x: e.clientX, y: e.clientY, text: `+${pts}`, gold: f.gold }]);
    setTimeout(() => setPops((l) => l.filter((p) => p.id !== pid)), 700);
  };

  const result = useMemo(() => (over ? best('fair-best-snow', score, (a, b) => a > b) : null), [over, score]);

  return (
    <div className="fair-game-layer">
      {flakes.map((f) => (
        <button
          key={f.id}
          type="button"
          className={`game-flake${f.gold ? ' gold' : ''}`}
          style={{ left: `${f.x}%`, width: f.size, height: f.size, animationDuration: `${f.dur}s`, '--sway': `${f.sway}px` }}
          onPointerDown={caught(f)}
          onAnimationEnd={() => setFlakes((l) => l.filter((x) => x.id !== f.id))}
          aria-label={f.gold ? 'Золотая снежинка' : 'Снежинка'}
        >
          {f.src ? <img src={f.src} alt="" draggable="false" /> : <span aria-hidden>❄</span>}
        </button>
      ))}
      {pops.map((p) => (
        <span key={p.id} className={`game-pop${p.gold ? ' gold' : ''}`} style={{ left: p.x, top: p.y }}>
          {p.text}
        </span>
      ))}
      <Hud icon="❄️" title="Поймай снежинку" onExit={onExit}>
        <span>Очки: <b>{score}</b></span>
        <span>⏱ {fmt(Math.ceil(left))}</span>
      </Hud>
      {over && (
        <ResultCard
          title={result.record && score > 0 ? 'Новый рекорд! 🏆' : 'Время вышло!'}
          lines={[`Поймано очков: ${score}`, result.best != null && `Лучший результат: ${result.best}`, 'Золотые снежинки — по 5 очков.']}
          onAgain={onAgain}
          onExit={onExit}
        />
      )}
    </div>
  );
}

/* ---------- 2. Найди подарки ---------- */
// Спрятаны в сцене (координаты ярмарки). layer: back — под передним сугробом, front — поверх всего.
// Ещё один подарок — в кабинке колеса (CABIN_GIFT), он рисуется самой кабинкой.
export const CABIN_GIFT = 5;
export const HIDDEN_GIFTS = [
  { id: 'roof', x: 706, y: 440, layer: 'back', color: '#e85d9a' },
  { id: 'side', x: 1176, y: 590, layer: 'back', color: '#8bc34a' },
  { id: 'drift', x: 150, y: 602, layer: 'back', color: '#457bd6' },
  { id: 'tree', x: 604, y: 612, layer: 'front', color: '#f4a261' },
];
export const GIFTS_TOTAL = HIDDEN_GIFTS.length + 1;

export function SmallGift({ color = '#e63946', size = 1 }) {
  return (
    <g transform={`scale(${size})`}>
      <rect x="-9" y="-16" width="18" height="16" rx="2" fill={color} />
      <rect x="-2" y="-16" width="4" height="16" fill="#f4c95d" />
      <path d="M0 -16q-7 -7 -8 -1q1 2 8 1q7 -7 8 -1q-1 2 -8 1" fill="#f4c95d" />
    </g>
  );
}

/** Подарки, спрятанные в сцене (внутри svg ярмарки). */
export function HiddenGifts({ layer, found, onFind }) {
  return HIDDEN_GIFTS.filter((g) => g.layer === layer && !found.includes(g.id)).map((g) => (
    <g
      key={g.id}
      transform={`translate(${g.x} ${g.y})`}
      data-act=""
      role="button"
      tabIndex={0}
      aria-label="Спрятанный подарок"
      onClick={(e) => onFind(g.id, e.currentTarget)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onFind(g.id, e.currentTarget))}
    >
      <circle cy="-8" r="20" fill="transparent" />
      <g className="hidden-gift">
        <SmallGift color={g.color} />
      </g>
    </g>
  ));
}

export function GiftHuntHud({ found, round, onAgain, onExit }) {
  const [start, setStart] = useState(() => performance.now());
  const [now, setNow] = useState(start);
  const done = found.length >= GIFTS_TOTAL;
  useEffect(() => {
    const t = performance.now();
    setStart(t);
    setNow(t);
  }, [round]);
  useEffect(() => {
    if (done) return undefined;
    const id = setInterval(() => setNow(performance.now()), 250);
    return () => clearInterval(id);
  }, [done]);
  const sec = Math.floor((now - start) / 1000);
  const result = useMemo(() => (done ? best('fair-best-gifts', sec, (a, b) => a < b) : null), [done, sec]);

  return (
    <>
      <Hud icon="🎁" title="Найди подарки" onExit={onExit}>
        <span>
          Найдено: <b>{found.length}</b> из {GIFTS_TOTAL}
        </span>
        <span>⏱ {fmt(sec)}</span>
      </Hud>
      {done && (
        <ResultCard
          title={result.record ? 'Все подарки найдены! Рекорд! 🏆' : 'Все подарки найдены! 🎉'}
          lines={[`Время: ${fmt(sec)}`, result.best != null && `Лучшее время: ${fmt(result.best)}`]}
          onAgain={onAgain}
          onExit={onExit}
        >
          <RoundDance className="result-dance" />
        </ResultCard>
      )}
    </>
  );
}

/* ---------- 3. Тир со снежками ---------- */
const TIR_SECONDS = 25;
export const TIR_PRIZE_HITS = 12;
export const PRIZE_KEY = 'fair-prize';
// сосульки свисают с навесов ларьков
const SLOTS = [650, 830, 1010].flatMap((x) => [x + 28, x + 80, x + 132]);
const TIR_FLIGHT_MS = 260;
const ICICLE_TOP = 486;
const TARGET_CENTER = 11;

export function useTir(round, active) {
  const left = useTimer(TIR_SECONDS, round, active);
  const over = active && left <= 0;
  const [icicles, setIcicles] = useState([]);
  const [balls, setBalls] = useState([]);
  const [hits, setHits] = useState(0);
  const [shots, setShots] = useState(0);
  const nextId = useRef(0);
  const timers = useRef([]);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  const pendingHits = useRef(new Set());

  useEffect(() => {
    setHits(0);
    setShots(0);
    setIcicles([]);
    setBalls([]);
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      pendingHits.current.clear();
    };
  }, [round, active]);

  useEffect(() => {
    if (!active || over) return undefined;
    const id = setInterval(() => {
      setIcicles((l) => {
        if (l.filter((i) => !i.broken).length >= 3) return l;
        const free = SLOTS.filter((x) => !l.some((i) => i.x === x));
        const x = free[(Math.random() * free.length) | 0];
        const iid = ++nextId.current;
        later(() => {
          if (!pendingHits.current.has(iid)) setIcicles((m) => m.filter((i) => i.id !== iid || i.broken));
        }, 2300);
        return [...l, { id: iid, x, len: 38 + Math.random() * 16 }];
      });
    }, 750);
    return () => clearInterval(id);
  }, [active, over]);

  const throwTo = useCallback((from, [x, y], onLand) => {
    const id = ++nextId.current;
    setShots((s) => s + 1);
    setBalls((l) => [...l, { id, from, x, y }]);
    later(() => {
      setBalls((l) => l.map((b) => (b.id === id ? { ...b, landed: true } : b)));
      onLand?.();
    }, TIR_FLIGHT_MS);
    later(() => setBalls((l) => l.filter((b) => b.id !== id)), 800);
  }, []);

  const hit = (ic, from, aim = [ic.x, ICICLE_TOP + TARGET_CENTER]) => {
    if (over || ic.broken || pendingHits.current.has(ic.id)) return;
    pendingHits.current.add(ic.id);
    throwTo(from, aim, () => {
      setHits((h) => h + 1);
      setIcicles((l) => l.map((i) => (i.id === ic.id ? { ...i, broken: true } : i)));
      later(() => {
        pendingHits.current.delete(ic.id);
        setIcicles((l) => l.filter((i) => i.id !== ic.id));
      }, 500);
    });
  };
  const miss = (from, aim) => !over && throwTo(from, aim);

  return { left, over, icicles, balls, hits, shots, hit, miss };
}

function startSvgAnimation(animation) {
  animation?.beginElement();
}

/** Сосульки и снежки — внутри svg ярмарки. */
export function TirScene({ tir, toScene, getThrowOrigin }) {
  return (
    <g>
      {tir.icicles.map((ic) => (
        <g key={ic.id} transform={`translate(${ic.x} ${ICICLE_TOP})`}>
          {ic.broken ? (
            <g className="icicle-shards">
              {[-10, -3, 4, 11].map((dx, k) => (
                <path key={k} d={`M${dx} ${k * 6}l4 9l-6 0z`} fill="#bfe2fb" style={{ '--dx': `${dx * 2}px` }} />
              ))}
            </g>
          ) : (
            <g
              className="icicle"
              data-act=""
              data-icicle=""
              role="button"
              tabIndex={0}
              aria-label="Сосулька-мишень"
              onClick={(e) => {
                e.stopPropagation();
                tir.hit(ic, getThrowOrigin(), e.detail ? toScene(e.clientX, e.clientY) : undefined);
              }}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tir.hit(ic, getThrowOrigin()))}
            >
              <rect x="-20" y="-4" width="40" height={ic.len + 14} fill="transparent" />
              <path d={`M-12 0H12L0 ${ic.len}Z`} fill="#bfe2fb" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
              <path d={`M-4 3L0 ${ic.len * 0.7}`} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
              <circle cy={TARGET_CENTER} r="7" fill="none" stroke="#e63946" strokeWidth="2.5" />
              <circle cy={TARGET_CENTER} r="2.5" fill="#e63946" />
            </g>
          )}
        </g>
      ))}
      <g pointerEvents="none">
        {tir.balls.map(({ id, from: [startX, startY], x, y, landed }) => {
          if (landed) return <circle key={id} className="snow-splat" cx={x} cy={y} r="10" fill="#fff" />;
          const midX = (startX + x) / 2;
          const midY = (startY + y) / 2 - Math.min(42, Math.hypot(x - startX, y - startY) * 0.15);
          return (
            <circle key={id} className="snowball" r="9" fill="#fff" stroke="#d6e4f5" strokeWidth="2">
              <animateMotion ref={startSvgAnimation} begin="indefinite" path={`M${startX} ${startY} Q${midX} ${midY} ${x} ${y}`} dur={`${TIR_FLIGHT_MS}ms`} fill="freeze" />
              <animate ref={startSvgAnimation} begin="indefinite" attributeName="r" from="9" to="5" dur={`${TIR_FLIGHT_MS}ms`} fill="freeze" />
            </circle>
          );
        })}
      </g>
    </g>
  );
}

export function TirHud({ tir, onAgain, onExit, onPrize }) {
  const won = tir.over && tir.hits >= TIR_PRIZE_HITS;
  const result = useMemo(() => (tir.over ? best('fair-best-tir', tir.hits, (a, b) => a > b) : null), [tir.over, tir.hits]);
  useEffect(() => {
    if (won) onPrize();
  }, [won, onPrize]);
  const acc = tir.shots ? Math.round((tir.hits / tir.shots) * 100) : 0;
  return (
    <>
      <Hud icon="🎯" title="Тир со снежками" onExit={onExit}>
        <span>
          Попаданий: <b>{tir.hits}</b>
        </span>
        <span>⏱ {fmt(Math.ceil(tir.left))}</span>
      </Hud>
      {tir.over && (
        <ResultCard
          title={won ? 'Приз твой! 🧢' : 'Время вышло!'}
          lines={[
            `Попаданий: ${tir.hits} из ${tir.shots} бросков (${acc}%)`,
            result.best != null && `Лучший результат: ${result.best}`,
            won ? 'Слоник у входа теперь носит золотую шапку чемпиона!' : `Попади ${TIR_PRIZE_HITS} раз — и слоник получит шапку.`,
          ]}
          onAgain={onAgain}
          onExit={onExit}
        />
      )}
    </>
  );
}
