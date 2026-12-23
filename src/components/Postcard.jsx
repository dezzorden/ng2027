import { useEffect, useRef, useState } from 'react';
import Modal from './Modal.jsx';
import { toast } from './Toasts.jsx';
import { CARD_THEMES, CARD_WISHES, copyCanvas, drawPostcard } from '../lib/postcard.js';
import { downloadDataUrl, safeFileName } from '../lib/svg.js';
import { unlock } from '../lib/secrets.js';

/** Окно «Открытка»: выбрать рамку, написать поздравление, скачать или скопировать. */
export default function Postcard({ svg, picBg, title, onClose, portalTarget }) {
  const [theme, setTheme] = useState('red');
  const [to, setTo] = useState('Дорогие коллеги');
  const [text, setText] = useState(CARD_WISHES[0]);
  const [from, setFrom] = useState('');
  const [url, setUrl] = useState('');
  const canvas = useRef(null);

  // перерисовываем превью чуть позже последней правки, чтобы не рисовать на каждую букву
  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const c = await drawPostcard({ svg, picBg, theme, to, text, from });
        if (!alive) return;
        canvas.current = c;
        setUrl(c.toDataURL('image/jpeg', 0.8));
      } catch (e) {
        toast(`Не получилось нарисовать открытку 😢 ${e.message}`);
      }
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [svg, picBg, theme, to, text, from]);

  const nextWish = () => setText((w) => CARD_WISHES[(CARD_WISHES.indexOf(w) + 1) % CARD_WISHES.length]);
  const download = () => {
    if (!canvas.current) return;
    downloadDataUrl(canvas.current.toDataURL('image/png'), `Открытка — ${safeFileName(title)}.png`);
    unlock('postcard');
  };
  const copy = async () => {
    try {
      await copyCanvas(canvas.current);
      toast('Открытка скопирована — вставь её в чат (Ctrl+V) 💌');
      unlock('postcard');
    } catch (e) {
      toast(`${e.message}. Скачай открытку кнопкой рядом`);
    }
  };

  return (
    <Modal title="Открытка" onClose={onClose} portalTarget={portalTarget} wide>
      <div className="card-preview">{url ? <img src={url} alt="Открытка" /> : <span>Рисуем…</span>}</div>
      <div className="card-themes seg three">
        {Object.entries(CARD_THEMES).map(([k, t]) => (
          <button key={k} className={theme === k ? 'active' : ''} onClick={() => setTheme(k)}>
            {t.name}
          </button>
        ))}
      </div>
      <div className="card-fields">
        <label className="field">
          <span>Кому</span>
          <input value={to} maxLength={40} onChange={(e) => setTo(e.target.value)} placeholder="Например: Дорогая Маша" />
        </label>
        <label className="field">
          <span>От кого</span>
          <input value={from} maxLength={40} onChange={(e) => setFrom(e.target.value)} placeholder="Твоё имя" />
        </label>
      </div>
      <label className="field">
        <span>
          Поздравление <button type="button" className="link-btn" onClick={nextWish}>🎲 другое</button>
        </span>
        <textarea rows={3} value={text} maxLength={220} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="modal-actions center">
        <button className="btn ghost" onClick={copy} disabled={!url}>📋 Копировать</button>
        <button className="btn primary" onClick={download} disabled={!url}>⬇️ Скачать</button>
      </div>
    </Modal>
  );
}
