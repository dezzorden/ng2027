import { useEffect, useState } from 'react';

export function toast(message) {
  window.dispatchEvent(new CustomEvent('app-toast', { detail: message }));
}

export default function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const onToast = (e) => {
      const id = Math.random();
      setItems((list) => [...list, { id, text: e.detail }]);
      setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 2800);
    };
    window.addEventListener('app-toast', onToast);
    return () => window.removeEventListener('app-toast', onToast);
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="toast">{t.text}</div>
      ))}
    </div>
  );
}
