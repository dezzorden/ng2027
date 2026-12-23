// Сервер новогодней раскраски: раздаёт собранный сайт (dist/snowflakes/) и хранит общие данные,
// чтобы все посетители видели работы друг друга. Без зависимостей — только модули Node.js.
//
//   PORT       — порт (по умолчанию 3000)
//   DATA_DIR   — папка с данными (по умолчанию ./data)
//   ADMIN_KEY  — ключ администратора; если не задан, действует постоянный ключ (его SHA-256 — ниже в коде)
//   CORS_ORIGIN — сайты, которым можно обращаться к API с другого адреса, через запятую
//                 (например https://user.github.io — для сайта на GitHub Pages)
//   TRUST_PROXY — 1, если сервер стоит за nginx/Caddy: IP посетителя берётся из X-Forwarded-For
//
// Хранилища:
//   gallery — работы посетителей (раскраски и снежинки): добавлять может любой,
//             удалять — автор (по токену, выданному при сохранении) или админ
//   pages   — загруженные SVG-картинки для раскрашивания: только админ
//   tracks  — загруженная музыка: только админ
//   scores  — рекорды мини-игры «Поймай мандарин»: лучший результат на каждое имя
//
// Сердечки работ: POST/DELETE /api/gallery/<id>/like с заголовком X-Voter (случайный токен браузера).
// В работе хранятся отпечатки голосовавших и время голоса — наружу отдаются только числа.

import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 3000;
const CORS_ORIGINS = String(process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const SITE_PATH = '/snowflakes';
const DIST_DIR = path.join(ROOT, 'dist', SITE_PATH);

const LIMITS = {
  json: 6 * 1024 * 1024, // загруженные SVG до 5 МБ + запас
  gallerySvg: 1.5 * 1024 * 1024,
  audio: 30 * 1024 * 1024,
  title: 80,
};
const RATE = { windowMs: 10 * 60 * 1000, max: 40 }; // сохранений в галерею с одного IP
const LIKE_RATE = { windowMs: 10 * 60 * 1000, max: 200 }; // сердечек с одного IP
const SCORE_RATE = { windowMs: 10 * 60 * 1000, max: 30 }; // рекордов с одного IP
const SCORES = { show: 50, max: 9999, name: 20 };
const DAY = 24 * 60 * 60 * 1000;

// ---------- хранилище: JSON-файл на запись, всё держим в памяти ----------

const STORES = ['gallery', 'pages', 'tracks', 'scores'];
const mem = Object.fromEntries(STORES.map((s) => [s, new Map()]));
let scoreTable;
const storeDir = (s) => path.join(DATA_DIR, s);
const isId = (id) => typeof id === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(id);

async function loadStores() {
  for (const s of STORES) {
    await fsp.mkdir(storeDir(s), { recursive: true });
    for (const f of await fsp.readdir(storeDir(s))) {
      if (!f.endsWith('.json')) continue;
      try {
        const item = JSON.parse(await fsp.readFile(path.join(storeDir(s), f), 'utf8'));
        if (isId(item.id)) mem[s].set(item.id, item);
      } catch (e) {
        console.error(`Не удалось прочитать ${s}/${f}:`, e.message);
      }
    }
  }
}

async function save(store, item) {
  const file = path.join(storeDir(store), `${item.id}.json`);
  await fsp.writeFile(`${file}.tmp`, JSON.stringify(item));
  await fsp.rename(`${file}.tmp`, file);
  mem[store].set(item.id, item);
  if (store === 'scores') scoreTable = undefined;
}

async function remove(store, id) {
  mem[store].delete(id);
  if (store === 'scores') scoreTable = undefined;
  await fsp.rm(path.join(storeDir(store), `${id}.json`), { force: true });
  if (store === 'tracks') await fsp.rm(path.join(storeDir(store), `${id}.bin`), { force: true });
}

// Изменения одной работы или одного рекорда идут по очереди.
const writes = new Map();
async function withWrite(store, id, write) {
  const key = `${store}:${id}`;
  const previous = writes.get(key) ?? Promise.resolve();
  const pending = previous.catch(() => {}).then(write);
  writes.set(key, pending);
  try {
    return await pending;
  } finally {
    if (writes.get(key) === pending) writes.delete(key);
  }
}

const list = (store) => [...mem[store].values()].sort((a, b) => b.createdAt - a.createdAt);

// ---------- ключ администратора ----------

// Постоянный ключ одинаков на любом сервере. В коде (он публичный) лежит только его отпечаток SHA-256,
// сам ключ по нему не восстановить. Переменная ADMIN_KEY, если задана, заменяет его.
const DEFAULT_ADMIN_KEY_SHA256 = '504c731c1d4ddb63bbb2eab26154fd45023c68eddd237e51ff38186445821214';
const sha256 = (s) => crypto.createHash('sha256').update(s).digest();
const ADMIN_HASH = process.env.ADMIN_KEY ? sha256(process.env.ADMIN_KEY) : Buffer.from(DEFAULT_ADMIN_KEY_SHA256, 'hex');

const isAdmin = (req) => {
  const given = String(req.headers['x-admin-key'] || '');
  return given !== '' && crypto.timingSafeEqual(sha256(given), ADMIN_HASH);
};

// ---------- проверка данных ----------

const HEX = /^#[0-9a-fA-F]{6}$/;
const cleanTitle = (t, fallback) => String(t || '').trim().slice(0, LIMITS.title) || fallback;
const isNum = (n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1000;

function cleanSnowflake(sf) {
  if (!sf || typeof sf !== 'object') return null;
  const { cuts, paper, bg, rays } = sf;
  if (!HEX.test(paper) || !HEX.test(bg) || ![4, 5, 6, 8].includes(rays)) return null;
  if (!Array.isArray(cuts) || cuts.length > 300) return null;
  const clean = [];
  for (const c of cuts) {
    if (!c || typeof c.id !== 'string' || c.id.length > 40 || !Array.isArray(c.pts)) return null;
    if (c.open !== undefined && typeof c.open !== 'boolean') return null;
    if (c.pts.length < (c.open ? 2 : 3) || c.pts.length > 3000) return null;
    if (!c.pts.every((p) => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]))) return null;
    clean.push({ id: c.id, pts: c.pts, ...(c.open ? { open: true } : {}) });
  }
  return { cuts: clean, paper, bg, rays };
}

const isGallerySvg = (svg) => /^\s*<svg[\s>]/i.test(svg) && svg.length <= LIMITS.gallerySvg;

function cleanGalleryItem(body) {
  const kind = body.kind === 'snowflake' ? 'snowflake' : 'coloring';
  const svg = String(body.svg || '');
  if (!isGallerySvg(svg)) return null;
  const item = {
    id: crypto.randomUUID(),
    kind,
    title: cleanTitle(body.title, kind === 'snowflake' ? 'Снежинка' : 'Рисунок'),
    svg,
    pageTitle: cleanTitle(body.pageTitle, ''),
    createdAt: Date.now(),
  };
  if (kind === 'snowflake') {
    item.snowflake = cleanSnowflake(body.snowflake);
    if (!item.snowflake) return null;
  } else if (body.pageId) {
    item.pageId = String(body.pageId).slice(0, 80);
  }
  return item;
}

// ---------- HTTP ----------

const hitsBy = new Map();
function rateLimited(req, rate = RATE, kind = 'save') {
  const fwd = TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = `${kind}:${fwd || req.socket.remoteAddress || '?'}`;
  const now = Date.now();
  const recent = (hitsBy.get(ip) || []).filter((t) => now - t < rate.windowMs);
  recent.push(now);
  hitsBy.set(ip, recent);
  return recent.length > rate.max;
}

function send(res, status, data, headers = {}) {
  const body = typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': typeof data === 'object' && !Buffer.isBuffer(data) ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(body);
}
const fail = (res, status, message) => send(res, status, { error: message });

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error('Файл слишком большой'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
const readJson = async (req) => {
  try {
    return JSON.parse((await readBody(req, LIMITS.json)).toString('utf8'));
  } catch (e) {
    throw Object.assign(e, { status: e.status || 400 });
  }
};

// У работы хранится только отпечаток токена автора; наружу он не отдаётся.
// Голоса тоже не отдаются: только сколько всего сердечек и сколько за последние сутки («Работа дня»).
const publicItem = ({ ownerHash, votes, ...item }) => {
  if (!votes) return item;
  const now = Date.now();
  const all = Object.values(votes);
  return { ...item, likes: all.length, likesDay: all.filter((t) => now - t < DAY).length };
};
function galleryPage(params) {
  const size = [12, 24, 36].includes(Number(params.get('size'))) ? Number(params.get('size')) : 12;
  const sort = params.get('sort');
  const kind = params.get('kind');
  const summaries = list('gallery').map((work) => {
    const { svg, snowflake, ...item } = publicItem(work);
    return { ...item, kind: item.kind || 'coloring', snowflake: snowflake ? { bg: snowflake.bg } : undefined };
  });
  const counts = { all: summaries.length, coloring: 0, snowflake: 0 };
  const daily = {};
  for (const item of summaries) {
    counts[item.kind] = (counts[item.kind] ?? 0) + 1;
    if ((item.likesDay ?? 0) > (daily[item.kind]?.likesDay ?? 0)) daily[item.kind] = item;
  }

  const ranked = [...summaries].sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0));
  const topIds = (works) => works.slice(0, 3).filter((item) => item.likes > 0).map((item) => item.id);
  const popular = topIds(ranked);
  const popularByKind = {
    coloring: topIds(ranked.filter((item) => item.kind === 'coloring')),
    snowflake: topIds(ranked.filter((item) => item.kind === 'snowflake')),
  };
  let ordered = summaries;
  if (sort === 'oldest') ordered = [...summaries].reverse();
  if (sort === 'likes') ordered = ranked;
  if (sort === 'fewest-likes') ordered = [...summaries].sort((a, b) => (a.likes ?? 0) - (b.likes ?? 0));

  const filtered = kind ? ordered.filter((item) => item.kind === kind) : ordered;
  const total = filtered.length;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const requested = Math.trunc(Number(params.get('page'))) || 1;
  const anchor = params.get('anchor');
  const anchorIndex = anchor ? filtered.findIndex((item) => item.id === anchor) : -1;
  const page = anchorIndex >= 0 ? Math.floor(anchorIndex / size) + 1 : Math.max(1, Math.min(requested, pageCount));
  const start = (page - 1) * size;
  return {
    items: filtered.slice(start, start + size), counts, total, page, pageCount, daily, popular, popularByKind,
    previousId: filtered[start - 1]?.id,
    nextId: filtered[start + size]?.id,
  };
}

const cleanName = (n) => String(n || '').normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, SCORES.name).trim() || 'Слоник';
const scoreNameKey = (name) => cleanName(name).toLowerCase();
const compareScores = (a, b) => b.score - a.score || a.createdAt - b.createdAt;

function leaderboard() {
  if (scoreTable) return scoreTable;
  const byName = new Map();
  for (const item of mem.scores.values()) {
    const key = scoreNameKey(item.name);
    const previous = byName.get(key);
    if (!previous || compareScores(item, previous) < 0) byName.set(key, item);
  }
  scoreTable = { byName, ranked: [...byName.values()].sort(compareScores) };
  return scoreTable;
}
const isOwner = (req, item) => {
  const token = String(req.headers['x-owner-token'] || '');
  return Boolean(token && item.ownerHash) && crypto.timingSafeEqual(sha256(token), Buffer.from(item.ownerHash, 'hex'));
};

const trackMeta = ({ id, title, type, createdAt }) => ({ id, title, type, createdAt, url: `api/tracks/${id}/file` });

async function api(req, res, parts, params) {
  const [store, id, sub] = parts;
  const method = req.method;

  if (store === 'admin' && id === 'check' && method === 'GET') {
    return isAdmin(req) ? send(res, 200, { ok: true }) : fail(res, 403, 'Неверный ключ');
  }
  if (!STORES.includes(store)) return fail(res, 404, 'Не найдено');
  if (id && !isId(id)) return fail(res, 404, 'Не найдено');

  // сердечко работе — любой, один голос с браузера (X-Voter)
  if (store === 'gallery' && id && sub === 'like' && (method === 'POST' || method === 'DELETE')) {
    const voter = String(req.headers['x-voter'] || '');
    if (!/^[a-zA-Z0-9-]{16,64}$/.test(voter)) return fail(res, 400, 'Нет голоса');
    if (rateLimited(req, LIKE_RATE, 'like')) return fail(res, 429, 'Слишком много сердечек, передохни чуть-чуть');
    return withWrite('gallery', id, async () => {
      const item = mem.gallery.get(id);
      if (!item) return fail(res, 404, 'Не найдено');
      const key = sha256(voter).toString('hex').slice(0, 24);
      const votes = { ...(item.votes || {}) };
      if (method === 'POST') votes[key] ??= Date.now();
      else delete votes[key];
      const updated = { ...item, votes };
      await save('gallery', updated);
      const { likes = 0, likesDay = 0 } = publicItem(updated);
      return send(res, 200, { id, likes, likesDay, liked: method === 'POST' });
    });
  }

  if (store === 'gallery' && id && sub === 'edit' && (method === 'GET' || method === 'PUT')) {
    const check = (item) => {
      if (!item || (item.kind && item.kind !== 'coloring')) return fail(res, 404, 'Раскраска не найдена');
      if (!isOwner(req, item)) return fail(res, 403, 'Продолжить раскрашивать можно только свою работу');
      return true;
    };
    const item = mem.gallery.get(id);
    if (!check(item)) return;
    if (method === 'GET') return send(res, 200, publicItem(item));

    if (rateLimited(req)) return fail(res, 429, 'Слишком много сохранений, попробуй чуть позже');
    const body = await readJson(req);
    const svg = String(body?.svg || '');
    if (!isGallerySvg(svg)) return fail(res, 400, 'Неверные данные работы');
    return withWrite('gallery', id, async () => {
      const current = mem.gallery.get(id);
      if (!check(current)) return;
      const updated = { ...current, title: cleanTitle(body.title, current.title), svg,
        updatedAt: Math.max(Date.now(), (current.updatedAt || 0) + 1) };
      await save('gallery', updated);
      return send(res, 200, publicItem(updated));
    });
  }

  // рекорд в «Поймай мандарин» — любой
  if (store === 'scores' && method === 'POST' && !id) {
    if (rateLimited(req, SCORE_RATE, 'score')) return fail(res, 429, 'Слишком много попыток, попробуй чуть позже');
    const body = await readJson(req);
    const score = Number(body.score);
    if (!Number.isInteger(score) || score < 1 || score > SCORES.max) return fail(res, 400, 'Неверный счёт');
    const name = cleanName(body.name);
    const key = scoreNameKey(name);
    return withWrite('scores', key, async () => {
      const previous = leaderboard().byName.get(key);
      const improved = !previous || score > previous.score;
      const item = improved
        ? { id: previous?.id ?? crypto.randomUUID(), name: previous?.name ?? name, score, createdAt: Date.now() }
        : previous;
      if (improved) await save('scores', item);

      const { ranked } = leaderboard();
      const place = ranked.findIndex((entry) => entry.id === item.id) + 1;
      return send(res, previous ? 200 : 201, { ...item, place, total: ranked.length, top: ranked.slice(0, SCORES.show) });
    });
  }
  if (store === 'scores' && method === 'GET' && !id) return send(res, 200, leaderboard().ranked.slice(0, SCORES.show));

  // чтение — для всех
  if (method === 'GET') {
    if (store === 'gallery' && !id && params.has('page')) return send(res, 200, galleryPage(params));
    if (!id) return send(res, 200, list(store).map(store === 'tracks' ? trackMeta : publicItem));
    const item = mem[store].get(id);
    if (!item) return fail(res, 404, 'Не найдено');
    if (store === 'gallery' && sub === 'preview') {
      return send(res, 200, { svg: item.svg }, { 'Cache-Control': 'private, max-age=300' });
    }
    if (store === 'tracks' && sub === 'file') {
      const file = path.join(storeDir(store), `${id}.bin`);
      res.writeHead(200, { 'Content-Type': item.type || 'audio/mpeg', 'Cache-Control': 'public, max-age=31536000, immutable' });
      return fs.createReadStream(file).pipe(res);
    }
    return send(res, 200, store === 'tracks' ? trackMeta(item) : publicItem(item));
  }

  // новая работа в галерею — для всех
  if (store === 'gallery' && method === 'POST' && !id) {
    if (rateLimited(req)) return fail(res, 429, 'Слишком много сохранений, попробуй чуть позже');
    const item = cleanGalleryItem(await readJson(req));
    if (!item) return fail(res, 400, 'Неверные данные работы');
    // токен знает только браузер автора — с ним можно удалить свою работу
    const ownerToken = crypto.randomBytes(18).toString('base64url');
    item.ownerHash = sha256(ownerToken).toString('hex');
    await save('gallery', item);
    return send(res, 201, { ...publicItem(item), ownerToken });
  }

  // удалить работу из галереи — автор или админ
  if (store === 'gallery' && method === 'DELETE' && id) {
    return withWrite('gallery', id, async () => {
      const item = mem.gallery.get(id);
      if (!item) return fail(res, 404, 'Не найдено');
      if (!isAdmin(req) && !isOwner(req, item)) return fail(res, 403, 'Удалить можно только свою работу');
      await remove('gallery', id);
      return send(res, 200, { ok: true });
    });
  }

  // всё остальное — только администратор
  if (!isAdmin(req)) return fail(res, 403, 'Нужен ключ администратора');

  if (store === 'gallery' && method === 'DELETE' && !id) {
    const ids = [...mem.gallery.keys()];
    for (const gid of ids) await withWrite('gallery', gid, () => remove('gallery', gid));
    return send(res, 200, { ok: true, removed: ids.length });
  }
  if (store === 'scores' && method === 'DELETE' && id) {
    const item = mem.scores.get(id);
    if (!item) return fail(res, 404, 'Не найдено');
    return withWrite('scores', scoreNameKey(item.name), async () => {
      if (!mem.scores.has(id)) return fail(res, 404, 'Не найдено');
      await remove('scores', id);
      return send(res, 200, { ok: true });
    });
  }
  if (method === 'DELETE' && id) {
    if (!mem[store].has(id)) return fail(res, 404, 'Не найдено');
    await remove(store, id);
    return send(res, 200, { ok: true });
  }
  if (store === 'pages' && method === 'PUT' && id) {
    const body = await readJson(req);
    const svg = String(body.svg || '');
    if (!/^\s*<svg[\s>]/i.test(svg)) return fail(res, 400, 'Это не SVG');
    const old = mem.pages.get(id);
    const item = { id, title: cleanTitle(body.title, 'Картинка'), svg, createdAt: old?.createdAt || Date.now() };
    await save('pages', item);
    return send(res, 200, item);
  }
  if (store === 'tracks' && method === 'POST' && !id) {
    const type = String(req.headers['content-type'] || '');
    if (!type.startsWith('audio/')) return fail(res, 400, 'Это не аудиофайл');
    const data = await readBody(req, LIMITS.audio);
    const item = {
      id: crypto.randomUUID(),
      title: cleanTitle(decodeURIComponent(String(req.headers['x-title'] || '')), 'Трек'),
      type,
      createdAt: Date.now(),
    };
    await fsp.writeFile(path.join(storeDir('tracks'), `${item.id}.bin`), data);
    await save('tracks', item);
    return send(res, 201, trackMeta(item));
  }
  return fail(res, 405, 'Метод не поддерживается');
}

// ---------- статика ----------

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

async function staticFile(req, res, urlPath) {
  let file = path.normalize(path.join(DIST_DIR, decodeURIComponent(urlPath)));
  if (file !== DIST_DIR && !file.startsWith(DIST_DIR + path.sep)) return fail(res, 403, 'Нельзя');
  let stat = await fsp.stat(file).catch(() => null);
  if (!stat && urlPath.startsWith('/assets/')) return fail(res, 404, 'Файл не найден');
  if (!stat || stat.isDirectory()) {
    file = path.join(DIST_DIR, 'index.html');
    stat = await fsp.stat(file).catch(() => null);
    if (!stat) return send(res, 503, 'Сайт ещё не собран: выполните npm run build');
  }
  const hashed = /\/assets\//.test(file);
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  fs.createReadStream(file).pipe(res);
}

// ---------- запуск ----------

await fsp.mkdir(DATA_DIR, { recursive: true });
await loadStores();

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      const underSite = url.pathname === SITE_PATH || url.pathname.startsWith(SITE_PATH + '/');
      const route = underSite ? url.pathname.slice(SITE_PATH.length) || '/' : url.pathname;
      if (route.startsWith('/api/')) {
        // сайт с другого адреса (GitHub Pages) — только из списка CORS_ORIGIN
        const origin = String(req.headers.origin || '');
        if (origin && CORS_ORIGINS.includes(origin)) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Vary', 'Origin');
          if (req.method === 'OPTIONS') {
            res.writeHead(204, {
              'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
              'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key, X-Owner-Token, X-Title, X-Voter',
              'Access-Control-Max-Age': '86400',
            });
            return res.end();
          }
        }
        return await api(req, res, route.slice(5).split('/').filter(Boolean), url.searchParams);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Метод не поддерживается');
      if (url.pathname === '/' || url.pathname === SITE_PATH + '/') {
        res.writeHead(308, { Location: SITE_PATH + url.search });
        return res.end();
      }
      if (!underSite) return fail(res, 404, 'Страница не найдена');
      return await staticFile(req, res, route);
    } catch (e) {
      if (!e.status) console.error(e);
      if (!res.headersSent) fail(res, e.status || 500, e.status ? e.message : 'Ошибка сервера');
    }
  })
  .listen(PORT, () => {
    console.log(`Новогодняя раскраска: http://localhost:${PORT}${SITE_PATH}`);
    console.log(`Данные: ${DATA_DIR}`);
    console.log(`Работ в галерее: ${mem.gallery.size}, картинок: ${mem.pages.size}, треков: ${mem.tracks.size}, рекордов: ${mem.scores.size}`);
    if (!process.env.ADMIN_KEY) console.log('Ключ администратора: постоянный (задан в коде отпечатком)');
    if (CORS_ORIGINS.length) console.log(`API открыт для: ${CORS_ORIGINS.join(', ')}`);
  });
