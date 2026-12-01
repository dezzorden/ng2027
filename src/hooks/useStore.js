import { useEffect, useState } from 'react';
import { galleryDb, pagesDb } from '../lib/db.js';
import { SAMPLE_PAGES } from '../samples/index.js';

/** Подписка на хранилище IndexedDB: перечитывает список при каждом изменении. */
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
    window.addEventListener(store.event, load);
    return () => {
      alive = false;
      window.removeEventListener(store.event, load);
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
