// Общие данные сайта хранятся на сервере (server/server.js) — их видят все посетители.
// Хранилища:
//   pages   — загруженные SVG-картинки для раскрашивания (менять может только админ)
//   gallery — работы посетителей: раскраски и снежинки (добавлять может любой,
//             удалять — автор из своего браузера или админ)
//   tracks  — загруженная музыка (только админ)

// Адрес сервера. Пусто — сайт и API на одном сервере (npm start).
// Для сайта на GitHub Pages адрес задаётся при сборке: VITE_API_URL=https://api.example.ru
const SERVER = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API = SERVER ? `${SERVER}/api` : `${import.meta.env.BASE_URL}api`;

/** Ссылка на файл с сервера (музыка): относительный адрес — от сервера, а не от сайта. */
export const serverUrl = (url) => (/^[a-z]+:|^\/\//i.test(url) ? url : `${SERVER ? SERVER + '/' : import.meta.env.BASE_URL}${url.replace(/^\/+/, '')}`);
const ADMIN_STORAGE = 'admin-key';

// ---------- ключ администратора (хранится только в этом браузере) ----------

export function getAdminKey() {
  try {
    return localStorage.getItem(ADMIN_STORAGE) || '';
  } catch {
    return '';
  }
}

function setAdminKey(key) {
  try {
    if (key) localStorage.setItem(ADMIN_STORAGE, key);
    else localStorage.removeItem(ADMIN_STORAGE);
  } catch {
    /* без сохранения */
  }
  window.dispatchEvent(new Event('admin-changed'));
}

/** Проверяет ключ на сервере и запоминает его. */
export async function adminLogin(key) {
  const res = await fetch(`${API}/admin/check`, { headers: { 'X-Admin-Key': key } });
  if (!res.ok) throw new Error('Неверный ключ');
  setAdminKey(key);
}

export const adminLogout = () => setAdminKey('');

// ---------- свои работы: токены автора (хранятся только в этом браузере) ----------

const OWNER_STORAGE = 'my-gallery-tokens';

function ownerTokens() {
  try {
    return JSON.parse(localStorage.getItem(OWNER_STORAGE)) || {};
  } catch {
    return {};
  }
}

function setOwnerToken(id, token) {
  const all = ownerTokens();
  if (token) all[id] = token;
  else delete all[id];
  try {
    localStorage.setItem(OWNER_STORAGE, JSON.stringify(all));
  } catch {
    /* без сохранения — удалить работу сможет только админ */
  }
}

/** Эта работа сохранена из этого браузера — её можно удалить без ключа администратора. */
export const isMine = (id) => Boolean(ownerTokens()[id]);

// ---------- запросы ----------

async function request(path, { method = 'GET', body, headers = {}, admin = false, signal } = {}) {
  const init = { method, signal, headers: { ...headers } };
  if (admin) init.headers['X-Admin-Key'] = getAdminKey();
  if (body instanceof Blob) {
    init.body = body;
  } else if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers['Content-Type'] = 'application/json';
  }
  let res;
  try {
    res = await fetch(`${API}/${path}`, init);
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('Нет связи с сервером');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Ошибка сервера (${res.status})`);
  return data;
}

function makeStore(name, { create, removeHeaders = () => ({}) }) {
  const event = `${name}-changed`;
  const notify = () => window.dispatchEvent(new Event(event));
  return {
    all: () => request(name),
    get: (id) => request(`${name}/${encodeURIComponent(id)}`).catch(() => undefined),
    put: async (item) => {
      const saved = await create(item);
      notify();
      return saved;
    },
    remove: async (id) => {
      await request(`${name}/${encodeURIComponent(id)}`, { method: 'DELETE', headers: removeHeaders(id), admin: true });
      if (name === 'gallery') setOwnerToken(id, null);
      notify();
    },
    event,
  };
}

/** Новая работа в общую галерею. id и дату назначает сервер, токен автора запоминаем у себя. */
const galleryStore = makeStore('gallery', {
  create: async ({ id, createdAt, ...item }) => {
    const { ownerToken, ...saved } = await request('gallery', { method: 'POST', body: item });
    if (ownerToken) setOwnerToken(saved.id, ownerToken);
    return saved;
  },
  removeHeaders: (id) => {
    const token = ownerTokens()[id];
    return token ? { 'X-Owner-Token': token } : {};
  },
});

export const galleryDb = {
  ...galleryStore,
  page: async ({ page, size, sort, kind, anchor }, signal) => {
    const query = new URLSearchParams({ page, size, sort });
    if (kind) query.set('kind', kind);
    if (anchor) query.set('anchor', anchor);
    const result = await request(`gallery?${query}`, { signal });
    if (!Array.isArray(result.items)) throw new Error('Обновите сервер галереи для поддержки страниц');
    return result;
  },
  preview: (id, version, signal) => request(`gallery/${encodeURIComponent(id)}/preview?v=${version ?? 0}`, { signal }),
  editableColoring: (id, signal) => request(`gallery/${encodeURIComponent(id)}/edit`, {
    signal, headers: { 'X-Owner-Token': ownerTokens()[id] || '' },
  }),
  updateColoring: async (id, body) => {
    const saved = await request(`gallery/${encodeURIComponent(id)}/edit`, {
      method: 'PUT', body, headers: { 'X-Owner-Token': ownerTokens()[id] || '' },
    });
    window.dispatchEvent(new Event(galleryStore.event));
    return saved;
  },
  work: (id, signal) => request(`gallery/${encodeURIComponent(id)}`, { signal }),
  /** Удалить все работы (только админ). */
  clear: async () => {
    const res = await request('gallery', { method: 'DELETE', admin: true });
    window.dispatchEvent(new Event(galleryStore.event));
    return res;
  },
};

/** Загруженная картинка: создание и переименование (только админ). */
export const pagesDb = makeStore('pages', {
  create: (item) =>
    request(`pages/${encodeURIComponent(item.id)}`, { method: 'PUT', body: { title: item.title, svg: item.svg }, admin: true }),
});

/** Трек: файл уходит на сервер как есть, в списке у трека будет url для плеера (только админ). */
export const tracksDb = makeStore('tracks', {
  create: ({ title, blob }) =>
    request('tracks', {
      method: 'POST',
      body: blob,
      headers: { 'Content-Type': blob.type || 'audio/mpeg', 'X-Title': encodeURIComponent(title) },
      admin: true,
    }),
});

export const uid = () =>
  (crypto.randomUUID && crypto.randomUUID()) ||
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

// ---------- сердечки работам ----------

const VOTER_STORAGE = 'gallery-voter';
const LIKED_STORAGE = 'gallery-liked';

/** Случайный токен этого браузера: по нему сервер считает один голос на работу. */
function voter() {
  try {
    let v = localStorage.getItem(VOTER_STORAGE);
    if (!v) localStorage.setItem(VOTER_STORAGE, (v = uid()));
    return v;
  } catch {
    return uid();
  }
}
function likedIds() {
  try {
    return JSON.parse(localStorage.getItem(LIKED_STORAGE)) || [];
  } catch {
    return [];
  }
}
/** Ставил ли этот браузер сердечко работе. */
export const isLiked = (id) => likedIds().includes(id);

/** Поставить или снять сердечко. Возвращает { likes, likesDay, liked }. */
export async function toggleLike(id) {
  const liked = isLiked(id);
  const res = await request(`gallery/${encodeURIComponent(id)}/like`, { method: liked ? 'DELETE' : 'POST', headers: { 'X-Voter': voter() } });
  const next = likedIds().filter((x) => x !== id);
  if (res.liked) next.push(id);
  try {
    localStorage.setItem(LIKED_STORAGE, JSON.stringify(next));
  } catch {
    /* без сохранения */
  }
  return res;
}

// ---------- рекорды «Поймай мандарин» ----------

export const scoresDb = {
  top: () => request('scores'),
  add: (name, score) => request('scores', { method: 'POST', body: { name, score } }),
};
