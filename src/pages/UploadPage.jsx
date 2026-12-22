import { RouteLink } from '../lib/router.js';
import { useEffect, useState } from 'react';
import { useGallery, useIsAdmin, usePages } from '../hooks/useStore.js';
import { adminLogin, adminLogout, galleryDb, pagesDb, tracksDb, uid } from '../lib/db.js';
import { prepareSvg, svgToDataUrl } from '../lib/svg.js';
import { toast } from '../components/Toasts.jsx';

const MAX_SVG = 5 * 1024 * 1024;
const MAX_AUDIO = 30 * 1024 * 1024;
const baseName = (name) => name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

export default function UploadPage() {
  const isAdmin = useIsAdmin();
  if (!isAdmin) return <AdminLogin />;
  return <UploadPanel />;
}

function AdminLogin() {
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminLogin(key.trim());
      toast('Вы вошли как администратор');
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="page">
      <div className="hero">
        <h1>Загрузка картинок</h1>
        <p>Эта страница для администратора. Введите ключ администратора.</p>
      </div>
      <form className="admin-login" onSubmit={submit}>
        <label className="field">
          <span>Ключ администратора</span>
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoFocus autoComplete="off" />
        </label>
        <button className="btn primary" disabled={!key.trim() || busy}>{busy ? 'Проверяем…' : 'Войти'}</button>
      </form>
    </section>
  );
}

function UploadPanel() {
  const pages = usePages();
  const [drag, setDrag] = useState(false);
  const [report, setReport] = useState([]);

  const addFiles = async (fileList) => {
    const results = [];
    for (const file of fileList) {
      const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
      if (!isSvg) {
        results.push({ name: file.name, ok: false, msg: 'не SVG-файл' });
        continue;
      }
      if (file.size > MAX_SVG) {
        results.push({ name: file.name, ok: false, msg: 'файл больше 5 МБ' });
        continue;
      }
      try {
        const { markup, regions } = prepareSvg(await file.text());
        await pagesDb.put({ id: uid(), title: baseName(file.name) || 'Картинка', svg: markup });
        results.push({
          name: file.name,
          ok: true,
          msg: regions ? `областей для заливки: ${regions}` : 'загружено, но областей для заливки не найдено',
          warn: !regions,
        });
      } catch (e) {
        results.push({ name: file.name, ok: false, msg: e.message });
      }
    }
    setReport(results);
    const okCount = results.filter((r) => r.ok).length;
    if (okCount) toast(`Добавлено картинок: ${okCount}`);
  };

  const uploaded = (pages || []).filter((p) => !p.builtin);

  return (
    <section className="page">
      <div className="hero">
        <h1>Загрузка картинок</h1>
        <p>Добавляй SVG-раскраски — они появятся на главном экране у всех посетителей.</p>
        <p className="admin-bar">
          🔑 Вы вошли как администратор — можно удалять любые работы в галерее.{' '}
          <button className="btn small ghost" onClick={adminLogout}>Выйти</button>
        </p>
      </div>

      <label
        className={`dropzone ${drag ? 'drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          addFiles([...e.dataTransfer.files]);
        }}
      >
        <input
          type="file"
          accept=".svg,image/svg+xml"
          multiple
          onChange={(e) => {
            addFiles([...e.target.files]);
            e.target.value = '';
          }}
        />
        <span className="drop-icon">📂</span>
        <strong>Перетащи SVG-файлы сюда</strong>
        <span>или нажми, чтобы выбрать (можно несколько)</span>
      </label>

      {report.length > 0 && (
        <ul className="report">
          {report.map((r, i) => (
            <li key={i} className={r.ok ? (r.warn ? 'warn' : 'ok') : 'err'}>
              <b>{r.name}</b> — {r.msg}
            </li>
          ))}
        </ul>
      )}

      <details className="tips">
        <summary>Какие SVG подходят для раскраски?</summary>
        <ul>
          <li>Каждая область, которую нужно закрашивать, должна быть <b>отдельной замкнутой фигурой</b> (path, rect, circle, ellipse, polygon).</li>
          <li>Лучше всего — белая заливка (<code>fill="#fff"</code>) и тёмный контур (<code>stroke</code>). Фигуры с <code>fill="none"</code> тоже работают.</li>
          <li>Если картинка — это один сплошной контур (обведённая линия), закрашиваться она будет целиком.</li>
          <li>Чтобы фигура не закрашивалась (например, тонкие линии-усы), добавьте ей <code>data-locked="true"</code> или класс <code>no-fill</code>.</li>
        </ul>
      </details>

      <h2 className="section-title">Загруженные картинки {uploaded.length ? `(${uploaded.length})` : ''}</h2>
      {!uploaded.length ? (
        <p className="muted">Пока ничего не загружено. Встроенные картинки всегда доступны на главном экране.</p>
      ) : (
        <div className="cards small">
          {uploaded.map((p) => (
            <UploadedCard key={p.id} page={p} />
          ))}
        </div>
      )}

      <MusicUpload />
      <GalleryAdmin />
    </section>
  );
}

function GalleryAdmin() {
  const items = useGallery() || [];
  const flakes = items.filter((i) => i.kind === 'snowflake').length;

  const clearAll = async () => {
    if (!window.confirm(`Удалить ВСЕ работы из галереи (${items.length})? Вернуть их будет нельзя.`)) return;
    try {
      const { removed } = await galleryDb.clear();
      toast(`Галерея очищена: удалено работ — ${removed}`);
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <>
      <h2 className="section-title">Галерея работ {items.length ? `(${items.length})` : ''}</h2>
      <p className="muted">
        Раскрасок: {items.length - flakes}, снежинок: {flakes}. Удалить отдельную работу — открой её в{' '}
        <RouteLink to="/gallery">галерее</RouteLink> и нажми 🗑.
      </p>
      <button className="btn ghost danger" onClick={clearAll} disabled={!items.length}>
        🗑 Очистить всю галерею
      </button>
    </>
  );
}

function UploadedCard({ page }) {
  const [title, setTitle] = useState(page.title);
  useEffect(() => setTitle(page.title), [page.title]);

  const saveTitle = async () => {
    const t = title.trim();
    if (!t || t === page.title) return setTitle(page.title);
    try {
      await pagesDb.put({ ...page, title: t });
      toast('Название обновлено');
    } catch (e) {
      toast(e.message);
      setTitle(page.title);
    }
  };

  return (
    <div className="card">
      <div className="thumb">
        <img src={svgToDataUrl(page.svg)} alt={page.title} loading="lazy" />
      </div>
      <div className="card-body column">
        <input
          className="title-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={saveTitle}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-label="Название картинки"
        />
        <div className="row">
          <RouteLink className="btn small primary" to={`/color/${encodeURIComponent(page.id)}`}>Раскрасить</RouteLink>
          <button
            className="btn small ghost danger"
            onClick={async () => {
              if (!window.confirm(`Удалить картинку «${page.title}»?`)) return;
              try {
                await pagesDb.remove(page.id);
                toast('Картинка удалена');
              } catch (e) {
                toast(e.message);
              }
            }}
          >
            Удалить
          </button>
        </div>
      </div>
    </div>
  );
}

function MusicUpload() {
  const [tracks, setTracks] = useState([]);

  useEffect(() => {
    const load = () => tracksDb.all().then(setTracks).catch(console.error);
    load();
    window.addEventListener(tracksDb.event, load);
    return () => window.removeEventListener(tracksDb.event, load);
  }, []);

  const add = async (files) => {
    let added = 0;
    for (const file of files) {
      if (!file.type.startsWith('audio/')) {
        toast(`${file.name}: это не аудиофайл`);
        continue;
      }
      if (file.size > MAX_AUDIO) {
        toast(`${file.name}: файл больше 30 МБ`);
        continue;
      }
      try {
        await tracksDb.put({ title: baseName(file.name), blob: file });
        added++;
      } catch (e) {
        toast(`${file.name}: ${e.message}`);
      }
    }
    if (added) toast(`Добавлено треков: ${added}`);
  };

  return (
    <>
      <h2 className="section-title">Музыка для плеера</h2>
      <p className="muted">
        По умолчанию играет встроенная мелодия «Jingle Bells». Загрузи свои mp3 — они появятся в плеере у всех.
      </p>
      <label className="btn ghost file-btn">
        🎵 Добавить аудиофайлы
        <input
          type="file"
          accept="audio/*"
          multiple
          onChange={(e) => {
            add([...e.target.files]);
            e.target.value = '';
          }}
        />
      </label>
      {tracks.length > 0 && (
        <ul className="track-list">
          {tracks.map((t) => (
            <li key={t.id}>
              <span>🎶 {t.title}</span>
              <button className="btn small ghost danger" onClick={() => tracksDb.remove(t.id).catch((e) => toast(e.message))}>Удалить</button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
