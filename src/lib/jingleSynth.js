// Встроенный трек: «Jingle Bells» (Дж. Пьерпонт, 1857 — общественное достояние),
// синтезируется прямо в браузере через Web Audio API — никаких файлов не нужно.

const BPM = 176;
const BEAT = 60 / BPM;

const N = { C5: 72, D5: 74, E5: 76, F5: 77, G5: 79 };
const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// [нота, длительность в долях]
const PHRASE_A = [
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
  ['E5', 4],
];
const PHRASE_B = [
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
];
const MELODY = [
  ...PHRASE_A,
  ...PHRASE_B,
  ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1],
  ['D5', 2], ['G5', 2],
  ...PHRASE_A,
  ...PHRASE_B,
  ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1],
  ['C5', 4],
];
// Бас по тактам (MIDI): C C C C F C G G C C C C F C G C
const BASS = [48, 48, 48, 48, 41, 48, 43, 43, 48, 48, 48, 48, 41, 48, 43, 48];
const SONG_BEATS = BASS.length * 4;

function tone(ctx, out, f, t, dur, { type = 'square', gain = 0.2, attack = 0.01, release = 0.06 } = {}) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release));
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function bell(ctx, out, f, t, gain = 0.08) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = f;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + 0.65);
}

function shaker(ctx, out, noise, t, gain) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  src.connect(hp).connect(g).connect(out);
  src.start(t);
  src.stop(t + 0.1);
}

function scheduleSong(ctx, out, noise, t0) {
  // мелодия + «колокольчик» октавой выше
  let t = t0;
  for (const [note, beats] of MELODY) {
    const dur = beats * BEAT;
    const f = freq(N[note]);
    tone(ctx, out, f, t, dur * 0.88, { type: 'square', gain: 0.09 });
    bell(ctx, out, f * 2, t, 0.05);
    t += dur;
  }
  // бас «ум-па»
  BASS.forEach((root, bar) => {
    for (let beat = 0; beat < 4; beat++) {
      const note = beat % 2 === 0 ? root : root + 7;
      tone(ctx, out, freq(note), t0 + (bar * 4 + beat) * BEAT, BEAT * 0.6, { type: 'triangle', gain: 0.22 });
    }
  });
  // бубенцы
  for (let i = 0; i < SONG_BEATS * 2; i++) {
    shaker(ctx, out, noise, t0 + i * (BEAT / 2), i % 2 === 0 ? 0.12 : 0.05);
  }
  return SONG_BEATS * BEAT;
}

export class JingleSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.timer = null;
    this.volume = 0.6;
    this.nextStart = 0;
  }

  get active() {
    return Boolean(this.master);
  }

  ensureContext() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    const len = Math.floor(this.ctx.sampleRate * 0.2);
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  async play() {
    this.ensureContext();
    if (!this.master) {
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume * 0.6;
      this.master.connect(this.ctx.destination);
      this.nextStart = this.ctx.currentTime + 0.1;
      this.tick();
    }
    await this.ctx.resume();
  }

  // планируем песню «с запасом» и зацикливаем
  tick() {
    if (!this.master) return;
    if (this.ctx.state === 'running' && this.nextStart - this.ctx.currentTime < 3) {
      this.nextStart += scheduleSong(this.ctx, this.master, this.noise, this.nextStart);
    }
    this.timer = setTimeout(() => this.tick(), 500);
  }

  async pause() {
    if (this.ctx && this.ctx.state === 'running') await this.ctx.suspend();
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.master) {
      this.master.disconnect();
      this.master = null;
    }
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v * 0.6, this.ctx.currentTime, 0.05);
  }
}
