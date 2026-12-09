import { useSyncExternalStore } from 'react';
import { toast } from '../components/Toasts.jsx';
import { secretSound } from './sfx.js';

// Альбом секретов: пасхалки сайта. Найденные помнит браузер; за все — корона для «моего слоника».

export const SECRETS = [
  { id: 'logo-tree', icon: '🎄', title: 'Ёлочка в шапке', hint: 'Что-то маленькое и зелёное в шапке сайта…' },
  { id: 'train', icon: '🚂', title: 'Паровозик', hint: 'Внизу главной страницы кто-то ездит по сугробам' },
  { id: 'finale', icon: '🎆', title: 'Большой салют', hint: 'На ярмарке очень быстро понажимай на небо' },
  { id: 'ufo', icon: '🛸', title: 'Похищение', hint: 'На небе ярмарки есть звёздочка, которая не похожа на другие' },
  { id: 'ufo-gift', icon: '👽', title: 'Подарок с другой планеты', hint: 'Тот, кто прилетал, кое-что оставил на снегу' },
  { id: 'feed-walker', icon: '🍪', title: 'Угостить прохожего', hint: 'Купи что-нибудь и отдай тому, кто идёт мимо' },
  { id: 'dance', icon: '💃', title: 'Танцы на ярмарке', hint: 'Слоники у ларьков любят музыку' },
  { id: 'tir', icon: '🎯', title: 'Меткий стрелок', hint: 'Выиграй приз в тире (меню мини-игр — на луне)' },
  { id: 'gift-hunt', icon: '🎁', title: 'Все подарки найдены', hint: 'Мини-игра «Найди подарки» на ярмарке' },
  { id: 'snow-moon', icon: '🌙', title: 'Лунная музыка', hint: 'В «Моём снегопаде» на небе кое-что звенит' },
  { id: 'sleigh', icon: '🛷', title: 'Подарок с саней', hint: 'В «Моём снегопаде» иногда пролетают сани' },
  { id: 'letter', icon: '✉️', title: 'Письмо Деду Морозу', hint: 'В «Моём снегопаде» есть почтовый ящик' },
  { id: 'family', fresh: true, icon: '💕', title: 'Привет от семьи', hint: 'За колесом обозрения кто-то обнимается — помаши им' },
  { id: 'my-walker', fresh: true, icon: '🐘', title: 'Твой слоник на ярмарке', hint: 'Наряди своего слоника и найди его среди прохожих' },
  { id: 'mandarin', fresh: true, icon: '🍊', title: 'Мандариновый мастер', hint: 'Набери 50 очков в «Поймай мандарин» (меню на луне)' },
  { id: 'like', fresh: true, icon: '❤️', title: 'Доброе сердце', hint: 'Поставь сердечко чужой работе в галерее' },
  { id: 'sticker', fresh: true, icon: '⭐', title: 'Наклейщик', hint: 'В раскраске есть инструмент поинтереснее заливки' },
  { id: 'postcard', fresh: true, icon: '💌', title: 'Открытка коллеге', hint: 'Сделай из раскраски или снежинки открытку и скачай её' },
];

// первые 12 секретов — кто нашёл их все до обновления, тот корону уже получил и не теряет её
const FIRST = ['logo-tree', 'train', 'finale', 'ufo', 'ufo-gift', 'feed-walker', 'dance', 'tir', 'gift-hunt', 'snow-moon', 'sleigh', 'letter'];
const CROWN_KEY = 'crown-earned';

const KEY = 'secrets-found';
export const SECRETS_DONE = 'secrets-done';
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
};

let found = read();
if (FIRST.every((id) => found.includes(id))) localStorage.setItem(CROWN_KEY, '1');
const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const allFound = (list = found) => SECRETS.every((s) => list.includes(s.id));
/** Корона у слоника: однажды заработанная остаётся навсегда. */
export const hasCrown = () => localStorage.getItem(CROWN_KEY) === '1' || allFound();

/** Отметить секрет найденным (повторно — ничего не происходит). */
export function unlock(id) {
  if (found.includes(id) || !SECRETS.some((s) => s.id === id)) return;
  found = [...found, id];
  localStorage.setItem(KEY, JSON.stringify(found));
  listeners.forEach((fn) => fn());
  const s = SECRETS.find((x) => x.id === id);
  secretSound();
  toast(`🗝 Секрет найден: ${s.icon} ${s.title} (${found.length}/${SECRETS.length})`);
  // последний секрет — большое окно с короной (не исчезает само, его закрывают)
  if (allFound()) localStorage.setItem(CROWN_KEY, '1');
  if (allFound()) setTimeout(() => window.dispatchEvent(new Event(SECRETS_DONE)), 1800);
}

/** Список найденных id. */
export const useSecrets = () => useSyncExternalStore(subscribe, () => found);
