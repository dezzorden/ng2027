import { useEffect, useRef, useState } from 'react';
import { FAIR_PATH, UPLOAD_PATH, navigate, useRoute } from './lib/router.js';
import { useBlinkClock } from './lib/blink.js';
import Header from './components/Header.jsx';
import Snow from './components/Snow.jsx';
import MusicPlayer from './components/MusicPlayer.jsx';
import Toasts from './components/Toasts.jsx';
import Fireworks from './components/Fireworks.jsx';
import Fair, { FairMini } from './components/Fair.jsx';
import HomePage from './pages/HomePage.jsx';
import ColorPage from './pages/ColorPage.jsx';
import GalleryPage from './pages/GalleryPage.jsx';
import UploadPage from './pages/UploadPage.jsx';
import SnowflakePage from './pages/SnowflakePage.jsx';

const MY_SNOW_KEY = 'my-snowflakes-falling';
const readFlag = () => {
  try {
    return localStorage.getItem(MY_SNOW_KEY) === '1';
  } catch {
    return false;
  }
};

export default function App() {
  const route = useRoute();
  const [mySnow, setMySnow] = useState(readFlag);
  useBlinkClock();
  // ярмарка — отдельная страница: под ней ничего не анимируется. Запоминаем, откуда пришли, чтобы туда вернуться.
  const back = useRef('/');
  if (route !== FAIR_PATH) back.current = route;
  useEffect(() => {
    const open = () => navigate(FAIR_PATH);
    window.addEventListener('open-fair', open);
    return () => window.removeEventListener('open-fair', open);
  }, []);
  const toggleMySnow = () => {
    const next = !mySnow;
    setMySnow(next);
    try {
      localStorage.setItem(MY_SNOW_KEY, next ? '1' : '0');
    } catch {
      /* без сохранения настройки */
    }
  };

  if (route === FAIR_PATH) {
    return (
      <div className="app on-fair">
        <Fair onClose={() => navigate(back.current === FAIR_PATH ? '/' : back.current)} />
        {/* Плеер вне страниц — музыка не прерывается при переходах */}
        <MusicPlayer />
        <Toasts />
      </div>
    );
  }

  let page;
  const colorMatch = route.match(/^\/color\/(.+)$/);
  const galleryMatch = route.match(/^\/gallery(?:\/(\w+))?$/);
  const snowMatch = route.match(/^\/snowflake(?:\/(.+))?$/);
  if (colorMatch) {
    const id = decodeURIComponent(colorMatch[1]);
    page = <ColorPage key={id} pageId={id} />;
  } else if (galleryMatch) {
    page = <GalleryPage tab={galleryMatch[1] || 'all'} />;
  } else if (snowMatch) {
    const id = snowMatch[1] && decodeURIComponent(snowMatch[1]);
    page = <SnowflakePage key={id || 'new'} editId={id} />;
  } else if (route === UPLOAD_PATH) {
    page = <UploadPage />;
  } else {
    page = <HomePage />;
  }

  return (
    <div className="app">
      <Snow mine={mySnow} />
      <FairMini />
      <Header route={route} mySnow={mySnow} onToggleMySnow={toggleMySnow} />
      <main className="main">{page}</main>
      {/* Плеер вне страниц — музыка не прерывается при переходах */}
      <MusicPlayer />
      <Toasts />
      <Fireworks />
    </div>
  );
}
