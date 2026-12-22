import { ElephantArt, POSE_VIEW } from './Elephant.jsx';

// Пасхалка ярмарки: по небу плывёт странная мигающая звёздочка. Нажмёшь — прилетает НЛО,
// утаскивает одного из стоящих слоников лучом, сбрасывает подарок и улетает. Потом слоник
// возвращается пешком — пошатываясь и уже другого (не красного) цвета.
// Всё — HTML-блоки поверх сцены, которые двигает видеокарта (CSS transform/opacity, см. .ufo-* в styles.css):
// SVG сцены при этом не перерисовывается, поэтому анимация плавная даже на слабом компьютере.

/** Оттенки, в которые перекрашивается вернувшийся слоник (без красных). */
export const UFO_TONES = ['sky', 'mint', 'violet', 'gold', 'gray'];

/** Расписание похищения, мс от нажатия на звёздочку. */
export const UFO_TIMES = { beam: 1600, out: 4000, gone: 6000, back: 16000, dizzy: 3200 };

/** Особый подарок от НЛО — так он лежит в корзинке. */
export const UFO_ITEM = '🛸';

/** Положение в сцене 1200×700 — в процентах сцены. */
const place = (x, y, w, h) => ({ left: `${x / 12}%`, top: `${y / 7}%`, width: `${w / 12}%`, height: `${h / 7}%` });

/** Сколько идёт слоник от левого края сцены до своего места. */
export const walkMs = (x) => Math.round(((x + 140) / 110) * 1000);

const keyAct = (fn) => ({
  'data-act': '',
  role: 'button',
  tabIndex: 0,
  onClick: (e) => {
    e.stopPropagation();
    fn(e.currentTarget);
  },
  onKeyDown: (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      fn(e.currentTarget);
    }
  },
});

/** Странная звёздочка: медленно плывёт по небу, мигает и меняет цвет.
 *  Летает только в свободном небе: правее колеса, левее луны, ниже шапки с заголовком и выше табло. */
export function UfoStar({ onClick, activated }) {
  return (
    <div className={`ufo-star${activated ? ' activated' : ''}`} style={place(520, 140, 44, 44)}>
      {activated ? (
        <div className="ufo-star-signal" aria-hidden="true">
          <i className="ufo-signal-core" />
          <i className="ufo-signal-ring" />
          <i className="ufo-signal-ring delayed" />
        </div>
      ) : (
        <div className="ufo-star-hit" aria-label="Странная звёздочка" {...keyAct(onClick)}>
          <i className="ufo-star-halo" />
          <i className="ufo-star-dot c0" />
          <i className="ufo-star-dot c1" />
          <i className="ufo-star-dot c2" />
        </div>
      )}
    </div>
  );
}

/** Тарелка над слоником: прилёт, луч, отлёт. phase: 'in' | 'beam' | 'out'. */
export function Ufo({ x, phase, greeted, onGreet }) {
  const canGreet = phase === 'beam';
  return (
    <>
      <div className={`ufo-beam${phase === 'beam' ? ' on' : ''}`} style={place(x - 70, 424, 140, 256)} aria-hidden />
      <div className={`ufo-fly ${phase}`} style={place(x - 70, 372, 140, 60)}>
        <svg
          className={`ufo-bob${canGreet ? ' ufo-greet-hit' : ''}`}
          viewBox="-70 -38 140 60"
          aria-hidden={canGreet ? undefined : true}
          aria-label={canGreet ? 'Помахать НЛО' : undefined}
          aria-disabled={canGreet && greeted ? true : undefined}
          {...(canGreet ? keyAct(onGreet) : {})}
        >
          <ellipse cx="0" cy="-12" rx="26" ry="22" fill="#bfefff" opacity=".85" />
          <ellipse cx="-8" cy="-20" rx="7" ry="9" fill="#fff" opacity=".7" />
          {greeted && (
            <g className="ufo-alien">
              <ellipse cx="-3" cy="-9" rx="8" ry="7" fill="#67c75e" />
              <path className="ufo-alien-arm" d="M4 -9Q11 -9 14 -16l2 -4" fill="none" stroke="#67c75e" strokeWidth="3.5" strokeLinecap="round" />
              <ellipse cx="-3" cy="-18" rx="10" ry="8" fill="#a7ea75" stroke="#448756" strokeWidth="1" />
              <ellipse cx="-7" cy="-19" rx="1.6" ry="2.3" fill="#263c47" />
              <ellipse cx="1" cy="-19" rx="1.6" ry="2.3" fill="#263c47" />
              <path d="M-6 -15q3 2 6 0" fill="none" stroke="#263c47" strokeWidth="1" strokeLinecap="round" />
            </g>
          )}
          <ellipse cx="0" cy="2" rx="66" ry="17" fill="#8a94a6" />
          <ellipse cx="0" cy="-2" rx="62" ry="12" fill="#c4ccd9" />
          <ellipse cx="0" cy="11" rx="30" ry="7" fill="#5b6475" />
          {[-46, -23, 0, 23, 46].map((lx, k) => (
            <circle key={lx} cx={lx} cy="4" r="4.2" fill={['#ffd23f', '#7dff6a', '#ff8fab', '#7de2ff', '#ffd23f'][k]} />
          ))}
        </svg>
        <i className="ufo-lights" />
      </div>
    </>
  );
}

/** Подарок, который НЛО сбросило на снег: нажмёшь — попадёт в корзинку. */
export function UfoGift({ x, onTake }) {
  return (
    <div className="ufo-gift" style={place(x - 24, 616, 48, 52)}>
      <svg viewBox="-24 -48 48 52" aria-label="Подарок от НЛО" {...keyAct(onTake)}>
        <ellipse cx="0" cy="2" rx="22" ry="5" fill="rgba(0, 0, 0, .18)" />
        <rect x="-17" y="-30" width="34" height="30" rx="3" fill="#7de2ff" stroke="#2b3550" strokeWidth="2" />
        <rect x="-20" y="-38" width="40" height="10" rx="3" fill="#a9f0ff" stroke="#2b3550" strokeWidth="2" />
        <rect x="-4" y="-38" width="8" height="38" fill="#b388ff" />
        <path d="M0 -38c-6 -12 -18 -10 -14 -2c3 4 9 3 14 2c5 1 11 2 14 -2c4 -8 -8 -10 -14 2z" fill="#b388ff" stroke="#2b3550" strokeWidth="1.6" />
        <text y="-14" textAnchor="middle" fontSize="11">👽</text>
      </svg>
    </div>
  );
}

const S = 0.56; // масштаб стоящих слоников на ярмарке
const W = 190;
const H = 182;

/**
 * Похищенный слоник — копия стоящего в своём HTML-блоке (пока он в пути, настоящий спрятан).
 * phase: 'beam' — поднимается лучом; 'out' | 'gone' — его нет; 'back' — идёт с левого края; 'dizzy' — пошатывается на месте.
 */
export function UfoFella({ x, phase, greeted, look, scarf, hold }) {
  if (phase === 'out' || phase === 'gone') return null;
  const w = W * S;
  const style = { ...place(x - 95 * S, 676 - 176 * S, w, H * S) };
  if (phase === 'back') {
    style['--from'] = `${(-(x + 140) / w) * 100}%`;
    style.animationDuration = `${walkMs(x)}ms`;
  }
  const wobble = phase === 'back' || phase === 'dizzy';
  return (
    <div className={`ufo-fella ${phase}${phase === 'back' ? ' ep-walk' : ''}`} style={style} aria-hidden>
      <div className={wobble ? 'ufo-wobble' : undefined}>
        <svg viewBox={POSE_VIEW.wave} overflow="visible">
          <ElephantArt pose="wave" look={look} scarf={scarf} hold={hold} waving={phase === 'beam' && greeted === true} />
        </svg>
        {/* звёздочки кружат по ровной орбите над головой и качаются вместе со слоником */}
        {wobble && (
          <div className="ufo-dizzy">
            <div className="ufo-dizzy-spin">
              {[0, 120, 240].map((a) => (
                <i key={a} style={{ '--a': `${a}deg` }}>
                  <b>✦</b>
                </i>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
