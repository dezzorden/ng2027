import { useCallback, useEffect, useRef, useState } from 'react';
import { JingleSynth } from '../lib/jingleSynth.js';
import { serverUrl, tracksDb } from '../lib/db.js';
import MUSIC from '../config/music.js';

const SYNTH_TRACK = { id: 'synth-jingle', title: 'Jingle Bells', note: 'встроенная мелодия', type: 'synth' };
const CONFIG_TRACKS = MUSIC.map((t) => ({
  ...t,
  type: 'file',
  url: /^(https?:|data:|blob:|\/)/.test(t.src) ? t.src : `${import.meta.env.BASE_URL}${t.src}`,
}));

const OPEN_KEY = 'player-open';

export default function MusicPlayer() {
  const audioRef = useRef(null);
  const synthRef = useRef(null);
  const [userTracks, setUserTracks] = useState([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.6);
  // по умолчанию плеер свёрнут в маленькую таблетку; выбор запоминаем
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(OPEN_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggleOpen = () =>
    setOpen((o) => {
      try {
        localStorage.setItem(OPEN_KEY, o ? '0' : '1');
      } catch {
        /* без сохранения */
      }
      return !o;
    });
  const [error, setError] = useState('');
  const playingRef = useRef(false);
  playingRef.current = playing;

  if (!synthRef.current) synthRef.current = new JingleSynth();

  // треки, загруженные на сервер через страницу загрузки
  useEffect(() => {
    const load = async () => {
      try {
        const list = await tracksDb.all();
        setUserTracks(list.map((t) => ({ id: t.id, title: t.title, type: 'file', url: serverUrl(t.url) })));
      } catch (e) {
        console.error(e);
      }
    };
    load();
    window.addEventListener(tracksDb.event, load);
    return () => window.removeEventListener(tracksDb.event, load);
  }, []);

  const tracks = [SYNTH_TRACK, ...CONFIG_TRACKS, ...userTracks];
  const safeIndex = Math.min(index, tracks.length - 1);
  const track = tracks[safeIndex];

  const stopAll = useCallback(() => {
    synthRef.current.stop();
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.removeAttribute('src');
      a.removeAttribute('data-track');
      a.load();
    }
  }, []);

  const start = useCallback(
    async (t) => {
      setError('');
      try {
        if (t.type === 'synth') {
          synthRef.current.setVolume(volume);
          await synthRef.current.play();
        } else {
          const a = audioRef.current;
          if (a.dataset.track !== t.id) {
            a.src = t.url;
            a.dataset.track = t.id;
          }
          a.volume = volume;
          await a.play();
        }
        setPlaying(true);
      } catch (e) {
        console.error(e);
        setError('Не удалось воспроизвести трек');
        setPlaying(false);
      }
    },
    [volume]
  );

  const pause = useCallback(async () => {
    setPlaying(false);
    if (track.type === 'synth') await synthRef.current.pause();
    else audioRef.current.pause();
  }, [track]);

  const toggle = () => (playing ? pause() : start(track));

  const switchTo = (i) => {
    const next = (i + tracks.length) % tracks.length;
    const wasPlaying = playingRef.current;
    stopAll();
    setIndex(next);
    if (wasPlaying) start(tracks[next]);
    else setPlaying(false);
  };

  // если текущий загруженный трек удалили — вернуться к первому
  useEffect(() => {
    if (index >= tracks.length) {
      stopAll();
      setIndex(0);
      setPlaying(false);
    }
  }, [index, tracks.length, stopAll]);

  useEffect(() => {
    synthRef.current.setVolume(volume);
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => () => synthRef.current.stop(), []);

  return (
    <div className={`player ${open ? '' : 'collapsed'} ${playing ? 'is-playing' : ''}`}>
      <audio ref={audioRef} onEnded={() => switchTo(safeIndex + 1)} preload="none" />
      <button
        className="player-disc"
        onClick={toggleOpen}
        aria-label={open ? 'Свернуть плеер' : 'Развернуть плеер'}
        title={open ? 'Свернуть плеер' : `Музыка: ${track.title}`}
      >
        <span aria-hidden>🎵</span>
      </button>
      {!open && (
        <button className="play-btn" onClick={toggle} aria-label={playing ? 'Пауза' : 'Играть'}>
          {playing ? '❚❚' : '▶'}
        </button>
      )}
      {open && (
        <div className="player-body">
          <div className="player-info">
            <div className="player-title" title={track.title}>{track.title}</div>
            <div className="player-sub">
              {error || track.note || `Трек ${safeIndex + 1} из ${tracks.length}`}
            </div>
            <div className="eq" aria-hidden>
              <i /><i /><i /><i /><i />
            </div>
          </div>
          <div className="player-controls">
            <button className="icon-btn" onClick={() => switchTo(safeIndex - 1)} aria-label="Предыдущий" disabled={tracks.length < 2}>⏮</button>
            <button className="play-btn" onClick={toggle} aria-label={playing ? 'Пауза' : 'Играть'}>
              {playing ? '❚❚' : '▶'}
            </button>
            <button className="icon-btn" onClick={() => switchTo(safeIndex + 1)} aria-label="Следующий" disabled={tracks.length < 2}>⏭</button>
            <input
              className="volume"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Громкость"
            />
            <button className="icon-btn player-hide" onClick={toggleOpen} aria-label="Свернуть плеер" title="Свернуть плеер">›</button>
          </div>
        </div>
      )}
    </div>
  );
}
