import { useSyncExternalStore } from 'react';

// Настройки сайта, которые помнит браузер: лёгкий режим и звуки эффектов (музыка — отдельно, в плеере).
// lite: 'auto' — сайт сам включит лёгкий режим, если анимация тормозит; 'on' / 'off' — выбрал человек.

const LITE_KEY = 'pref-lite';
const AUTO_KEY = 'pref-lite-auto'; // '1' — авто-режим однажды заметил тормоза на этом компьютере
const SOUND_KEY = 'pref-sound';

const read = () => ({
  lite: localStorage.getItem(LITE_KEY) || 'auto',
  autoSlow: localStorage.getItem(AUTO_KEY) === '1',
  sound: localStorage.getItem(SOUND_KEY) !== 'off',
});

let state = read();
const listeners = new Set();
const emit = () => {
  state = read();
  document.body.classList.toggle('lite', isLite());
  listeners.forEach((fn) => fn());
};

export const isLite = () => state.lite === 'on' || (state.lite === 'auto' && state.autoSlow);
export const soundOn = () => state.sound;

export function setLite(on) {
  localStorage.setItem(LITE_KEY, on ? 'on' : 'off');
  emit();
}
export function setSound(on) {
  localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  emit();
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
/** { lite, sound } — перерисовывает компонент, когда настройки меняются. */
export function usePrefs() {
  const s = useSyncExternalStore(subscribe, () => state);
  return { lite: s.lite === 'on' || (s.lite === 'auto' && s.autoSlow), sound: s.sound };
}

document.body.classList.toggle('lite', isLite());

/**
 * Авто-режим: на тяжёлых страницах (ярмарка, снегопад) первые секунды считаем кадры.
 * Если меньше ~28 кадров в секунду — включаем лёгкий режим и говорим об этом (onSlow).
 * Работает, только пока человек сам не выбрал режим и вкладка на экране.
 */
export function watchSpeed(onSlow) {
  if (state.lite !== 'auto' || state.autoSlow) return () => {};
  let raf = 0;
  let frames = 0;
  let start = 0;
  let stopped = false;
  const tick = (t) => {
    if (stopped) return;
    if (document.visibilityState !== 'visible') {
      start = 0;
      frames = 0;
    } else if (!start) start = t;
    else frames++;
    if (start && t - start > 4000) {
      const fps = (frames * 1000) / (t - start);
      if (fps < 28) {
        localStorage.setItem(AUTO_KEY, '1');
        emit();
        onSlow?.();
      }
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  // даём странице прогрузиться, потом меряем
  const delay = setTimeout(() => (raf = requestAnimationFrame(tick)), 2500);
  return () => {
    stopped = true;
    clearTimeout(delay);
    cancelAnimationFrame(raf);
  };
}
