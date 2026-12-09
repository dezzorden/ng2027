import { useEffect, useState } from 'react';
import Modal from './Modal.jsx';
import { ElephantArt } from './Elephant.jsx';
import { lookOf, readMine, saveMine } from './MyElephant.jsx';
import { setLite, setSound, usePrefs } from '../lib/prefs.js';
import { SECRETS, SECRETS_DONE, allFound, hasCrown, useSecrets } from '../lib/secrets.js';
import { celebrate } from '../lib/celebrate.js';
import { FIRE_AT } from './Fireworks.jsx';
import { SNOWFALL_PATH, navigate } from '../lib/router.js';

/**
 * Три маленькие кнопки: альбом секретов 🗝, лёгкий режим 🍃 и звуки 🔊.
 * Стоят в шапке сайта, на ярмарке и в снегопаде.
 */
export default function QuickBar({ top = false }) {
  const { lite, sound } = usePrefs();
  const found = useSecrets();
  const [album, setAlbum] = useState(false);
  const [crown, setCrown] = useState(false);
  // нашли последний секрет — салют и окно с короной
  useEffect(() => {
    const done = () => {
      setAlbum(false);
      setCrown(true);
      celebrate();
      window.dispatchEvent(new CustomEvent(FIRE_AT, { detail: { finale: true } }));
    };
    window.addEventListener(SECRETS_DONE, done);
    return () => window.removeEventListener(SECRETS_DONE, done);
  }, []);
  return (
    <div className="quick-bar">
      <button className="quick-btn" onClick={() => setAlbum(true)} title="Альбом секретов" aria-label={`Альбом секретов: найдено ${found.length} из ${SECRETS.length}`}>
        🗝<span>{found.length}/{SECRETS.length}</span>
      </button>
      <button
        className={`quick-btn${lite ? ' on' : ''}`}
        onClick={() => setLite(!lite)}
        title={lite ? 'Лёгкий режим включён: меньше снега и салюта, всё работает быстрее. Нажми, чтобы вернуть всю красоту' : 'Лёгкий режим: если сайт тормозит, станет быстрее'}
        aria-pressed={lite}
        aria-label="Лёгкий режим"
      >
        {lite ? '🍃' : '✨'}
      </button>
      <button
        className={`quick-btn${sound ? '' : ' off'}`}
        onClick={() => setSound(!sound)}
        title={sound ? 'Звуки включены (музыка — отдельно, в плеере)' : 'Звуки выключены'}
        aria-pressed={sound}
        aria-label="Звуки"
      >
        {sound ? '🔊' : '🔇'}
      </button>
      {album && <SecretsAlbum found={found} top={top} onClose={() => setAlbum(false)} />}
      {crown && <CrownPrize top={top} onClose={() => setCrown(false)} />}
    </div>
  );
}

function SecretsAlbum({ found, top, onClose }) {
  const done = allFound(found);
  const count = SECRETS.filter((s) => found.includes(s.id)).length;
  return (
    <Modal title="Альбом секретов" onClose={onClose} top={top} wide>
      <p className="album-lead">
        {done
          ? '👑 Все секреты найдены! Твой слоник получил корону — надень её в «Моём снегопаде» → «Мой слоник».'
          : hasCrown()
            ? `👑 Корона уже твоя! А на сайте появились новые секреты — найдено ${count} из ${SECRETS.length}.`
            : `Найдено ${count} из ${SECRETS.length}. За все — корона для твоего слоника 👑`}
      </p>
      <ul className="album-grid">
        {SECRETS.map((s) => {
          const ok = found.includes(s.id);
          return (
            <li key={s.id} className={ok ? 'found' : ''}>
              {s.fresh && !ok && <i className="album-new">новое</i>}
              <span className="album-icon">{ok ? s.icon : '❔'}</span>
              <b>{ok ? s.title : 'Пока не найдено'}</b>
              {!ok && <small>{s.hint}</small>}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

/** Награда за все секреты: слоник в короне и кнопка «Надеть корону». */
function CrownPrize({ top, onClose }) {
  const mine = readMine();
  const look = { ...(mine ? lookOf(mine) : { tone: 'sky', eyes: 'happy', stripes: false }), hat: 'crown' };
  const wear = () => {
    if (mine) {
      saveMine({ ...mine, hat: 'crown' });
      window.dispatchEvent(new Event('my-elephant'));
    }
    onClose();
    navigate(SNOWFALL_PATH);
  };
  return (
    <Modal title="Все секреты найдены!" onClose={onClose} top={top} clear>
      <div className="crown-prize">
        <svg viewBox={`0 -24 190 206`} aria-hidden>
          <ElephantArt pose="wave" scarf={mine?.scarf || '#e85d9a'} look={look} hold="none" waving />
        </svg>
      </div>
      <p className="crown-text">
        Найдены все {SECRETS.length} секретов сайта! 🎉 За это твоему слонику полагается <b>👑 корона</b>.
        {mine
          ? ' Нажми «Надеть корону» — слоник выйдет в ней в хоровод в «Моём снегопаде».'
          : ' Наряди своего слоника в «Моём снегопаде» → «Мой слоник»: корона будет в выборе шапок.'}
      </p>
      <div className="modal-actions center">
        <button className="btn ghost" onClick={onClose}>Позже</button>
        <button className="btn primary" onClick={wear}>{mine ? '👑 Надеть корону' : '🐘 К моему слонику'}</button>
      </div>
    </Modal>
  );
}
