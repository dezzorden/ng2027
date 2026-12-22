import { createElement, useEffect, useState } from 'react';

const base = import.meta.env.BASE_URL.slice(0, -1);
const read = () => window.location.pathname.slice(base.length).replace(/\/+$/, '') || '/';
const href = (path) => path === '/' ? base : base + path;

export function useRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => {
      const { hash, pathname, search } = window.location;
      const path = hash.startsWith('#/') ? hash.slice(1).replace(/\/+$/, '') || '/' : read();
      if (pathname !== href(path) || hash.startsWith('#/')) {
        window.history.replaceState(window.history.state, '', href(path) + search);
      }
      setRoute(path);
      window.scrollTo(0, 0);
    };
    onChange();
    window.addEventListener('popstate', onChange);
    return () => window.removeEventListener('popstate', onChange);
  }, []);
  return route;
}

export function RouteLink({ to, ...props }) {
  const onClick = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || (props.target && props.target !== '_self')) return;
    event.preventDefault();
    navigate(to);
  };
  return createElement('a', { ...props, href: href(to), onClick });
}

// Страница загрузки не показывается в меню — открывается только по этой ссылке.
export const UPLOAD_PATH = '/zagruzka-kartinok-ded-moroz';

// Ярмарка WebTech — пасхалка, открывается ёлочкой в шапке или миниатюрой на фоне.
export const FAIR_PATH = '/fair';
export const SNOWFALL_PATH = '/snowfall';

export function navigate(path) {
  const url = href(path);
  if (window.location.pathname === url && !window.location.search && !window.location.hash) return;
  window.history.pushState(null, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
