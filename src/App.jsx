import { useRoute } from './lib/router.js';
import Header from './components/Header.jsx';
import Snow from './components/Snow.jsx';
import MusicPlayer from './components/MusicPlayer.jsx';
import Toasts from './components/Toasts.jsx';
import HomePage from './pages/HomePage.jsx';
import ColorPage from './pages/ColorPage.jsx';
import GalleryPage from './pages/GalleryPage.jsx';
import UploadPage from './pages/UploadPage.jsx';

export default function App() {
  const route = useRoute();

  let page;
  const colorMatch = route.match(/^\/color\/(.+)$/);
  if (colorMatch) {
    const id = decodeURIComponent(colorMatch[1]);
    page = <ColorPage key={id} pageId={id} />;
  } else if (route === '/gallery') {
    page = <GalleryPage />;
  } else if (route === '/upload') {
    page = <UploadPage />;
  } else {
    page = <HomePage />;
  }

  return (
    <div className="app">
      <Snow />
      <Header route={route} />
      <main className="main">{page}</main>
      {/* Плеер вне страниц — музыка не прерывается при переходах */}
      <MusicPlayer />
      <Toasts />
    </div>
  );
}
