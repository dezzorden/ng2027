// Короткие тихие звуки, синтезированные Web Audio — без файлов.
import { soundOn } from './prefs.js';

// AudioContext создаётся при первом нажатии (браузеры разрешают звук только после действия пользователя).

let ctx;
let noiseBuf;

function audio() {
  if (!soundOn()) return null; // звуки эффектов выключены (🔇)
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// общая громкость всех эффектов: все звуки идут через один регулятор
const VOLUME = 0.22;
let master;
function out(c) {
  if (!master) {
    master = c.createGain();
    master.gain.value = VOLUME;
    master.connect(c.destination);
  }
  return master;
}

function noise(c) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.4, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** Один выдох пара: шум через полосовой фильтр, который «опускается» вниз. */
function puff(c, t, vol) {
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(1100, t);
  f.frequency.exponentialRampToValueAtTime(380, t + 0.2);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  src.connect(f).connect(g).connect(out(c));
  src.start(t);
  src.stop(t + 0.25);
}

/** Негромкое «чух-чух, чух-чух» паровозика. */
export function chooChoo() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.02;
  [0, 0.17, 0.44, 0.61].forEach((dt, i) => puff(c, t + dt, i % 2 ? 0.07 : 0.11));
}

/** Колокольчик: мягкая синусоида с долгим затуханием. */
function bell(c, t, f, vol) {
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.value = f;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
  o.connect(g).connect(out(c));
  o.start(t);
  o.stop(t + 1.2);
}

/** Звёздный перезвон — арпеджио вверх. */
export function chime() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.02;
  [1318.5, 1568, 2093, 2637, 3136].forEach((f, i) => bell(c, t + i * 0.08, f, 0.035));
}

/** Короткий «пум» прыжка. */
export function boop() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(420, t);
  o.frequency.exponentialRampToValueAtTime(820, t + 0.12);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.06, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  o.connect(g).connect(out(c));
  o.start(t);
  o.stop(t + 0.2);
}

/** Начало «Jingle Bells» колокольчиками — сюрприз из подарка. */
export function melody() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.03;
  const E = 659.3, G = 784, C = 523.3, D = 587.3;
  const notes = [[E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4]];
  let at = 0;
  notes.forEach(([f, d]) => {
    bell(c, t + at * 0.19, f, 0.05);
    at += d;
  });
}

/** Бубенцы саней: россыпь коротких высоких звонов. */
export function jingle() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.02;
  for (let i = 0; i < 10; i++) bell(c, t + i * 0.055 + Math.random() * 0.02, 2600 + Math.random() * 1600, 0.018);
}

/** Хлопушка: короткий щелчок шума. */
export function pop() {
  const c = audio();
  if (!c) return;
  puff(c, c.currentTime + 0.01, 0.12);
}

/** Тихий «лунный» аккорд — низкие колокольчики. */
export function moonChime() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.02;
  [392, 493.9, 587.3, 784].forEach((f, i) => bell(c, t + i * 0.22, f, 0.04));
}

/** НЛО: «уи-у-у» — синусоида с вибрато, которая плывёт вверх и вниз. */
export function ufoSound() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.02;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(520, t);
  o.frequency.linearRampToValueAtTime(980, t + 0.6);
  o.frequency.linearRampToValueAtTime(640, t + 1.3);
  const lfo = c.createOscillator();
  lfo.frequency.value = 7;
  const depth = c.createGain();
  depth.gain.value = 26;
  lfo.connect(depth).connect(o.frequency);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.045, t + 0.15);
  g.gain.setValueAtTime(0.045, t + 1.1);
  g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
  o.connect(g).connect(out(c));
  o.start(t);
  lfo.start(t);
  o.stop(t + 1.55);
  lfo.stop(t + 1.55);
}

/** Покупка в ларьке: «дзинь-дзинь». */
export function coin() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.01;
  bell(c, t, 1318.5, 0.04);
  bell(c, t + 0.09, 1975.5, 0.035);
}

/** Найден секрет: волшебная лесенка вверх. */
export function secretSound() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.02;
  [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => bell(c, t + i * 0.07, f, 0.04));
}

/** Хлопок салюта: низкий глухой «бум». */
export function boom() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(900, t);
  f.frequency.exponentialRampToValueAtTime(120, t + 0.35);
  const g = c.createGain();
  g.gain.setValueAtTime(0.16, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
  src.connect(f).connect(g).connect(out(c));
  src.start(t);
  src.stop(t + 0.4);
}
