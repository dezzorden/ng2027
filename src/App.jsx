import { useEffect, useRef } from 'react';
import { FAIR_PATH, SNOWFALL_PATH, UPLOAD_PATH, navigate, useRoute } from './lib/router.js';
import { useBlinkClock } from './lib/blink.js';
import Header from './components/Header.jsx';
import Snow from './components/Snow.jsx';
import MusicPlayer from './components/MusicPlayer.jsx';
import Toasts from './components/Toasts.jsx';
import Fireworks from './components/Fireworks.jsx';
import Fair, { FairMini } from './components/Fair.jsx';
import Snowfall from './components/Snowfall.jsx';
import HomePage from './pages/HomePage.jsx';
import ColorPage from './pages/ColorPage.jsx';
import GalleryPage from './pages/GalleryPage.jsx';
import UploadPage from './pages/UploadPage.jsx';
import SnowflakePage from './pages/SnowflakePage.jsx';

export default function App() {
  const route = useRoute();
  useBlinkClock();
  // ярмарка и снегопад — отдельные страницы: под ними ничего не анимируется. Запоминаем, откуда пришли, чтобы туда вернуться.
  const back = useRef('/');
  if (route !== FAIR_PATH && route !== SNOWFALL_PATH) back.current = route;
  const goBack = () => navigate(back.current);
  useEffect(() => {
    const open = () => navigate(FAIR_PATH);
    window.addEventListener('open-fair', open);
    return () => window.removeEventListener('open-fair', open);
  }, []);

  let page;
  const fullscreen = route === FAIR_PATH || route === SNOWFALL_PATH;
  const editColorMatch = route.match(/^\/gallery\/coloring\/([^/]+)\/edit$/);
  const colorMatch = route.match(/^\/color\/(.+)$/);
  const galleryMatch = route.match(/^\/gallery(?:\/(\w+))?$/);
  const snowMatch = route.match(/^\/snowflake(?:\/(.+))?$/);
  if (route === FAIR_PATH) {
    page = <Fair onClose={goBack} />;
  } else if (route === SNOWFALL_PATH) {
    page = <Snowfall onClose={goBack} />;
  } else if (editColorMatch) {
    const editId = decodeURIComponent(editColorMatch[1]);
    page = <ColorPage key={`edit-${editId}`} editId={editId} />;
  } else if (colorMatch) {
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

  // Одна разметка на все страницы: плеер всегда на одном месте и не пересоздаётся,
  // поэтому музыка не прерывается при переходах (в том числе на ярмарку и в снегопад).
  return (
    <div className={`app${fullscreen ? ' on-fair' : ''}`}>
      {fullscreen ? (
        page
      ) : (
        <>
          <Snow />
          <FairMini />
          <Header route={route} />
          <main className="main">{page}</main>
        </>
      )}
      <MusicPlayer />
      <Toasts />
      {!fullscreen && <Fireworks />}
    </div>
  );
}
