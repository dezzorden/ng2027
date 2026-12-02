import { useMemo } from 'react';
import { useGallery } from '../hooks/useStore.js';
import { buildSnowflakeSvg } from '../lib/snowflake.js';
import { svgToDataUrl } from '../lib/svg.js';

const MY_FLAKES = 14;

export default function Snow({ count = 60, mine = false }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 4 + Math.random() * 8,
        duration: 8 + Math.random() * 14,
        delay: -Math.random() * 20,
        drift: (Math.random() - 0.5) * 80,
        opacity: 0.4 + Math.random() * 0.6,
      })),
    [count]
  );
  return (
    <div className="snow" aria-hidden>
      {flakes.map((f) => (
        <span
          key={f.id}
          className="flake"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            '--drift': `${f.drift}px`,
          }}
        />
      ))}
      {mine && <MyFlakes />}
    </div>
  );
}

/** Снежинки, вырезанные пользователем и сохранённые в галерею. */
function MyFlakes() {
  const gallery = useGallery();
  const urls = useMemo(
    () =>
      (gallery || [])
        .filter((i) => i.kind === 'snowflake' && i.snowflake)
        .map((i) => svgToDataUrl(buildSnowflakeSvg({ ...i.snowflake, bg: null }, `f${i.id.replace(/\W/g, '')}`))),
    [gallery]
  );
  const flakes = useMemo(
    () =>
      Array.from({ length: MY_FLAKES }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 22 + Math.random() * 32,
        duration: 12 + Math.random() * 14,
        delay: -Math.random() * 26,
        drift: (Math.random() - 0.5) * 160,
        spin: (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 360),
        opacity: 0.55 + Math.random() * 0.35,
      })),
    []
  );
  if (!urls.length) return null;
  return flakes.map((f) => (
    <img
      key={f.id}
      src={urls[f.id % urls.length]}
      alt=""
      className="flake-img"
      style={{
        left: `${f.left}%`,
        width: f.size,
        height: f.size,
        opacity: f.opacity,
        animationDuration: `${f.duration}s`,
        animationDelay: `${f.delay}s`,
        '--drift': `${f.drift}px`,
        '--spin': `${f.spin}deg`,
      }}
    />
  ));
}
