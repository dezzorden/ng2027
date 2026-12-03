import { useEffect, useState } from 'react';
import { UPLOAD_PATH, useRoute } from './lib/router.js';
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
  const [fair, setFair] = useState(false);
  useEffect(() => {
    const open = () => setFair(true);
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
      {fair && <Fair onClose={() => setFair(false)} />}
    </div>
  );
}
