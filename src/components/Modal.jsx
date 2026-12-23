import { useEffect } from 'react';
import { createPortal } from 'react-dom';

// clear — убрать затемнение и размытие фона (например, чтобы был виден салют после сохранения)
// top — поверх ярмарки и снегопада; wide — широкое окно (открытка, альбом)
export default function Modal({ title, onClose, children, clear = false, top = false, wide = false, portalTarget = document.body }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className={`modal-backdrop${clear ? ' clear' : ''}${top ? ' top' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>
        {children}
      </div>
    </div>,
    portalTarget
  );
}
