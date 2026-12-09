import { useEffect, useRef, useState } from 'react';
import { ElephantArt, POSE_VIEW, TONE_COLORS } from './Elephant.jsx';
import { hasCrown, useSecrets } from '../lib/secrets.js';

// «Мой слоник»: посетитель наряжает своего слоника, и тот встаёт в хоровод вокруг ёлки с табличкой-именем.
// Наряд хранится только в этом браузере (localStorage).

const STORAGE = 'my-elephant';
const NAME_MAX = 16;

const HATS = [
  ['none', '🚫', 'Без шапки'],
  ['santa', '🎅', 'Колпак Деда Мороза'],
  ['beanie', '🧶', 'Вязаная шапка'],
  ['bow', '🎀', 'Бантик'],
  ['earmuffs', '🎧', 'Наушники'],
];
// награда за все секреты из альбома
const CROWN = ['crown', '👑', 'Корона за все секреты'];
const HAT_COLORS = ['#2a9d8f', '#457bd6', '#f4c95d', '#ff6fae', '#b388ff', '#e63946', '#ffffff'];
const SCARF_COLORS = ['#6c4bd1', '#2a9d8f', '#e85d9a', '#457bd6', '#f4a261', '#8bc34a', '#e63946', '#f4c95d'];
const EYES = [
  ['open', '👀', 'Обычные глаза'],
  ['happy', '😊', 'Радостные'],
  ['wink', '😉', 'Подмигивает'],
];
const TONE_NAMES = {
  red: 'Красный', coral: 'Коралловый', orange: 'Оранжевый', berry: 'Ягодный', brick: 'Кирпичный',
  sky: 'Голубой', mint: 'Мятный', violet: 'Фиолетовый', gold: 'Золотой', gray: 'Серый',
};

const DEFAULT = { name: '', tone: 'sky', hat: 'beanie', hatColor: '#f4c95d', scarf: '#e85d9a', eyes: 'happy', glasses: false, freckles: false };
const pick = (list) => list[(Math.random() * list.length) | 0];

/** Наряд из localStorage (или null — своего слоника ещё нет). Лишние и битые поля отбрасываем. */
export function readMine() {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE));
    if (!v || typeof v !== 'object') return null;
    return {
      name: String(v.name || '').slice(0, NAME_MAX),
      tone: TONE_COLORS[v.tone] ? v.tone : DEFAULT.tone,
      hat: HATS.some(([h]) => h === v.hat) || (v.hat === 'crown' && hasCrown()) ? v.hat : 'none',
      hatColor: HAT_COLORS.includes(v.hatColor) ? v.hatColor : DEFAULT.hatColor,
      scarf: SCARF_COLORS.includes(v.scarf) ? v.scarf : DEFAULT.scarf,
      eyes: EYES.some(([e]) => e === v.eyes) ? v.eyes : 'open',
      glasses: Boolean(v.glasses),
      freckles: Boolean(v.freckles),
    };
  } catch {
    return null;
  }
}

export function saveMine(v) {
  try {
    if (v) localStorage.setItem(STORAGE, JSON.stringify(v));
    else localStorage.removeItem(STORAGE);
  } catch {
    /* без сохранения — слоник останется до закрытия страницы */
  }
}

/** Наряд → look для рисунка слоника. */
export const lookOf = (v) => ({
  tone: v.tone,
  hat: v.hat === 'none' ? undefined : v.hat,
  hatColor: v.hat === 'santa' ? undefined : v.hatColor, // колпак Деда Мороза всегда красный
  eyes: v.eyes,
  glasses: v.glasses,
  freckles: v.freckles,
  stripes: false,
});

function Swatches({ label, colors, value, onChange, names }) {
  return (
    <div className="mw-row">
      <span className="mw-label">{label}</span>
      <div className="mw-swatches" role="radiogroup" aria-label={label}>
        {colors.map((c) => {
          const [key, color] = Array.isArray(c) ? c : [c, c];
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={value === key}
              aria-label={names?.[key] || color}
              title={names?.[key]}
              className={`mw-swatch${value === key ? ' on' : ''}`}
              style={{ background: color }}
              onClick={() => onChange(key)}
            />
          );
        })}
      </div>
    </div>
  );
}

function Chips({ label, items, value, onChange }) {
  return (
    <div className="mw-row">
      <span className="mw-label">{label}</span>
      <div className="mw-chips" role="radiogroup" aria-label={label}>
        {items.map(([key, icon, title]) => (
          <button key={key} type="button" role="radio" aria-checked={value === key} title={title} aria-label={title} className={`mw-chip${value === key ? ' on' : ''}`} onClick={() => onChange(key)}>
            {icon}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Примерочная: слева слоник машет лапкой, справа — наряд. */
export function Wardrobe({ initial, onSave, onRemove, onClose }) {
  const [v, setV] = useState(() => initial || DEFAULT);
  useSecrets(); // перерисовать, когда найден новый секрет
  const crown = hasCrown();
  const set = (k) => (val) => setV((o) => ({ ...o, [k]: val }));
  const nameRef = useRef(null);
  useEffect(() => {
    if (!initial) nameRef.current?.focus();
  }, [initial]);
  const random = () =>
    setV((o) => ({
      ...o,
      tone: pick(Object.keys(TONE_COLORS)),
      hat: pick(HATS)[0],
      hatColor: pick(HAT_COLORS),
      scarf: pick(SCARF_COLORS),
      eyes: pick(EYES)[0],
      glasses: Math.random() < 0.3,
      freckles: Math.random() < 0.4,
    }));
  const save = (e) => {
    e.preventDefault();
    onSave({ ...v, name: v.name.trim().slice(0, NAME_MAX) });
  };
  const hatHasColor = v.hat === 'beanie' || v.hat === 'bow' || v.hat === 'earmuffs';

  return (
    <div className="mw-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="mw" role="dialog" aria-modal="true" aria-label="Мой слоник" onSubmit={save}>
        <div className="mw-head">
          <h3>🐘 Мой слоник</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>
        <div className="mw-body">
          <div className="mw-preview">
            <svg viewBox={POSE_VIEW.wave} aria-hidden>
              <ellipse cx="95" cy="178" rx="62" ry="5" fill="rgba(0, 0, 0, .25)" />
              <ElephantArt pose="wave" look={lookOf(v)} scarf={v.scarf} hold="none" waving />
            </svg>
            {v.name.trim() && <span className="mw-tag">★ {v.name.trim()}</span>}
            <button type="button" className="btn ghost mw-random" onClick={random}>🎲 Случайный</button>
          </div>
          <div className="mw-controls">
            <label className="mw-row">
              <span className="mw-label">Имя</span>
              <input ref={nameRef} className="mw-name" value={v.name} maxLength={NAME_MAX} placeholder="Как зовут слоника?" onChange={(e) => set('name')(e.target.value)} />
            </label>
            <Swatches label="Цвет" colors={Object.entries(TONE_COLORS)} value={v.tone} onChange={set('tone')} names={TONE_NAMES} />
            <Chips label="Шапка" items={crown ? [...HATS, CROWN] : HATS} value={v.hat} onChange={set('hat')} />
            {hatHasColor && <Swatches label="Цвет шапки" colors={HAT_COLORS} value={v.hatColor} onChange={set('hatColor')} />}
            <Swatches label="Шарф" colors={SCARF_COLORS} value={v.scarf} onChange={set('scarf')} />
            <Chips label="Глаза" items={EYES} value={v.eyes} onChange={set('eyes')} />
            <div className="mw-row">
              <span className="mw-label">Ещё</span>
              <div className="mw-chips">
                <button type="button" aria-pressed={v.glasses} className={`mw-chip wide${v.glasses ? ' on' : ''}`} onClick={() => set('glasses')(!v.glasses)}>👓 Очки</button>
                <button type="button" aria-pressed={v.freckles} className={`mw-chip wide${v.freckles ? ' on' : ''}`} onClick={() => set('freckles')(!v.freckles)}>✨ Веснушки</button>
              </div>
            </div>
          </div>
        </div>
        <div className="mw-actions">
          {initial && (
            <button type="button" className="btn ghost danger" onClick={onRemove}>Убрать из хоровода</button>
          )}
          <button type="submit" className="btn primary">{initial ? 'Сохранить наряд ✨' : 'Встать в хоровод ✨'}</button>
        </div>
      </form>
    </div>
  );
}
