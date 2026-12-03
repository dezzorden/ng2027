import { useRef, useState } from 'react';

// Корзинка покупок ярмарки. Покупку можно перетащить на слоника или ёлку,
// а можно нажать на неё (выбрать) и потом нажать на слоника или ёлку — так удобнее на телефоне.

export const DRINKS = ['☕', '🥛'];
export const FOOD = ['🍪', '🍬'];

export default function Basket({ items, selected, onSelect, onDrop }) {
  // ref — чтобы быстрое касание (down и up почти сразу) не потерялось до перерисовки
  const dragRef = useRef(null); // { item, x, y, sx, sy, moved }
  const [drag, setDragState] = useState(null);
  const setDrag = (d) => {
    dragRef.current = d;
    setDragState(d);
  };

  const down = (item) => (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ item, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false });
  };
  const move = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const moved = d.moved || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 8;
    setDrag({ ...d, x: e.clientX, y: e.clientY, moved });
  };
  const up = (e) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.moved) onDrop(d.item, e.clientX, e.clientY);
    else onSelect(selected === d.item ? null : d.item);
    setDrag(null);
  };

  return (
    <>
      <div className="fair-basket-wrap">
        <div className="fair-basket" aria-label="Корзинка покупок">
          <span className="fair-basket-icon" aria-hidden>
            🧺
          </span>
          {items.map(([item, n]) => (
            <button
              key={item}
              type="button"
              className={`fair-basket-item${selected === item ? ' selected' : ''}${drag?.moved && drag.item === item ? ' dragging' : ''}`}
              onPointerDown={down(item)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={() => setDrag(null)}
              onLostPointerCapture={() => dragRef.current && setDrag(null)}
              draggable={false}
              onDragStart={(e) => e.preventDefault()}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(selected === item ? null : item))}
              aria-pressed={selected === item}
              aria-label={`${item}: ${n}`}
            >
              <span key={n} className="fair-basket-count">
                {item} {n}
              </span>
            </button>
          ))}
        </div>
        <p className="fair-basket-tip">
          {selected ? `Нажми на слоника или на ёлку — отдать ${selected}` : 'Перетащи покупку на слоника или на ёлку'}
        </p>
      </div>
      {drag?.moved && (
        <span className="fair-drag-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden>
          {drag.item}
        </span>
      )}
    </>
  );
}
