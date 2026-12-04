// Сервер новогодней раскраски: раздаёт собранный сайт (dist/) и хранит общие данные,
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
const DIST_DIR = path.join(ROOT, 'dist');

const LIMITS = {
  json: 6 * 1024 * 1024, // загруженные SVG до 5 МБ + запас
  gallerySvg: 1.5 * 1024 * 1024,
  audio: 30 * 1024 * 1024,
  title: 80,
};
const RATE = { windowMs: 10 * 60 * 1000, max: 40 }; // сохранений в галерею с одного IP

// ---------- хранилище: JSON-файл на запись, всё держим в памяти ----------

const STORES = ['gallery', 'pages', 'tracks'];
const mem = Object.fromEntries(STORES.map((s) => [s, new Map()]));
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
}

async function remove(store, id) {
  mem[store].delete(id);
  await fsp.rm(path.join(storeDir(store), `${id}.json`), { force: true });
  if (store === 'tracks') await fsp.rm(path.join(storeDir(store), `${id}.bin`), { force: true });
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
    if (c.pts.length < 3 || c.pts.length > 3000) return null;
    if (!c.pts.every((p) => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]))) return null;
    clean.push({ id: c.id, pts: c.pts });
  }
  return { cuts: clean, paper, bg, rays };
}

function cleanGalleryItem(body) {
  const kind = body.kind === 'snowflake' ? 'snowflake' : 'coloring';
  const svg = String(body.svg || '');
  if (!/^\s*<svg[\s>]/i.test(svg) || svg.length > LIMITS.gallerySvg) return null;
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

const hits = new Map();
function rateLimited(req) {
  const fwd = TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = fwd || req.socket.remoteAddress || '?';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE.windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE.max;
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
const publicItem = ({ ownerHash, ...item }) => item;
const isOwner = (req, item) => {
  const token = String(req.headers['x-owner-token'] || '');
  return Boolean(token && item.ownerHash) && crypto.timingSafeEqual(sha256(token), Buffer.from(item.ownerHash, 'hex'));
};

const trackMeta = ({ id, title, type, createdAt }) => ({ id, title, type, createdAt, url: `api/tracks/${id}/file` });

async function api(req, res, parts) {
  const [store, id, sub] = parts;
  const method = req.method;

  if (store === 'admin' && id === 'check' && method === 'GET') {
    return isAdmin(req) ? send(res, 200, { ok: true }) : fail(res, 403, 'Неверный ключ');
  }
  if (!STORES.includes(store)) return fail(res, 404, 'Не найдено');
  if (id && !isId(id)) return fail(res, 404, 'Не найдено');

  // чтение — для всех
  if (method === 'GET') {
    if (!id) return send(res, 200, list(store).map(store === 'tracks' ? trackMeta : publicItem));
    const item = mem[store].get(id);
    if (!item) return fail(res, 404, 'Не найдено');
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
    const item = mem.gallery.get(id);
    if (!item) return fail(res, 404, 'Не найдено');
    if (!isAdmin(req) && !isOwner(req, item)) return fail(res, 403, 'Удалить можно только свою работу');
    await remove('gallery', id);
    return send(res, 200, { ok: true });
  }

  // всё остальное — только администратор
  if (!isAdmin(req)) return fail(res, 403, 'Нужен ключ администратора');

  if (store === 'gallery' && method === 'DELETE' && !id) {
    const ids = [...mem.gallery.keys()];
    for (const gid of ids) await remove('gallery', gid);
    return send(res, 200, { ok: true, removed: ids.length });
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
  if (!file.startsWith(DIST_DIR)) return fail(res, 403, 'Нельзя');
  let stat = await fsp.stat(file).catch(() => null);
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
      if (url.pathname.startsWith('/api/')) {
        // сайт с другого адреса (GitHub Pages) — только из списка CORS_ORIGIN
        const origin = String(req.headers.origin || '');
        if (origin && CORS_ORIGINS.includes(origin)) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Vary', 'Origin');
          if (req.method === 'OPTIONS') {
            res.writeHead(204, {
              'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
              'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key, X-Owner-Token, X-Title',
              'Access-Control-Max-Age': '86400',
            });
            return res.end();
          }
        }
        return await api(req, res, url.pathname.slice(5).split('/').filter(Boolean));
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Метод не поддерживается');
      return await staticFile(req, res, url.pathname);
    } catch (e) {
      if (!e.status) console.error(e);
      if (!res.headersSent) fail(res, e.status || 500, e.status ? e.message : 'Ошибка сервера');
    }
  })
  .listen(PORT, () => {
    console.log(`Новогодняя раскраска: http://localhost:${PORT}`);
    console.log(`Данные: ${DATA_DIR}`);
    console.log(`Работ в галерее: ${mem.gallery.size}, картинок: ${mem.pages.size}, треков: ${mem.tracks.size}`);
    if (!process.env.ADMIN_KEY) console.log('Ключ администратора: постоянный (задан в коде отпечатком)');
    if (CORS_ORIGINS.length) console.log(`API открыт для: ${CORS_ORIGINS.join(', ')}`);
  });
