import { useEffect } from 'react';

// Общие «часы мигания» для огоньков, гирлянды и звёзд.
// Раньше каждый огонёк мигал своей CSS-анимацией внутри SVG — браузер перерисовывал картинки на каждом кадре.
// Теперь раз в полсекунды меняется один атрибут data-blink на <html> (0, 1, 2), а CSS по нему гасит
// огоньки нужной группы (.lamp0/.lamp1/.lamp2): картинки перерисовываются 2 раза в секунду, а не 60.

const TICK_MS = 500;

export function useBlinkClock() {
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const root = document.documentElement;
    let n = 0;
    root.dataset.blink = '0';
    const id = setInterval(() => {
      n = (n + 1) % 3;
      root.dataset.blink = String(n);
    }, TICK_MS);
    return () => {
      clearInterval(id);
      delete root.dataset.blink;
    };
  }, []);
}
