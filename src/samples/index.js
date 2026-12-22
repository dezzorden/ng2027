import christmasTreeVector from './assets/christmas-tree-vector.svg';
import winterNightLights from './assets/winter-night-lights.svg';
import giftTower from './assets/gift-tower.svg';
import gingerbreadFriend from './assets/gingerbread-friend.svg';
import frostyOrnament from './assets/frosty-ornament.svg';
import holidayCandle from './assets/holiday-candle.svg';
import snowGlobeVillage from './assets/snow-globe-village.svg';
import gooseWithLights from './assets/goose-with-lights.svg';
import bearInWinterSweater from './assets/bear-in-winter-sweater.svg';
import treeWithWinterFriends from './assets/tree-with-winter-friends.svg';
import fatherFrostPatterns from './assets/father-frost-patterns.svg';
import ornamentsOnFir from './assets/ornaments-on-fir.svg';
import baubleWithRibbons from './assets/bauble-with-ribbons.svg';
import starOnTreeTop from './assets/star-on-tree-top.svg';
import snowmanInLights from './assets/snowman-in-lights.svg';
import scarfWithFirTrees from './assets/scarf-with-fir-trees.svg';
import pyramidOfHolidayGifts from './assets/pyramid-of-holiday-gifts.svg';
import ornamentsOnStrings from './assets/ornaments-on-strings.svg';
import gingerbreadBauble from './assets/gingerbread-bauble.svg';
import winterCottageMitten from './assets/winter-cottage-mitten.svg';
import frostFlowerBauble from './assets/frost-flower-bauble.svg';
import treeInSnowGlobe from './assets/tree-in-snow-globe.svg';
import winterFlowerMandala from './assets/winter-flower-mandala.svg';
import laceChristmasStocking from './assets/lace-christmas-stocking.svg';
import candleInWinterPatterns from './assets/candle-in-winter-patterns.svg';
import stainedGlassChristmasTree from './assets/stained-glass-christmas-tree.svg';
import christmasTreeWithPatterns from './assets/christmas-tree-with-patterns.svg';
import lacyChristmasTree from './assets/lacy-christmas-tree.svg';
import ornateFatherFrost from './assets/ornate-father-frost.svg';
import christmasEveByTheFire from './assets/christmas-eve-by-the-fire.svg';
import festiveHotCocoa from './assets/festive-hot-cocoa.svg';
import heartPattern from './assets/heart-pattern.svg';
import winterBirds from './assets/winter-birds.svg';
import christmasTreeMandala from './assets/christmas-tree-mandala.svg';
import baubleWithSnowLace from './assets/bauble-with-snow-lace.svg';
import mittensFullOfSurprises from './assets/mittens-full-of-surprises.svg';
import threeCandlesAndHolly from './assets/three-candles-and-holly.svg';
import baubleElephantInFurCoat from './assets/bauble-elephant-in-fur-coat.svg';
import baubleElephantInSantaHat from './assets/bauble-elephant-in-santa-hat.svg';
import minionsDecoratingTree from './assets/minions-decorating-tree.svg';
import baubleElephantAndFir from './assets/bauble-elephant-and-fir.svg';

// Встроенные картинки-примеры. Каждая фигура с белой заливкой — отдельная область для раскраски.
// Чтобы добавить встроенную картинку, импортируй SVG и добавь запись в SAMPLE_PAGES.
// Поле theme выбирает полку из SHELVES в HomePage.jsx.
// Загрузка через сайт добавляет картинки в отдельный список.

const S = 'fill="#ffffff" stroke="#1f2d3d" stroke-width="3" stroke-linejoin="round"';
const LOCK = 'fill="none" stroke="#1f2d3d" stroke-linecap="round" stroke-linejoin="round" data-locked="true"';

const star = (cx, cy, R, r, n = 5) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rad = i % 2 ? r : R;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" ${S}/>`;
};
const circle = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" ${S}/>`;
const rect = (x, y, w, h, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${S}/>`;
const poly = (pts) => `<polygon points="${pts}" ${S}/>`;
const path = (d) => `<path d="${d}" ${S}/>`;
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 480">${body}</svg>`;
const sky = rect(2, 2, 396, 476, 18);

const tree = wrap(
  [
    sky,
    circle(70, 70, 30),
    star(330, 60, 11, 4, 6),
    star(110, 135, 8, 3, 6),
    star(345, 155, 8, 3, 6),
    path('M2 400 Q120 368 200 385 T398 380 L398 460 Q398 478 380 478 L20 478 Q2 478 2 460 Z'),
    rect(180, 375, 40, 50),
    poly('200,200 345,395 55,395'),
    poly('200,135 315,290 85,290'),
    poly('200,75 280,195 120,195'),
    star(200, 72, 30, 13),
    ...[
      [165, 175], [235, 160], [150, 255], [250, 250], [200, 230],
      [120, 350], [200, 330], [280, 345], [240, 375], [155, 372],
    ].map(([x, y]) => circle(x, y, 11)),
    rect(50, 405, 70, 55, 3), rect(79, 405, 12, 55), rect(50, 425, 70, 12),
    `<ellipse cx="76" cy="398" rx="11" ry="7" ${S}/>`, `<ellipse cx="94" cy="398" rx="11" ry="7" ${S}/>`,
    rect(285, 415, 60, 45, 3), rect(309, 415, 12, 45), rect(285, 432, 60, 11),
    `<ellipse cx="306" cy="409" rx="10" ry="6" ${S}/>`, `<ellipse cx="324" cy="409" rx="10" ry="6" ${S}/>`,
  ].join('')
);

const snowman = wrap(
  [
    sky,
    star(70, 70, 14, 6),
    star(330, 90, 10, 4),
    star(45, 260, 8, 3, 6),
    star(355, 265, 8, 3, 6),
    path('M2 380 Q200 340 398 380 L398 460 Q398 478 380 478 L20 478 Q2 478 2 460 Z'),
    circle(200, 375, 85),
    `<path d="M158 252 L88 200 M108 215 L84 224 M108 215 L102 191" stroke-width="5" ${LOCK}/>`,
    `<path d="M242 252 L312 200 M292 215 L316 224 M292 215 L298 191" stroke-width="5" ${LOCK}/>`,
    circle(88, 200, 13),
    circle(312, 200, 13),
    circle(200, 255, 62),
    circle(200, 160, 46),
    circle(185, 150, 5), circle(215, 150, 5),
    poly('200,160 248,170 200,174'),
    circle(184, 182, 3), circle(193, 188, 3), circle(204, 189, 3), circle(214, 184, 3),
    path('M150 200 Q200 222 250 200 L252 216 Q200 240 148 216 Z'),
    path('M228 214 L252 278 L230 284 L212 222 Z'),
    circle(200, 245, 6), circle(200, 270, 6), circle(200, 295, 6),
    circle(200, 350, 7), circle(200, 385, 7),
    rect(165, 50, 70, 66, 4),
    rect(165, 94, 70, 14),
    rect(148, 112, 104, 14, 4),
    circle(178, 101, 4), circle(188, 101, 4),
  ].join('')
);

const house = wrap(
  [
    sky,
    star(60, 60, 12, 5),
    star(345, 140, 9, 4, 6),
    star(70, 160, 8, 3, 6),
    path('M2 395 Q200 375 398 395 L398 460 Q398 478 380 478 L20 478 Q2 478 2 460 Z'),
    circle(272, 80, 10), circle(286, 58, 13), circle(305, 32, 16),
    rect(255, 95, 34, 75),
    rect(85, 200, 230, 200),
    poly('60,215 200,95 340,215'),
    path('M150 138 L200 95 L250 138 Q238 150 225 140 Q212 152 200 140 Q188 152 175 140 Q162 150 150 138 Z'),
    circle(200, 172, 18),
    path('M175 400 L175 325 A25 25 0 0 1 225 325 L225 400 Z'),
    circle(200, 330, 10),
    circle(215, 362, 4),
    rect(104, 234, 72, 72, 4),
    rect(110, 240, 28, 28), rect(142, 240, 28, 28), rect(110, 272, 28, 28), rect(142, 272, 28, 28),
    rect(224, 234, 72, 72, 4),
    rect(230, 240, 28, 28), rect(262, 240, 28, 28), rect(230, 272, 28, 28), rect(262, 272, 28, 28),
    ...[100, 125, 150, 250, 275, 300].map((x) => circle(x, 380, 8)),
    poly('45,320 78,405 12,405'), poly('45,285 72,350 18,350'),
    poly('355,320 388,405 322,405'), poly('355,285 382,350 328,350'),
  ].join('')
);

// Ёлочный шар из горизонтальных полос
const band = (cx, cy, R, y1, y2) => {
  const half = (y) => Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy)));
  const a = half(y1);
  const b = half(y2);
  return path(
    `M${(cx - a).toFixed(1)} ${y1} L${(cx + a).toFixed(1)} ${y1} ` +
      `A${R} ${R} 0 0 1 ${(cx + b).toFixed(1)} ${y2} L${(cx - b).toFixed(1)} ${y2} ` +
      `A${R} ${R} 0 0 1 ${(cx - a).toFixed(1)} ${y1} Z`
  );
};
const ys = [95, 165, 205, 275, 315, 375, 435];
const ornament = wrap(
  [
    sky,
    star(55, 60, 14, 5, 4), star(350, 70, 10, 4, 4), star(50, 440, 10, 4, 4), star(348, 445, 14, 5, 4),
    `<path d="M200 72 C180 72 182 30 200 30 C218 30 220 55 205 60" stroke-width="4" ${LOCK}/>`,
    ...ys.slice(0, -1).map((y, i) => band(200, 265, 170, y, ys[i + 1])),
    rect(175, 72, 50, 30, 5),
    star(200, 132, 18, 7, 6),
    ...[80, 120, 160, 200, 240, 280, 320].map((x) => poly(`${x},173 ${x + 10},185 ${x},197 ${x - 10},185`)),
    star(110, 240, 20, 9), star(200, 240, 20, 9), star(290, 240, 20, 9),
    ...[95, 147, 200, 253, 305].map((x) => circle(x, 345, 10)),
    star(200, 402, 14, 6, 6),
  ].join('')
);

export const SAMPLE_PAGES = [
  { id: 'sample-tree', theme: 'simple', title: 'Ёлочка с подарками', svg: tree, builtin: true, createdAt: 0 },
  { id: 'sample-snowman', theme: 'simple', title: 'Снеговик', svg: snowman, builtin: true, createdAt: 0 },
  { id: 'sample-house', theme: 'simple', title: 'Пряничный домик', svg: house, builtin: true, createdAt: 0 },
  { id: 'sample-ornament', theme: 'simple', title: 'Ёлочный шар', svg: ornament, builtin: true, createdAt: 0 },
  { id: 'christmas-tree-vector', theme: 'trees', title: 'Новогодняя ёлка у камина', svgUrl: christmasTreeVector, builtin: true, createdAt: 0 },
  { id: 'winter-night-lights', theme: 'patterns', title: 'Огни зимней ночи', svgUrl: winterNightLights, builtin: true, createdAt: 0 },
  { id: 'gift-tower', theme: 'cozy', title: 'Башня новогодних подарков', svgUrl: giftTower, builtin: true, createdAt: 0 },
  { id: 'gingerbread-friend', theme: 'friends', title: 'Весёлый пряничный человечек', svgUrl: gingerbreadFriend, builtin: true, createdAt: 0 },
  { id: 'frosty-ornament', theme: 'ornaments', title: 'Ёлочная игрушка «Морозные узоры»', svgUrl: frostyOrnament, builtin: true, createdAt: 0 },
  { id: 'holiday-candle', theme: 'cozy', title: 'Улыбка рождественской свечи', svgUrl: holidayCandle, builtin: true, createdAt: 0 },
  { id: 'snow-globe-village', theme: 'ornaments', title: 'Зимняя сказка в снежном шаре', svgUrl: snowGlobeVillage, builtin: true, createdAt: 0 },
  { id: 'goose-with-lights', theme: 'friends', title: 'Гусь в новогодней гирлянде', svgUrl: gooseWithLights, builtin: true, createdAt: 0 },
  { id: 'bear-in-winter-sweater', theme: 'friends', title: 'Мишка в зимнем свитере', svgUrl: bearInWinterSweater, builtin: true, createdAt: 0 },
  { id: 'tree-with-winter-friends', theme: 'trees', title: 'Ёлка с зимними друзьями', svgUrl: treeWithWinterFriends, builtin: true, createdAt: 0 },
  { id: 'father-frost-patterns', theme: 'patterns', title: 'Морозные узоры Деда Мороза', svgUrl: fatherFrostPatterns, builtin: true, createdAt: 0 },
  { id: 'ornaments-on-fir', theme: 'ornaments', title: 'Игрушки на еловой ветке', svgUrl: ornamentsOnFir, builtin: true, createdAt: 0 },
  { id: 'bauble-with-ribbons', theme: 'ornaments', title: 'Шар с праздничными лентами', svgUrl: baubleWithRibbons, builtin: true, createdAt: 0 },
  { id: 'star-on-tree-top', theme: 'ornaments', title: 'Звезда на макушке ёлки', svgUrl: starOnTreeTop, builtin: true, createdAt: 0 },
  { id: 'snowman-in-lights', theme: 'friends', title: 'Снеговик в огнях гирлянды', svgUrl: snowmanInLights, builtin: true, createdAt: 0 },
  { id: 'scarf-with-fir-trees', theme: 'cozy', title: 'Шарф с ёлочками', svgUrl: scarfWithFirTrees, builtin: true, createdAt: 0 },
  { id: 'pyramid-of-holiday-gifts', theme: 'cozy', title: 'Пирамида праздничных подарков', svgUrl: pyramidOfHolidayGifts, builtin: true, createdAt: 0 },
  { id: 'ornaments-on-strings', theme: 'ornaments', title: 'Ёлочные шары на нитях', svgUrl: ornamentsOnStrings, builtin: true, createdAt: 0 },
  { id: 'gingerbread-bauble', theme: 'ornaments', title: 'Пряничный ёлочный шар', svgUrl: gingerbreadBauble, builtin: true, createdAt: 0 },
  { id: 'winter-cottage-mitten', theme: 'cozy', title: 'Зимний домик в варежке', svgUrl: winterCottageMitten, builtin: true, createdAt: 0 },
  { id: 'frost-flower-bauble', theme: 'ornaments', title: 'Ёлочный шар «Морозный цветок»', svgUrl: frostFlowerBauble, builtin: true, createdAt: 0 },
  { id: 'tree-in-snow-globe', theme: 'ornaments', title: 'Ёлочка в снежном шаре', svgUrl: treeInSnowGlobe, builtin: true, createdAt: 0 },
  { id: 'winter-flower-mandala', theme: 'patterns', title: 'Мандала «Зимний цветок»', svgUrl: winterFlowerMandala, builtin: true, createdAt: 0 },
  { id: 'lace-christmas-stocking', theme: 'patterns', title: 'Рождественский носок с узорами', svgUrl: laceChristmasStocking, builtin: true, createdAt: 0 },
  { id: 'candle-in-winter-patterns', theme: 'patterns', title: 'Свеча в зимних узорах', svgUrl: candleInWinterPatterns, builtin: true, createdAt: 0 },
  { id: 'stained-glass-christmas-tree', theme: 'trees', title: 'Витражная ёлка', svgUrl: stainedGlassChristmasTree, builtin: true, createdAt: 0 },
  { id: 'christmas-tree-with-patterns', theme: 'trees', title: 'Ёлка со звёздами и сердечками', svgUrl: christmasTreeWithPatterns, builtin: true, createdAt: 0 },
  { id: 'lacy-christmas-tree', theme: 'trees', title: 'Кружевная ёлка', svgUrl: lacyChristmasTree, builtin: true, createdAt: 0 },
  { id: 'ornate-father-frost', theme: 'patterns', title: 'Дед Мороз в морозных узорах', svgUrl: ornateFatherFrost, builtin: true, createdAt: 0 },
  { id: 'christmas-eve-by-the-fire', theme: 'cozy', title: 'Сочельник у камина', svgUrl: christmasEveByTheFire, builtin: true, createdAt: 0 },
  { id: 'festive-hot-cocoa', theme: 'cozy', title: 'Кружка рождественского какао', svgUrl: festiveHotCocoa, builtin: true, createdAt: 0 },
  { id: 'heart-pattern', theme: 'patterns', title: 'Хоровод сердечек', svgUrl: heartPattern, builtin: true, createdAt: 0 },
  { id: 'winter-birds', theme: 'friends', title: 'Зимние птички на ветках', svgUrl: winterBirds, builtin: true, createdAt: 0 },
  { id: 'christmas-tree-mandala', theme: 'patterns', title: 'Мандала «Ёлка и подарки»', svgUrl: christmasTreeMandala, builtin: true, createdAt: 0 },
  { id: 'bauble-with-snow-lace', theme: 'ornaments', title: 'Ёлочный шар «Снежное кружево»', svgUrl: baubleWithSnowLace, builtin: true, createdAt: 0 },
  { id: 'mittens-full-of-surprises', theme: 'cozy', title: 'Варежки с новогодними сюрпризами', svgUrl: mittensFullOfSurprises, builtin: true, createdAt: 0 },
  { id: 'three-candles-and-holly', theme: 'patterns', title: 'Три свечи среди остролиста', svgUrl: threeCandlesAndHolly, builtin: true, createdAt: 0 },
  { id: 'bauble-elephant-in-fur-coat', theme: 'elephants', title: 'Ёлочный шар «Слоник в шубке»', svgUrl: baubleElephantInFurCoat, builtin: true, createdAt: 0 },
  { id: 'bauble-elephant-in-santa-hat', theme: 'elephants', title: 'Ёлочный шар «Слоник в колпачке»', svgUrl: baubleElephantInSantaHat, builtin: true, createdAt: 0 },
  { id: 'minions-decorating-tree', theme: 'trees', title: 'Миньоны наряжают ёлку', svgUrl: minionsDecoratingTree, builtin: true, createdAt: 0 },
  { id: 'bauble-elephant-and-fir', theme: 'elephants', title: 'Ёлочный шар «Слоник среди еловых веток»', svgUrl: baubleElephantAndFir, builtin: true, createdAt: 0 },
];
