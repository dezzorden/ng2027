// Слоник-талисман (как на открытках WebTech): красный, с большими розовыми ушами, шарфом и хвостиком.
// pose: 'paint' — красит картину на мольберте, 'cut' — вырезает снежинку, 'wave' — машет и держит подарок.
// Нажатие на слоника показывает подсказку; при событии «celebrate» (сохранили работу) он прыгает от радости.
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CELEBRATE } from '../lib/celebrate.js';

// Цвета тела задаются CSS-переменными — у каждого слоника свой оттенок (см. TONES).
const BODY = 'var(--ep-body)';
const BODY_DARK = 'var(--ep-dark)';
const LIGHT = 'var(--ep-light)';
const EAR = 'var(--ep-ear)';
const INK = '#2b1712';

const TONES = {
  red: ['#e8452f', '#c8361f', '#f2664c', '#f7a3a0'],
  coral: ['#f0644c', '#cf4a34', '#f8876f', '#ffc0b3'],
  orange: ['#ec5a22', '#c64512', '#f47b47', '#f9b38f'],
  berry: ['#d8394f', '#b2283d', '#e65f72', '#f6a6c1'],
  brick: ['#c9402e', '#a3301f', '#da5f4b', '#efa49a'],
  // цвета для «своего слоника» в снегопаде
  sky: ['#4f8fe0', '#3670bd', '#77abee', '#bcd7fa'],
  mint: ['#35b59a', '#23917a', '#5fcdb5', '#b4ecdf'],
  violet: ['#8e63d6', '#6f47b5', '#a985e6', '#d9c8f7'],
  gold: ['#e8a72f', '#c4861a', '#f2c05a', '#f9e0a8'],
  gray: ['#8a94a6', '#6b7486', '#a6aebd', '#d7dce5'],
};
/** Основной цвет каждого оттенка — для образцов в примерочной. */
export const TONE_COLORS = Object.fromEntries(Object.entries(TONES).map(([k, v]) => [k, v[0]]));
export const toneStyle = (tone = 'red') => {
  const [body, dark, light, ear] = TONES[tone] || TONES.red;
  return { '--ep-body': body, '--ep-dark': dark, '--ep-light': light, '--ep-ear': ear };
};

/**
 * Готовые образы. Поля look:
 *   tone — оттенок тела; hat — 'santa' | 'beanie' | 'bow' | 'earmuffs'; hatColor;
 *   eyes — 'open' | 'happy' | 'wink'; glasses, freckles, lashes; stripes — полоски на шарфе (false — однотонный)
 */
export const LOOKS = [
  { tone: 'red', hat: 'santa' },
  { tone: 'coral', hat: 'beanie', hatColor: '#2a9d8f', glasses: true },
  { tone: 'berry', hat: 'bow', hatColor: '#ff6fae', lashes: true, eyes: 'happy' },
  { tone: 'orange', hat: 'earmuffs', hatColor: '#457bd6', freckles: true },
  { tone: 'brick', hat: 'beanie', hatColor: '#f4c95d', eyes: 'wink', stripes: false },
  { tone: 'coral', freckles: true, stripes: false },
  { tone: 'red', hat: 'bow', hatColor: '#b388ff', lashes: true, glasses: true },
  { tone: 'orange', hat: 'santa', eyes: 'happy' },
];

// Лапка: тёмная обводка снизу, чтобы читалась на фоне тела.
const Arm = ({ d }) => (
  <>
    <path d={d} fill="none" style={{ stroke: BODY_DARK }} strokeWidth="16" strokeLinecap="round" />
    <path d={d} fill="none" style={{ stroke: BODY }} strokeWidth="12" strokeLinecap="round" />
  </>
);

function Hat({ kind, color }) {
  if (kind === 'santa')
    return (
      <g>
        <path d="M70 48 q18 -38 50 -26 q-10 4 -8 24 z" fill={color || '#d62839'} />
        <path d="M66 46 q28 -10 54 0 l-2 9 q-26 -9 -52 0 z" fill="#fff" />
        <circle cx="121" cy="22" r="7" fill="#fff" />
      </g>
    );
  if (kind === 'beanie')
    return (
      <g>
        <path d="M66 50 Q68 14 98 12 Q128 12 128 46 Z" fill={color} />
        <path d="M80 18 v28 M96 13 v32 M112 16 v30" stroke="rgba(0,0,0,.12)" strokeWidth="3" />
        <path d="M63 47 q33 -10 68 -3 l-1 11 q-34 -7 -66 3 z" fill="#fff" opacity=".92" />
        <path d="M63 47 q33 -10 68 -3" fill="none" stroke={color} strokeWidth="2" strokeDasharray="3 3" />
        <circle cx="98" cy="10" r="8" fill="#fff" />
      </g>
    );
  if (kind === 'bow')
    return (
      <g transform="rotate(-18 80 42)">
        <path d="M80 42 L64 32 Q60 42 64 52 Z" fill={color} />
        <path d="M80 42 L96 32 Q100 42 96 52 Z" fill={color} />
        <circle cx="80" cy="42" r="5" fill={color} stroke="rgba(0,0,0,.15)" />
        <circle cx="68" cy="38" r="1.6" fill="#fff" opacity=".7" /><circle cx="92" cy="38" r="1.6" fill="#fff" opacity=".7" />
      </g>
    );
  if (kind === 'crown')
    return (
      <g transform="rotate(-8 97 40)">
        <path d="M70 46 L72 18 L84 32 L97 12 L110 32 L122 18 L124 46 Z" fill="#ffd23f" stroke="#a86b00" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="69" y="40" width="56" height="9" rx="3" fill="#f4b400" stroke="#a86b00" strokeWidth="2.5" />
        <circle cx="97" cy="44.5" r="3.4" fill="#e63946" /><circle cx="82" cy="44.5" r="2.6" fill="#2a9d8f" /><circle cx="112" cy="44.5" r="2.6" fill="#457bd6" />
        <circle cx="72" cy="17" r="3" fill="#fff6c8" /><circle cx="97" cy="11" r="3.4" fill="#fff6c8" /><circle cx="122" cy="17" r="3" fill="#fff6c8" />
      </g>
    );
  if (kind === 'earmuffs')
    return (
      <g>
        <path d="M60 54 Q90 18 128 40" fill="none" stroke="#5b6b85" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="128" cy="44" r="8" fill={color} />
        <circle cx="58" cy="60" r="13" fill={color} />
        <circle cx="54" cy="56" r="4" fill="#fff" opacity=".45" />
      </g>
    );
  return null;
}

function Base({ scarf, hat, look = {}, children, frontArm, trunk }) {
  const hatKind = hat === true ? 'santa' : hat || look.hat;
  const eyes = look.eyes || 'open';
  return (
    <>
      {/* хвостик */}
      <path d="M44 128 C30 124 26 112 20 108" fill="none" style={{ stroke: BODY }} strokeWidth="4" strokeLinecap="round" />
      <path d="M20 108 l-7 -2 l3 6 l-5 3 l8 1 z" style={{ fill: BODY_DARK }} />
      {/* дальние нога (с сапожком) и ухо; ноги — отдельные детали: внутри .ep-walk они шагают (styles.css) */}
      <g className="ep-leg-far">
        <rect x="86" y="136" width="18" height="34" rx="9" style={{ fill: BODY_DARK }} />
        <path d="M84 160 h22 v10 a5 5 0 0 1 -5 5 h-14 a5 5 0 0 1 -5 -5 z" fill={scarf} opacity=".8" />
      </g>
      {/* голова — три детали .ep-head (дальнее ухо, сама голова, шапка) с общей точкой поворота у шеи:
          ими двигают занятия стоящих слоников на ярмарке (styles.css, [data-idle]) */}
      <g className="ep-head">
        <ellipse cx="127" cy="56" rx="17" ry="22" style={{ fill: BODY_DARK }} />
        <ellipse cx="128" cy="57" rx="11" ry="15" style={{ fill: EAR }} opacity=".85" />
      </g>
      {/* тело */}
      <ellipse cx="78" cy="122" rx="38" ry="33" style={{ fill: BODY }} />
      <ellipse cx="90" cy="128" rx="19" ry="17" style={{ fill: LIGHT }} />
      {/* ближняя нога в сапожке */}
      <g className="ep-leg-near">
        <rect x="54" y="136" width="20" height="36" rx="10" style={{ fill: BODY }} />
        <path d="M52 160 h24 v10 a5 5 0 0 1 -5 5 h-16 a5 5 0 0 1 -5 -5 z" fill={scarf} />
      </g>
      {look.coat && <SantaCoat />}
      <g className="ep-head">
      {/* ближнее ухо */}
      <ellipse cx="62" cy="68" rx="27" ry="31" style={{ fill: BODY }} transform="rotate(-12 62 68)" />
      <ellipse cx="63" cy="70" rx="19" ry="23" style={{ fill: EAR }} transform="rotate(-12 63 70)" />
      {/* голова */}
      <circle cx="96" cy="72" r="33" style={{ fill: BODY }} />
      {look.coat && <SantaBeard />}
      {trunk}
      {/* лицо */}
      {eyes === 'happy' ? (
        <path d="M97 67 q5 -7 10 0" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      ) : (
        <>
          <ellipse cx="102" cy="66" rx="4.6" ry="6.2" fill={INK} />
          <circle cx="103.6" cy="63.6" r="1.7" fill="#fff" />
        </>
      )}
      {eyes === 'open' ? (
        <>
          <ellipse cx="119" cy="64" rx="3.6" ry="5.6" fill={INK} />
          <circle cx="120.2" cy="61.8" r="1.4" fill="#fff" />
        </>
      ) : (
        <path d="M115 65 q4 -6 8 0" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      )}
      {look.lashes && <path d="M97 61 l-3 -3 M99 59 l-2 -4 M115 59 l-2 -3" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />}
      <path d="M97 56 q5 -4 10 -1" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cx="98" cy="82" rx="7" ry="4.2" fill="#ff8d8d" opacity=".7" />
      {look.freckles && (
        <g fill="#9e2a17" opacity=".55">
          <circle cx="93" cy="78" r="1" /><circle cx="97" cy="76" r="1" /><circle cx="101" cy="78" r="1" /><circle cx="96" cy="80.5" r=".9" />
        </g>
      )}
      {look.glasses && (
        <g fill="rgba(255,255,255,.18)" stroke="#2f2f3a" strokeWidth="1.8">
          <circle cx="102" cy="66" r="8.5" />
          <ellipse cx="119.5" cy="64" rx="6.5" ry="7.5" />
          <path d="M110.5 65 q2 -2 3.5 -1 M93.5 64 l-8 -4" fill="none" />
        </g>
      )}
      <path d="M103 88 q7 7 14 -1" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      {look.coat ? (
        <>
          {/* усы под хоботом */}
          <path d="M104 92 q7 -9 15 -3 q8 -6 15 3 q-8 6 -15 0 q-7 6 -15 0z" fill="#fff" stroke="#dde6f2" strokeWidth="1" />
        </>
      ) : null}
      </g>
      {look.coat ? null : (
        <>
          {/* шарф */}
          <path d="M66 98 q30 14 58 -2 l2 10 q-32 16 -62 2 z" fill={scarf} />
          <path d="M72 104 l-8 28 l10 2 l8 -26 z" fill={scarf} />
          {look.stripes !== false && (
            <path d="M66 129 l10 2 M68 124 l9 2 M84 104 l-2 10 M100 106 l-1 10" stroke="rgba(255,255,255,.55)" strokeWidth="1.6" />
          )}
        </>
      )}
      <g className="ep-head">
        <Hat kind={hatKind} color={look.hatColor} />
      </g>
      {children}
      {/* у Деда Мороза лапки — в рукавах шубы */}
      {look.coat ? <g style={{ '--ep-body': COAT, '--ep-dark': COAT_DARK }}>{frontArm}</g> : frontArm}
    </>
  );
}

const COAT = '#b3122b';
const COAT_DARK = '#7d0c1f';
const FUR = '#fff';

/** Шуба Деда Мороза поверх тела: красная, с меховой опушкой по низу и спереди, пояс с пряжкой. */
function SantaCoat() {
  return (
    <g>
      <path d="M42 104 Q36 136 34 154 Q78 166 122 154 Q118 128 112 102 Q78 90 42 104Z" fill={COAT} />
      <path d="M46 112 Q42 136 40 150 Q52 154 60 155 Q56 132 58 108Z" fill={COAT_DARK} opacity=".35" />
      {/* опушка по низу */}
      <path d="M32 151 Q78 165 124 151 Q127 158 124 163 Q78 176 31 162 Q29 156 32 151Z" fill={FUR} />
      {/* опушка спереди */}
      <path d="M100 100 Q106 128 106 156 L96 158 Q96 128 91 101Z" fill={FUR} />
      {/* пояс с золотой пряжкой */}
      <path d="M38 128 Q78 138 118 126 L119 135 Q78 147 37 137Z" fill="#2b1712" />
      <rect x="93" y="127" width="15" height="12" rx="2" fill="none" stroke="#f4c95d" strokeWidth="3" />
      {/* меховой воротник */}
      <path d="M64 96 q32 16 62 -2 q4 6 2 12 q-34 18 -66 2 q-2 -6 2 -12z" fill={FUR} />
      {/* пушистые края опушки */}
      <g fill={FUR}>
        <circle cx="40" cy="158" r="4" /><circle cx="60" cy="164" r="4" /><circle cx="84" cy="167" r="4" /><circle cx="106" cy="164" r="4" /><circle cx="121" cy="157" r="4" />
      </g>
    </g>
  );
}

/** Борода — под хоботом и ртом, пушистая. */
function SantaBeard() {
  return (
    <g>
      <path d="M80 84 Q76 112 94 124 Q110 134 126 118 Q136 102 130 84 Q120 98 106 96 Q92 98 80 84Z" fill={FUR} stroke="#dde6f2" strokeWidth="1.2" />
      <g fill={FUR}>
        <circle cx="84" cy="106" r="7" /><circle cx="92" cy="118" r="7" /><circle cx="106" cy="125" r="7" /><circle cx="120" cy="118" r="7" /><circle cx="128" cy="104" r="6" />
      </g>
      <path d="M96 108 q4 6 2 12 M110 110 q3 6 1 12 M120 104 q3 5 1 10" fill="none" stroke="#dde6f2" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
}

function Paint({ scarf, hat, look }) {
  return (
    <>
      {/* мольберт с картиной */}
      <g>
        <path d="M196 62 L178 180 M222 62 L240 180 M209 70 L209 180" stroke="#9b6a3c" strokeWidth="5" strokeLinecap="round" />
        <rect x="170" y="40" width="76" height="84" rx="4" fill="#fff" stroke="#b47b44" strokeWidth="5" />
        <circle cx="208" cy="86" r="24" fill="none" stroke="#333" strokeWidth="2" />
        <path d="M200 60 h16 v6 h-16 z" fill="none" stroke="#333" strokeWidth="2" />
        <path d="M185 82 h46 M185 92 h46" stroke="#333" strokeWidth="2" />
        <path d="M188 82 a24 24 0 0 1 40 0 z" fill="#f4c95d" className="ep-fill1" />
        <path d="M186 92 h44 a24 24 0 0 1 -44 0 z" fill="#2a9d8f" className="ep-fill2" />
      </g>
      <Base
        scarf={scarf}
        hat={hat}
        look={look}
        trunk={
          <g className="ep-brush">
            <path d="M120 84 C136 96 150 88 160 74" fill="none" style={{ stroke: BODY }} strokeWidth="15" strokeLinecap="round" />
            <circle cx="160" cy="74" r="7.5" style={{ fill: LIGHT }} />
            <path d="M160 74 L184 66" stroke="#8b5a2b" strokeWidth="4" strokeLinecap="round" />
            <path d="M183 63 q8 1 9 3 q-1 3 -9 4 z" fill="#e63946" />
          </g>
        }
        frontArm={
          <g>
            <ellipse cx="116" cy="140" rx="17" ry="11" fill="#d9a066" transform="rotate(-15 116 140)" />
            <circle cx="108" cy="137" r="3.2" fill="#e63946" />
            <circle cx="116" cy="133" r="3.2" fill="#f4c95d" />
            <circle cx="124" cy="136" r="3.2" fill="#2a9d8f" />
            <circle cx="120" cy="144" r="3.2" fill="#457bd6" />
            <Arm d="M96 110 C104 122 106 132 104 140" />
          </g>
        }
      />
    </>
  );
}

function Cut({ scarf, hat, look }) {
  return (
    <>
      <Base
        scarf={scarf}
        hat={hat}
        look={look}
        trunk={
          <g>
            <path d="M120 84 C134 96 146 92 152 80" fill="none" style={{ stroke: BODY }} strokeWidth="15" strokeLinecap="round" />
            <circle cx="152" cy="80" r="7.5" style={{ fill: LIGHT }} />
            {/* ножницы */}
            <g transform="translate(160 78) rotate(22)">
              <g className="ep-blade-a">
                <path d="M0 0 L30 -10 L4 4 z" fill="#c9d3e0" stroke="#7d8aa0" strokeWidth="1" />
                <circle cx="-6" cy="3" r="5" fill="none" stroke="#457bd6" strokeWidth="3.4" />
              </g>
              <g className="ep-blade-b">
                <path d="M0 0 L30 8 L4 -4 z" fill="#c9d3e0" stroke="#7d8aa0" strokeWidth="1" />
                <circle cx="-5" cy="-5" r="5" fill="none" stroke="#457bd6" strokeWidth="3.4" />
              </g>
              <circle r="1.8" fill="#555" />
            </g>
          </g>
        }
        frontArm={
          <g>
            {/* сложенная бумага */}
            <path d="M146 106 L200 80 L196 122 z" fill="#fff" stroke="#cfe0f5" strokeWidth="1.5" />
            <path d="M190 88 l-8 7 l7 5 z M197 108 l-9 3 l7 6 z" fill="#0f2142" opacity=".85" />
            <Arm d="M96 110 C114 116 132 112 148 106" />
            {/* обрезки падают */}
            <path d="M184 128 l4 -3 l1 5 z" fill="#fff" className="ep-bit ep-bit1" />
            <path d="M194 124 l5 1 l-3 4 z" fill="#fff" className="ep-bit ep-bit2" />
            <circle cx="176" cy="126" r="2" fill="#fff" className="ep-bit ep-bit3" />
          </g>
        }
      />
    </>
  );
}

function Wave({ scarf, hat, look, hold = 'gift', waving = true }) {
  return (
    <>
      <Base
        scarf={scarf}
        hat={hat}
        look={look}
        trunk={
          <g>
            <path d="M120 84 C134 98 148 96 150 80" fill="none" style={{ stroke: BODY }} strokeWidth="15" strokeLinecap="round" />
            <circle cx="150" cy="80" r="7.5" style={{ fill: LIGHT }} />
          </g>
        }
        frontArm={
          <g>
            {/* что держит + рука, которая держит, — одна деталь .ep-hold (поворот в плече) */}
            <g className="ep-hold">
            {hold === 'gift' && (
              <g>
                <rect x="104" y="124" width="34" height="30" rx="3" fill="#2a9d8f" />
                <rect x="117" y="124" width="8" height="30" fill="#f4c95d" />
                <rect x="104" y="134" width="34" height="7" fill="#f4c95d" />
                <path d="M121 124 q-12 -12 -14 -2 q2 4 14 2 q12 -12 14 -2 q-2 4 -14 2" fill="#f4c95d" />
              </g>
            )}
            {hold === 'bag' && (
              <g>
                <path d="M110 128 q7 -14 14 0" fill="none" stroke="#7a4a1e" strokeWidth="2.5" />
                <path d="M104 128 h26 l-3 26 h-20 z" fill="#f4c95d" />
                <circle cx="117" cy="139" r="4" fill="#e63946" />
              </g>
            )}
            {hold === 'treat' && (
              <g>
                <path d="M112 112 l-6 20 h14 z" fill="#d9a066" />
                <circle cx="113" cy="110" r="7" fill="#fff4e0" />
                <circle cx="111" cy="106" r="2" fill="#e63946" />
              </g>
            )}
            {hold === 'cocoa' && (
              <g className="ep-cup">
                <g className="ep-steam" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0">
                  <path d="M110 112 q-4 -6 0 -11 q4 -5 0 -10" />
                  <path d="M118 112 q-4 -6 0 -11 q4 -5 0 -10" />
                </g>
                <path d="M126 121 a6 6 0 0 1 0 12" fill="none" stroke="#f4f1ea" strokeWidth="3.5" />
                <path d="M104 116 h24 l-2 22 a4 4 0 0 1 -4 4 h-12 a4 4 0 0 1 -4 -4 z" fill="#f4f1ea" stroke="#2b1712" strokeWidth="1.4" />
                <path d="M105 119 h22" stroke="#7a4a2a" strokeWidth="3" />
                <path d="M106 128 h20" stroke="#e63946" strokeWidth="3" />
              </g>
            )}
            <Arm d={hold === 'treat' || hold === 'cocoa' ? 'M92 116 C100 122 106 126 110 126' : 'M92 116 C100 126 104 132 108 136'} />
            </g>
            {/* машущая лапка */}
            <g className={waving ? 'ep-wave' : undefined}>
              <Arm d={waving ? 'M50 114 C36 110 24 100 18 84' : 'M54 114 C46 124 44 132 46 140'} />
            </g>
          </g>
        }
      />
    </>
  );
}

const POSES = { paint: Paint, cut: Cut, wave: Wave };
export const POSE_VIEW = { paint: '0 0 250 182', cut: '0 0 210 182', wave: '0 0 190 182' };

/** Слоник для вставки в другую SVG-сцену (координаты как во viewBox позы). */
function ElephantArtImpl({ pose = 'wave', look = {}, ...props }) {
  const Pose = POSES[pose];
  return (
    <g style={toneStyle(look.tone)}>
      <Pose look={look} {...props} />
    </g>
  );
}

/** Голова слоника (центр в 0,0, радиус ≈ 20) — для кабинок, паровозика и т. п. */
function ElephantHeadImpl({ hat, scarf = '#6c4bd1', flip = false, look = {} }) {
  const kind = hat === true ? 'santa' : hat || look.hat;
  const c = look.hatColor;
  const eyes = look.eyes || 'open';
  return (
    <g transform={flip ? 'scale(-1 1)' : undefined} style={toneStyle(look.tone)}>
      <ellipse cx="-16" cy="2" rx="13" ry="15" style={{ fill: BODY }} />
      <ellipse cx="-15" cy="3" rx="9" ry="11" style={{ fill: EAR }} />
      <ellipse cx="15" cy="-4" rx="9" ry="11" style={{ fill: BODY_DARK }} />
      <circle r="17" style={{ fill: BODY }} />
      <path d="M12 6 C20 12 26 8 27 0" fill="none" style={{ stroke: BODY }} strokeWidth="8" strokeLinecap="round" />
      {eyes === 'happy' ? (
        <path d="M1.5 -2.5 q2.5 -4 5 0 M10 -3.5 q2 -3.5 4 0" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
      ) : (
        <>
          <ellipse cx="4" cy="-3" rx="2.4" ry="3.2" fill={INK} />
          <circle cx="4.8" cy="-4.2" r=".9" fill="#fff" />
          {eyes === 'wink' ? (
            <path d="M10 -3.5 q2 -3.5 4 0" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
          ) : (
            <>
              <ellipse cx="12" cy="-4" rx="1.9" ry="2.9" fill={INK} />
              <circle cx="12.6" cy="-5.1" r=".75" fill="#fff" />
            </>
          )}
        </>
      )}
      {look.glasses && (
        <g fill="rgba(255,255,255,.2)" stroke="#2f2f3a" strokeWidth="1.1">
          <circle cx="4" cy="-3" r="4.6" /><circle cx="12.5" cy="-4" r="3.8" />
          <path d="M8.6 -3.6 h0.2" />
        </g>
      )}
      <ellipse cx="2" cy="6" rx="3.6" ry="2.2" fill="#ff8d8d" opacity=".7" />
      {look.freckles && (
        <g fill="#9e2a17" opacity=".55"><circle cx="-1" cy="4" r=".6" /><circle cx="2" cy="3" r=".6" /><circle cx="5" cy="4" r=".6" /></g>
      )}
      <path d="M5 10 q4 3 7 -1" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
      <path d="M-14 14 q14 8 28 0 l1 5 q-15 8 -30 0 z" fill={scarf} />
      {kind === 'santa' && (
        <g>
          <path d="M-12 -12 q8 -20 26 -14 q-6 3 -4 12 z" fill={c || '#d62839'} />
          <path d="M-14 -12 q14 -6 28 0 l-1 5 q-13 -5 -26 0 z" fill="#fff" />
          <circle cx="15" cy="-26" r="3.6" fill="#fff" />
        </g>
      )}
      {kind === 'beanie' && (
        <g>
          <path d="M-16 -8 Q-15 -27 0 -27 Q16 -27 16 -9 Z" fill={c} />
          <path d="M-17 -9 q17 -5 34 -1 l-1 5 q-16 -4 -32 1 z" fill="#fff" opacity=".92" />
          <circle cy="-28" r="4" fill="#fff" />
        </g>
      )}
      {kind === 'bow' && (
        <g transform="translate(-6 -16) rotate(-18)">
          <path d="M0 0 L-8 -5 Q-10 0 -8 5 Z M0 0 L8 -5 Q10 0 8 5 Z" fill={c} />
          <circle r="2.6" fill={c} />
        </g>
      )}
      {kind === 'crown' && (
        <g transform="rotate(-8)">
          <path d="M-14 -9 L-13 -25 L-6 -17 L0 -29 L6 -17 L13 -25 L14 -9 Z" fill="#ffd23f" stroke="#a86b00" strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="-15" y="-12" width="30" height="5" rx="2" fill="#f4b400" stroke="#a86b00" strokeWidth="1.4" />
          <circle cy="-9.5" r="1.8" fill="#e63946" />
        </g>
      )}
      {kind === 'earmuffs' && (
        <g>
          <path d="M-17 -2 Q-2 -26 16 -12" fill="none" stroke="#5b6b85" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="-17" cy="0" r="6.5" fill={c} />
          <circle cx="16" cy="-10" r="4.5" fill={c} />
        </g>
      )}
    </g>
  );
}

const TIPS = {
  paint: [
    'Нажимай на области — они зальются выбранным цветом!',
    'Ошибся? Ctrl+Z или «Отменить» вернёт как было.',
    '«Ластик» стирает цвет с одной области.',
    'Не нашёл нужный цвет? Внизу палитры есть «Свой цвет».',
    'Закрась всё до конца — я станцую! 🎉',
  ],
  cut: [
    'Режь на клине — справа сразу видно всю снежинку.',
    'Нажми 🎲 — я сам вырежу красивую снежинку!',
    'Инструмент «По точкам» — для ровных уголков.',
    '«Фигуры» — готовые звёздочки, сердечки и кружочки.',
    'Шаблон можно распечатать и вырезать по-настоящему ✂️',
  ],
  wave: [
    'С наступающим Новым годом! 🎄',
    'Раскрась картинку и сохрани её в галерею.',
    'Вырежи снежинку — и включи «Мой снегопад» ❄️',
    'Все работы видны всем, кто заходит на сайт.',
    'А ты знаешь, что на ёлочку в шапке можно нажать? 😉',
  ],
};

export default function Elephant({ pose = 'wave', scarf = '#6c4bd1', look = LOOKS[0], className = '', firstTip, tipLabel }) {
  const [tip, setTip] = useState(null);
  // подсказке не хватает места сверху (её закрыла бы шапка сайта) — показываем её под слоником
  const [below, setBelow] = useState(false);
  const tipRef = useRef(null);
  const [cheer, setCheer] = useState(false);
  const tipIndex = useRef(firstTip ? -1 : Math.floor(Math.random() * TIPS[pose].length));
  const timers = useRef({});

  useEffect(() => {
    const onCelebrate = () => {
      setCheer(false);
      requestAnimationFrame(() => setCheer(true));
      clearTimeout(timers.current.cheer);
      timers.current.cheer = setTimeout(() => setCheer(false), 2400);
    };
    window.addEventListener(CELEBRATE, onCelebrate);
    const t = timers.current;
    return () => {
      window.removeEventListener(CELEBRATE, onCelebrate);
      clearTimeout(t.cheer);
      clearTimeout(t.tip);
    };
  }, []);

  useLayoutEffect(() => {
    if (!tip || below || !tipRef.current) return;
    const headerBottom = document.querySelector('.header')?.getBoundingClientRect().bottom ?? 0;
    if (tipRef.current.getBoundingClientRect().top < headerBottom + 4) setBelow(true);
  }, [tip, below]);

  const showTip = () => {
    setBelow(false);
    const list = firstTip ? [firstTip, ...TIPS[pose]] : TIPS[pose];
    tipIndex.current = (tipIndex.current + 1) % list.length;
    setTip(list[tipIndex.current]);
    clearTimeout(timers.current.tip);
    timers.current.tip = setTimeout(() => setTip(null), 4500);
  };

  return (
    <div className={`elephant elephant-${pose} ${cheer ? 'cheer' : ''} ${tip ? 'has-tip' : ''}${tipLabel ? ' has-tip-label' : ''} ${className}`}>
      <button type="button" className="elephant-btn" onClick={showTip} aria-label="Подсказка от слоника">
        <svg viewBox={POSE_VIEW[pose]} className="elephant-svg">
          {/* мягкая тень под ногами — вместо CSS drop-shadow, который пересчитывался на каждом кадре анимации */}
          <ellipse cx={Number(POSE_VIEW[pose].split(' ')[2]) / 2} cy="178" rx="62" ry="5" fill="rgba(0, 0, 0, .22)" />
          <ElephantArt pose={pose} scarf={scarf} look={look} />
        </svg>
        {tipLabel && <span className="elephant-tip-label" aria-hidden="true">{tipLabel}</span>}
      </button>
      {tip && (
        <div ref={tipRef} className={`elephant-tip${below ? ' below' : ''}`} role="status" onClick={() => setTip(null)}>
          {tip}
        </div>
      )}
    </div>
  );
}

// перерисовываются, только когда меняются их данные (а не при каждом рендере ярмарки)
export const ElephantArt = memo(ElephantArtImpl);
export const ElephantHead = memo(ElephantHeadImpl);
