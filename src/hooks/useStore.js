import { useEffect, useState } from 'react';
import { galleryDb, getAdminKey, pagesDb } from '../lib/db.js';
import { SAMPLE_PAGES } from '../samples/index.js';

const REFRESH_MS = 30 * 1000;

/**
 * Подписка на хранилище на сервере: перечитывает список после своих изменений,
 * раз в 30 секунд и при возвращении на вкладку — так видны новые работы других посетителей.
 */
function useDbList(store, transform = (x) => x) {
  const [items, setItems] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      store
        .all()
        .then((list) => alive && setItems(transform(list)))
        .catch((err) => {
          console.error(err);
          if (alive) setItems(transform([]));
        });
    load();
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), REFRESH_MS);
    window.addEventListener(store.event, load);
    window.addEventListener('focus', load);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener(store.event, load);
      window.removeEventListener('focus', load);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);
  return items;
}

const withSamples = (list) => [...SAMPLE_PAGES, ...list];

/** Все картинки для раскрашивания: встроенные + загруженные. null — пока грузится. */
export const usePages = () => useDbList(pagesDb, withSamples);

/** Сохранённые работы, новые первыми. */
export const useGallery = () => useDbList(galleryDb);

/** Вошёл ли в этом браузере администратор (ключ сохранён). */
export function useIsAdmin() {
  const [admin, setAdmin] = useState(() => Boolean(getAdminKey()));
  useEffect(() => {
    const update = () => setAdmin(Boolean(getAdminKey()));
    window.addEventListener('admin-changed', update);
    return () => window.removeEventListener('admin-changed', update);
  }, []);
  return admin;
}
