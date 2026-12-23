import { useEffect, useRef, useState } from 'react';
import { ElephantArt, POSE_VIEW } from './Elephant.jsx';
import { lookOf, readMine } from './MyElephant.jsx';
import { Hud, ResultCard, best, fmt } from './FairGames.jsx';
import { scoresDb } from '../lib/db.js';
import { coin, pop } from '../lib/sfx.js';
import { MANDARIN_ACHIEVEMENT_SCORE, unlock } from '../lib/secrets.js';

// «Поймай мандарин»: слоник с корзинкой ходит внизу за мышкой (или стрелками),
// сверху падают мандарины (+1), золотые звёзды (+5) и снежки (−3). 40 секунд.
// Падение считается в requestAnimationFrame и двигает готовые элементы через transform —
// React перерисовывается только когда меняются очки и секунды.

const SECONDS = 40;
const KINDS = {
  mandarin: { glyph: '🍊', pts: 1, chance: 0.74 },
  star: { glyph: '🌟', pts: 5, chance: 0.08 },
  snow: { glyph: '⚪', pts: -3, chance: 0.18 },
};
const POOL = 18;
const SPAWN_INTERVAL_SCALE = 0.8;
const LEADERBOARD_SIZE = 50;
const NAME_KEY = 'mandarin-name';
const DEFAULT_LOOK = { tone: 'orange', hat: 'beanie', hatColor: '#2a9d8f', eyes: 'happy', stripes: false };

const pickKind = () => {
  const r = Math.random();
  return r < KINDS.star.chance ? 'star' : r < KINDS.star.chance + KINDS.snow.chance ? 'snow' : 'mandarin';
};

export default function MandarinGame({ round, onAgain, onExit }) {
  const mine = readMine();
  const layer = useRef(null);
  const player = useRef(null);
  const items = useRef([]);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(SECONDS);
  const [pops, setPops] = useState([]);
  const over = left <= 0;

  useEffect(() => {
    const root = layer.current;
    const me = player.current;
    const pool = items.current.filter(Boolean);
    let raf = 0;
    let w = root.clientWidth;
    let h = root.clientHeight;
    const size = () => Math.max(34, Math.min(56, w * 0.045));
    const pw = () => Math.max(90, Math.min(150, w * 0.11)); // ширина слоника
    let px = w / 2; // центр слоника
    let target = px;
    let keys = 0; // -1 / 0 / 1 — зажатые стрелки
    let pts = 0;
    let nextSpawn = 0;
    let lastSec = SECONDS;
    let shake = 0;
    const start = performance.now();
    let last = start;
    const live = pool.map((el) => ({ el, on: false }));

    const resize = () => {
      w = root.clientWidth;
      h = root.clientHeight;
    };
    const move = (e) => {
      const r = root.getBoundingClientRect();
      target = e.clientX - r.left;
    };
    const key = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        keys = e.type === 'keydown' ? (e.key === 'ArrowLeft' ? -1 : 1) : 0;
      }
    };
    const releaseControls = () => {
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerdown', move);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
    };

    const popAt = (x, y, text, kind) => {
      const id = Math.random();
      setPops((l) => [...l, { id, x, y, text, kind }]);
      setTimeout(() => setPops((l) => l.filter((p) => p.id !== id)), 700);
    };

    const tick = (t) => {
      const dt = Math.min(50, t - last) / 1000;
      last = t;
      const elapsed = (t - start) / 1000;
      const sec = Math.max(0, Math.ceil(SECONDS - elapsed));
      if (sec !== lastSec) {
        lastSec = sec;
        setLeft(sec);
      }
      if (sec <= 0) {
        releaseControls();
        live.forEach((it) => (it.el.style.opacity = '0'));
        return;
      }
      // слоник: к мышке плавно, стрелками — с постоянной скоростью
      if (keys) target = px + keys * w * 0.9 * dt;
      target = Math.min(Math.max(target, pw() / 2), w - pw() / 2);
      px += (target - px) * Math.min(1, dt * 14);
      const tilt = Math.max(-10, Math.min(10, (target - px) * 0.08));
      shake = Math.max(0, shake - dt);
      const jig = shake ? Math.sin(t / 25) * 6 : 0;
      me.style.transform = `translate3d(${px - pw() / 2 + jig}px, 0, 0) rotate(${tilt}deg)`;
      me.style.width = `${pw()}px`;

      // новые предметы: чем дальше, тем чаще и быстрее
      if (t > nextSpawn) {
        const free = live.find((it) => !it.on);
        if (free) {
          const kind = pickKind();
          Object.assign(free, { on: true, kind, x: size() / 2 + Math.random() * (w - size()), y: -size(), vy: h * (0.32 + Math.random() * 0.12 + elapsed * 0.006), spin: (Math.random() - 0.5) * 240, r: 0 });
          free.el.textContent = KINDS[kind].glyph;
          free.el.style.fontSize = `${size()}px`;
          free.el.style.opacity = '1';
        }
        nextSpawn = t + Math.max(280, 720 - elapsed * 11) * SPAWN_INTERVAL_SCALE * (0.7 + Math.random() * 0.6);
      }

      // корзинка — над головой слоника (верхние ~45% его высоты)
      const basketTop = h - pw() * 0.96 - h * 0.04;
      const basketBottom = basketTop + pw() * 0.45;
      live.forEach((it) => {
        if (!it.on) return;
        it.y += it.vy * dt;
        it.r += it.spin * dt;
        const inX = Math.abs(it.x - px) < pw() * 0.48;
        if (inX && it.y + size() * 0.4 > basketTop && it.y < basketBottom) {
          const k = KINDS[it.kind];
          pts = Math.max(0, pts + k.pts);
          setScore(pts);
          popAt(it.x, basketTop, k.pts > 0 ? `+${k.pts}` : `${k.pts}`, it.kind);
          if (k.pts > 0) coin();
          else {
            pop();
            shake = 0.4;
          }
          it.on = false;
          it.el.style.opacity = '0';
          return;
        }
        if (it.y > h + size()) {
          it.on = false;
          it.el.style.opacity = '0';
          return;
        }
        it.el.style.transform = `translate3d(${it.x - size() / 2}px, ${it.y}px, 0) rotate(${it.r}deg)`;
      });
      raf = requestAnimationFrame(tick);
    };

    setScore(0);
    setLeft(SECONDS);
    raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerdown', move);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      releaseControls();
    };
  }, [round]);

  return (
    <div className={`fair-game-layer mandarin-game${over ? '' : ' is-playing'}`} ref={layer}>
      {Array.from({ length: POOL }, (_, i) => (
        <span key={i} className="mg-item" ref={(el) => (items.current[i] = el)} aria-hidden />
      ))}
      <div className="mg-player" ref={player} aria-hidden>
        <span className="mg-basket">🧺</span>
        <svg viewBox={POSE_VIEW.wave} overflow="visible">
          <ElephantArt pose="wave" look={mine ? { ...lookOf(mine), hat: undefined } : DEFAULT_LOOK} scarf={mine?.scarf || '#f4c95d'} hold="none" waving={false} />
        </svg>
      </div>
      {pops.map((p) => (
        <span key={p.id} className={`game-pop mg-pop ${p.kind}`} style={{ left: p.x, top: p.y }}>
          {p.text}
        </span>
      ))}
      <Hud icon="🍊" title="Поймай мандарин" onExit={onExit}>
        <span>Очки: <b>{score}</b></span>
        <span>⏱ {fmt(left)}</span>
      </Hud>
      {left === SECONDS && score === 0 && <p className="mg-hint">Води мышкой (или ←/→) — лови 🍊 и 🌟, а ⚪ снежки — мимо!</p>}
      {over && <MandarinResult key={round} score={score} defaultName={mine?.name} onAgain={onAgain} onExit={onExit} />}
    </div>
  );
}

/** Итог: свой рекорд, имя и общая таблица рекордов с сервера. */
function MandarinResult({ score, defaultName, onAgain, onExit }) {
  const [result] = useState(() => best('fair-best-mandarin', score, (a, b) => a > b));
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) || defaultName || '');
  const [top, setTop] = useState(null);
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    scoresDb.top().then(setTop, () => setError('Таблица рекордов сейчас недоступна'));
    if (score >= MANDARIN_ACHIEVEMENT_SCORE) unlock('mandarin');
  }, [score]);

  const submit = async (e) => {
    e.preventDefault();
    if (busy || sent || score < 1) return;
    setBusy(true);
    try {
      localStorage.setItem(NAME_KEY, name.trim());
      const saved = await scoresDb.add(name.trim(), score);
      setSent(saved);
      setTop(saved.top ?? await scoresDb.top());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ResultCard
      title={result.record && score > 0 ? 'Новый рекорд! 🏆' : 'Время вышло!'}
      lines={[`Поймано очков: ${score}`, result.best != null && `Твой лучший результат: ${result.best}`]}
      onAgain={onAgain}
      onExit={onExit}
    >
      <div className="mg-board">
        <b className="mg-board-title">🍊 Топ-{LEADERBOARD_SIZE} команды</b>
        {top === null && !error && <p className="mg-muted">Загружаем…</p>}
        {top && !top.length && <p className="mg-muted">Пока пусто — будь первым!</p>}
        {top && top.length > 0 && (
          <ol tabIndex={0} aria-label="Таблица рекордов">
            {top.slice(0, LEADERBOARD_SIZE).map((s) => (
              <li key={s.id} className={s.id === sent?.id ? 'me' : undefined}>
                <span>{s.name}</span>
                <b>{s.score}</b>
              </li>
            ))}
          </ol>
        )}
        {sent && (
          <p className="mg-muted" role="status">
            Твой рекорд в таблице: <b>{sent.score}</b>
            {sent.place > 0 && ` · место ${sent.place}${sent.total ? ` из ${sent.total}` : ''}`}
          </p>
        )}
        {error && <p className="mg-muted">{error}</p>}
        {score > 0 && !sent && !error && (
          <form className="mg-send" onSubmit={submit}>
            <input value={name} maxLength={20} placeholder="Твоё имя" onChange={(e) => setName(e.target.value)} aria-label="Имя для таблицы рекордов" />
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? '…' : 'В таблицу'}
            </button>
          </form>
        )}
      </div>
    </ResultCard>
  );
}
