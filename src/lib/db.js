// Небольшая обёртка над IndexedDB (без зависимостей).
// Хранилища:
//   pages   — загруженные SVG-картинки для раскрашивания
//   gallery — сохранённые раскрашенные работы
//   tracks  — загруженные музыкальные файлы

const DB_NAME = 'ny-coloring';
const DB_VERSION = 1;
const STORES = ['pages', 'gallery', 'tracks'];

let dbPromise = null;

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        STORES.forEach((name) => {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name, { keyPath: 'id' });
          }
        });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function run(store, mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = action(tx.objectStore(store));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function makeStore(name) {
  const notify = () => window.dispatchEvent(new Event(`${name}-changed`));
  return {
    all: async () => {
      const list = await run(name, 'readonly', (s) => s.getAll());
      return list.sort((a, b) => b.createdAt - a.createdAt);
    },
    get: (id) => run(name, 'readonly', (s) => s.get(id)),
    put: async (item) => {
      await run(name, 'readwrite', (s) => s.put(item));
      notify();
    },
    remove: async (id) => {
      await run(name, 'readwrite', (s) => s.delete(id));
      notify();
    },
    event: `${name}-changed`,
  };
}

export const pagesDb = makeStore('pages');
export const galleryDb = makeStore('gallery');
export const tracksDb = makeStore('tracks');

export const uid = () =>
  (crypto.randomUUID && crypto.randomUUID()) ||
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
