import { memo, useEffect, useRef } from 'react';

// Волшебный шлейф за мышкой: на ярмарке — разноцветные звёздочки, в снегопаде — снежинки.
// Сам курсор задаёт CSS (.fair / .sfall), здесь только искорки. Только для мыши:
// на сенсорных экранах и при «уменьшении движения» ничего не делаем.

const THEMES = {
  fair: { chars: ['✦', '✧', '★', '•'], colors: ['#ffd23f', '#ff8fab', '#7de2ff', '#b388ff', '#fff'], ms: 700, fall: 18, spin: 120, size: 9, glow: '0 0 6px currentColor' },
  snow: { chars: ['❄', '❅', '•', '✧'], colors: ['#ffffff', '#dff0ff', '#a9dcff'], ms: 950, fall: 34, spin: 200, size: 12, glow: '0 0 6px #5ab8ff, 0 0 12px #5ab8ff' },
};
const POOL = 32;
const STEP = 14; // искорка не чаще, чем через столько пикселей пути
const BURST = 10;

function MagicCursor({ theme }) {
  const box = useRef(null);
  useEffect(() => {
    const root = box.current;
    if (!root || !window.matchMedia?.('(pointer: fine)').matches) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const th = THEMES[theme];
    const pool = Array.from({ length: POOL }, () => {
      const el = document.createElement('i');
      el.className = 'magic-spark';
      el.style.textShadow = th.glow;
      root.appendChild(el);
      return el;
    });
    let next = 0;
    let last = null;
    const pick = (list) => list[(Math.random() * list.length) | 0];
    const spark = (x, y, dx, dy, size) => {
      const el = pool[next];
      next = (next + 1) % POOL;
      el.getAnimations().forEach((a) => a.cancel());
      el.textContent = pick(th.chars);
      el.style.color = pick(th.colors);
      el.style.fontSize = `${size}px`;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      const r = (Math.random() - 0.5) * th.spin;
      el.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.2) rotate(${r}deg)`, opacity: 0 },
        ],
        { duration: th.ms * (0.8 + Math.random() * 0.4), easing: 'cubic-bezier(.2, .6, .4, 1)' }
      );
    };
    const move = (e) => {
      if (e.pointerType !== 'mouse') return;
      // в лёгком режиме искорок вдвое меньше
      const step = document.body.classList.contains('lite') ? STEP * 2 : STEP;
      if (last && Math.hypot(e.clientX - last[0], e.clientY - last[1]) < step) return;
      last = [e.clientX, e.clientY];
      spark(e.clientX + (Math.random() - 0.5) * 8, e.clientY + (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 24, th.fall * (0.6 + Math.random() * 0.8), th.size + Math.random() * 7);
    };
    const down = (e) => {
      if (e.pointerType !== 'mouse') return;
      const n = document.body.classList.contains('lite') ? BURST / 2 : BURST;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        const d = 26 + Math.random() * 22;
        spark(e.clientX, e.clientY, Math.cos(a) * d, Math.sin(a) * d, th.size + 1 + Math.random() * 6);
      }
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      pool.forEach((el) => el.remove());
    };
  }, [theme]);
  return <div ref={box} className="magic-trail" aria-hidden />;
}

// перерисовываются, только когда меняются их данные (а не при каждом рендере ярмарки)
export default memo(MagicCursor);
