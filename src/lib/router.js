import { useEffect, useState } from 'react';

// Минимальный hash-роутер: работает без настройки сервера и при открытии собранного index.html
const read = () => window.location.hash.replace(/^#/, '') || '/';

export function useRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

// Страница загрузки не показывается в меню — открывается только по этой ссылке.
export const UPLOAD_PATH = '/zagruzka-kartinok-ded-moroz';

export function navigate(path) {
  window.location.hash = path;
}
