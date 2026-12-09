import { memo, useEffect, useRef } from 'react';
import { CELEBRATE } from '../lib/celebrate.js';

// Запуск ракеты в точку экрана: detail = { x, y } (clientX/Y) или { finale: true } — большой финал.
export const FIRE_AT = 'fire-at';

const COLORS = ['#f4c95d', '#e63946', '#2a9d8f', '#8ecae6', '#ff8fab', '#b388ff', '#ffffff'];
// лёгкий режим: салют на ярмарке реже и из меньшего числа искр
const isLite = () => document.body.classList.contains('lite');
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Салют на canvas. По умолчанию — короткий залп на событие «celebrate».
 * loop — салют без остановки (для сцены ярмарки); area — доля высоты, где взрываются ракеты.
 * В режиме loop ещё слушает FIRE_AT — ракеты по клику.
 */
function Fireworks({ loop = false, area = 0.45, className = 'fireworks', paused = false }) {
  const ref = useRef(null);
  // paused — в режиме loop новые ракеты не запускаются (уже летящие догорают); снимаешь — салют снова разгорается
  const pausedRef = useRef(paused);
  const wake = useRef(null);
  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) wake.current?.();
  }, [paused]);

  useEffect(() => {
    if (reduceMotion()) return undefined;
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let parts = [];
    let rockets = [];
    let raf = 0;
    let until = loop ? Infinity : 0;
    let nextLaunch = 0;
    let napTimer = 0; // лёгкий режим: между залпами кадры не рисуем вовсе
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
    };
    resize();
    window.addEventListener('resize', resize);

    const launch = () => {
      const w = canvas.width, h = canvas.height;
      rockets.push({
        x: w * (0.15 + Math.random() * 0.7),
        y: h,
        ty: h * (0.08 + Math.random() * area),
        color: COLORS[(Math.random() * COLORS.length) | 0],
      });
    };
    const burst = (r) => {
      const n = (r.big ? 96 : 64) * (isLite() ? 0.6 : 1);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const v = (2.2 + Math.random() * 2.6) * dpr * (r.big ? 1.4 : 1);
        parts.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color: Math.random() < 0.2 ? '#fff' : r.color });
      }
    };

    const tick = (t) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (t < until && t > nextLaunch && !pausedRef.current) {
        launch();
        nextLaunch = t + (loop && isLite() ? 3500 + Math.random() * 3000 : (loop ? 700 : 350) + Math.random() * 500);
      }
      rockets = rockets.filter((r) => {
        r.y -= 9 * dpr;
        ctx.fillStyle = r.color;
        ctx.fillRect(r.x - dpr, r.y, 2 * dpr, 6 * dpr);
        if (r.y <= r.ty) {
          burst(r);
          return false;
        }
        return true;
      });
      parts = parts.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035 * dpr;
        p.vx *= 0.985;
        p.life -= 0.01;
        ctx.globalAlpha = Math.max(p.life, 0);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.6 * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        return p.life > 0;
      });
      const resting = loop && isLite() && !rockets.length && !parts.length;
      if (resting && !pausedRef.current) {
        raf = 0;
        clearTimeout(napTimer);
        napTimer = setTimeout(() => wake.current?.(), Math.max(0, nextLaunch - t));
      } else if (rockets.length || parts.length || (t < until && !pausedRef.current)) raf = requestAnimationFrame(tick);
      else raf = 0;
    };

    const start = () => {
      until = performance.now() + 1800;
      nextLaunch = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const fireAt = ({ detail }) => {
      const w = canvas.width, h = canvas.height;
      const color = () => COLORS[(Math.random() * COLORS.length) | 0];
      if (detail.finale) {
        for (let i = 0; i < 14; i++) {
          rockets.push({ x: w * (0.06 + (i / 13) * 0.88), y: h + i * 40 * dpr, ty: h * (0.1 + Math.random() * 0.45), color: color(), big: true });
        }
        if (!raf) raf = requestAnimationFrame(tick);
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const x = (detail.x - rect.left) * dpr;
      const ty = Math.min(Math.max((detail.y - rect.top) * dpr, h * 0.05), h * 0.9);
      rockets.push({ x, y: h, ty, color: color() });
      if (!raf) raf = requestAnimationFrame(tick);
    };
    wake.current = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    if (loop) {
      raf = requestAnimationFrame(tick);
      window.addEventListener(FIRE_AT, fireAt);
    } else window.addEventListener(CELEBRATE, start);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(napTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener(CELEBRATE, start);
      window.removeEventListener(FIRE_AT, fireAt);
    };
  }, [loop, area]);

  return <canvas ref={ref} className={className} aria-hidden />;
}

// перерисовываются, только когда меняются их данные (а не при каждом рендере ярмарки)
export default memo(Fireworks);
