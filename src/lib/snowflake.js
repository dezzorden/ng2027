// Геометрия бумажной снежинки.
// Бумага складывается в клин 180°/n (вершина — центр снежинки, одна сторона смотрит вверх),
// где n — число лучей. Вырезы рисуются на клине, а снежинка получается отражением клина
// и поворотом n раз — 2n слоёв, как у настоящей снежинки из сложенного листа.

export const R = 100;

/**
 * Варианты сгиба: число лучей и как сложить квадратный лист.
 * Линии сгиба — n диаметров под углами -90° + k·(180°/n); lines[k] — номер шага, на котором
 * складывают по этой линии (1 — первый сгиб пополам по вертикали).
 */
export const FOLDS = [
  {
    rays: 4, label: '4 луча', lines: [1, 3, 2, 3],
    steps: ['Сложи пополам по линии 1 — рисунком наружу.', 'Сложи ещё раз пополам по линии 2.', 'И ещё раз пополам по линии 3 — получится узкий треугольник.'],
  },
  {
    rays: 5, label: '5 лучей', lines: [1, 2, 2, 2, 2],
    steps: ['Сложи пополам по линии 1 — рисунком наружу.', 'Сложи веером (гармошкой) по линиям 2 — на 5 одинаковых частей.'],
  },
  {
    rays: 6, label: '6 лучей', lines: [1, 3, 2, 3, 2, 3],
    steps: ['Сложи пополам по линии 1 — рисунком наружу.', 'Сложи на три части по линиям 2: одну часть вперёд, другую назад.', 'Сложи пополам по линии 3 — получится узкий треугольник.'],
  },
  {
    rays: 8, label: '8 лучей', lines: [1, 4, 3, 4, 2, 4, 3, 4],
    steps: ['Сложи пополам по линии 1 — рисунком наружу.', 'Сложи пополам по линии 2.', 'Сложи пополам по линии 3.', 'И ещё раз пополам по линии 4 — получится узкий треугольник.'],
  },
];
export const DEFAULT_RAYS = 6;

export const wedgeAngle = (rays) => 180 / rays;
const rad = (d) => (d * Math.PI) / 180;
const r2 = (n) => Math.round(n * 100) / 100;

/** Клин бумаги. eps — небольшой нахлёст в градусах, чтобы между копиями не было швов. */
export function wedgePath(rays, eps = 0, r = R) {
  const a0 = rad(-90 - eps);
  const a1 = rad(-90 + wedgeAngle(rays) + eps);
  return `M0 0L${r2(r * Math.cos(a0))} ${r2(r * Math.sin(a0))}A${r} ${r} 0 0 1 ${r2(r * Math.cos(a1))} ${r2(r * Math.sin(a1))}Z`;
}

export const SLIT_WIDTH = 0.18;

export const cutPath = (pts, open = false) => `M${pts.map(([x, y]) => `${r2(x)} ${r2(y)}`).join('L')}${open ? '' : 'Z'}`;

/**
 * Клин, расширенный на d единиц за обе линии сгиба (одинаково по всей длине, в том числе у центра).
 * Нахлёст «в градусах» у центра сходит на нет — там и проступали волоски на сгибах.
 */
export function wedgeOverlapPath(rays, d, r = R) {
  const u = [Math.cos(rad(-90 + wedgeAngle(rays))), Math.sin(rad(-90 + wedgeAngle(rays)))];
  const n = [-u[1], u[0]]; // наружу за второй сгиб
  const p0 = [-d, (d + d * n[0]) / n[1]]; // пересечение двух сдвинутых линий, чуть за центром
  const along = Math.sqrt(r * r - d * d);
  const a = [-d, -along];
  const b = [u[0] * along + n[0] * d, u[1] * along + n[1] * d];
  return `M${r2(p0[0])} ${r2(p0[1])}L${r2(a[0])} ${r2(a[1])}A${r} ${r} 0 0 1 ${r2(b[0])} ${r2(b[1])}Z`;
}

// Отражения относительно двух линий сгиба клина: оси «вверх» и второй стороны клина.
export const MIRROR_A = 'scale(-1 1)';
export const mirrorB = (rays) => {
  const t = -90 + wedgeAngle(rays);
  return `rotate(${t}) scale(1 -1) rotate(${-t})`;
};

/** Рамка редактора вокруг клина (в единицах снежинки). */
export const editorView = (rays) => {
  const a = rad(wedgeAngle(rays));
  return { x: -14, y: -106, w: Math.round(R * Math.sin(a) + 28), h: 112 };
};

/**
 * Область для отвалившихся кусочков: клин с небольшим запасом против швов.
 * Радиус с запасом: за краем листа бумаги нет, а сглаживание по общей дуге оставляло бы волосок.
 */
export const cutClipPath = (rays) => wedgeOverlapPath(rays, 1, R + 5);

// Копии бумаги чуть заходят друг на друга, чтобы между ними не было щелей.
export const paperPath = (rays) => wedgeOverlapPath(rays, 0.4);

// Клин без запаса — граница, по которой режут ножницы (для контуров вырезов на шаблоне печати).
export const exactClipPath = (rays) => wedgeOverlapPath(rays, 0, R + 5);

/** Обрезка выреза по двум линиям сгиба (полуплоскости x ≥ 0 и «до второго сгиба»). Пусто — null. */
function clipToWedge(pts, rays) {
  const t = rad(-90 + wedgeAngle(rays));
  const n = [-Math.sin(t), Math.cos(t)]; // наружу за второй сгиб
  const inside = [([x]) => x, ([x, y]) => -(x * n[0] + y * n[1])];
  let poly = pts;
  for (const f of inside) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const fa = f(a);
      const fb = f(b);
      if (fa >= 0) out.push(a);
      if (fa >= 0 !== fb >= 0) {
        const k = fa / (fa - fb);
        out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
      }
    }
    poly = out;
    if (poly.length < 3) return null;
  }
  return poly;
}

/**
 * Вырезы для маски: каждый обрезан точно по клину (нарисованное в воздухе за сгибом бумагу не режет)
 * и вместе с отражениями через обе линии сгиба — одной фигурой. Вырез и его отражение встречаются
 * на сгибе встык внутри одного контура, поэтому сглаживание не оставляет на стыке белого волоска.
 * Отражения идут в обратном порядке точек — с тем же направлением обхода, что и сам вырез.
 */
export function maskCutPaths(cuts, rays) {
  const t = rad(-90 + wedgeAngle(rays));
  const c2 = Math.cos(2 * t);
  const s2 = Math.sin(2 * t);
  return cuts
    .map((c) => {
      if (c.open) return null;
      const p = clipToWedge(c.pts, rays);
      if (!p) return null;
      const a = p.map(([x, y]) => [-x, y]).reverse();
      const b = p.map(([x, y]) => [c2 * x + s2 * y, s2 * x - c2 * y]).reverse();
      return { id: c.id, d: cutPath(p) + cutPath(a) + cutPath(b) };
    })
    .filter(Boolean);
}

/**
 * Маска с вырезами: вырезы с отражениями (см. maskCutPaths) и отвалившиеся кусочки,
 * которые тоже отражаются через обе линии сгиба.
 */
function maskMarkup(id, cuts, rays) {
  const islands = findIslands(cuts, rays);
  const paths = maskCutPaths(cuts, rays).map((c) => `<path d="${c.d}"/>`).join('');
  const slits = slitMarkup(cuts);
  return (
    `<clipPath id="${id}-x"><path d="${cutClipPath(rays)}"/></clipPath>` +
    `<mask id="${id}-m" maskUnits="userSpaceOnUse" x="-130" y="-130" width="260" height="260">` +
    `<rect x="-130" y="-130" width="260" height="260" fill="#fff"/>` +
    `<g fill="#000">${paths}</g>` +
    (islands.d || slits
      ? `<g id="${id}-c" fill="#000" clip-path="url(#${id}-x)">${slits}${islandPath(islands)}</g>` +
        `<use href="#${id}-c" transform="${MIRROR_A}"/><use href="#${id}-c" transform="${mirrorB(rays)}"/>`
      : '') +
    `</mask>`
  );
}

export function slitMarkup(cuts) {
  const paths = cuts.filter((c) => c.open).map((c) => `<path d="${cutPath(c.pts, true)}"/>`).join('');
  return paths && `<g fill="none" stroke="#000" stroke-width="${SLIT_WIDTH}" stroke-linecap="round" stroke-linejoin="round">${paths}</g>`;
}

// ---------- отвалившиеся кусочки ----------
//
// После каждого разреза оставляем основную часть от оставшейся бумаги.
// Уже отпавшие куски не участвуют в выборе при следующих разрезах.

const PX = 6;
const MIN_PIECE_PX = PX * PX;
// Для поиска связности линия должна уверенно перекрывать пиксели на диагонали.
const SLIT_RASTER_WIDTH = 2.5 / PX;
const islandCache = new Map();
const paperByRays = new Map();

function labelPieces(label, stack, w) {
  const sizes = [0];
  for (let i = 0; i < label.length; i++) {
    if (label[i] !== -1) continue;
    const id = sizes.length;
    let size = 0;
    let sp = 0;
    stack[sp++] = i;
    label[i] = id;
    while (sp) {
      const p = stack[--sp];
      size++;
      const x = p % w;
      if (x > 0 && label[p - 1] === -1) { label[p - 1] = id; stack[sp++] = p - 1; }
      if (x < w - 1 && label[p + 1] === -1) { label[p + 1] = id; stack[sp++] = p + 1; }
      if (p >= w && label[p - w] === -1) { label[p - w] = id; stack[sp++] = p - w; }
      if (p + w < label.length && label[p + w] === -1) { label[p + w] = id; stack[sp++] = p + w; }
    }
    sizes.push(size);
  }
  return sizes;
}

/** Отвалившиеся куски клина: d — их форма (полосками пикселей), count — сколько заметных кусков. */
export function findIslands(cuts, rays) {
  const none = { d: '', count: 0 };
  if (!cuts.length || typeof document === 'undefined') return none;
  const paths = cuts.map((c) => cutPath(c.pts, c.open));
  const key = `${rays}|${paths.join('|')}`;
  if (islandCache.has(key)) return islandCache.get(key);

  const x0 = -1;
  const y0 = -R - 1;
  const w = Math.ceil((R * Math.sin(rad(wedgeAngle(rays))) + 2) * PX);
  const h = Math.ceil((R + 2) * PX);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(PX, 0, 0, PX, -x0 * PX, -y0 * PX);
  ctx.lineWidth = SLIT_RASTER_WIDTH;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // При добавлении разреза продолжаем с предыдущего состояния. При правке
  // или загрузке работы проходим разрезы заново в порядке их создания.
  const previous = paperByRays.get(rays);
  const resume = previous && key.startsWith(previous.key + '|');
  const paper = resume ? previous.paper : new Uint8Array(w * h);
  let count = resume ? previous.count : 0;
  let hasDrops = resume && previous.hasDrops;
  if (!resume) {
    ctx.fill(new Path2D(wedgePath(rays)));
    const px = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < paper.length; i++) paper[i] = px[i * 4 + 3] > 160 ? 1 : 0;
  }

  const label = new Int32Array(paper.length);
  const stack = new Int32Array(paper.length);
  for (let k = resume ? previous.length : 0; k < paths.length; k++) {
    ctx.clearRect(x0, y0, w / PX, h / PX);
    const path = new Path2D(paths[k]);
    if (cuts[k].open) ctx.stroke(path);
    else ctx.fill(path);
    const px = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < paper.length; i++) {
      if (paper[i] === 1 && px[i * 4 + 3] >= 96) paper[i] = 0;
      label[i] = paper[i] === 1 ? -1 : 0;
    }
    const sizes = labelPieces(label, stack, w);
    if (sizes.length <= 2) continue;

    let main = 1;
    for (let i = 2; i < sizes.length; i++) if (sizes[i] > sizes[main]) main = i;
    for (let i = 0; i < paper.length; i++) {
      if (label[i] > 0 && label[i] !== main) paper[i] = 2;
    }
    count += sizes.filter((size, i) => i !== main && size >= MIN_PIECE_PX).length;
    hasDrops = true;
  }
  paperByRays.set(rays, { key, length: paths.length, paper, count, hasDrops });

  let result = none;
  if (hasDrops) {
    // Небольшой нахлёст только вне оставшейся бумаги убирает контур по краю обрезка.
    const drop = paper.map((value, i) => {
      if (value === 2) return 1;
      if (value === 1) return 0;
      const x = i % w;
      return Number((x > 0 && paper[i - 1] === 2) || (x < w - 1 && paper[i + 1] === 2) ||
        paper[i - w] === 2 || paper[i + w] === 2);
    });
    let d = '';
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!drop[y * w + x]) continue;
        const start = x;
        while (x + 1 < w && drop[y * w + x + 1]) x++;
        const len = (x - start + 1) / PX;
        d += `M${r2(x0 + start / PX)} ${r2(y0 + y / PX)}h${r2(len)}v${r2(1 / PX)}h${r2(-len)}z`;
      }
    }
    result = { d, count };
  }
  if (islandCache.size > 60) islandCache.clear();
  islandCache.set(key, result);
  return result;
}

/** Отвалившиеся куски для маски. */
export const islandPath = (islands) =>
  islands.d ? `<path d="${islands.d}" stroke="#000" stroke-width=".15"/>` : '';

/** Готовая развёрнутая снежинка в виде SVG-строки. bg = null — прозрачный фон. */
export function buildSnowflakeSvg({ cuts, paper, bg, rays = DEFAULT_RAYS }, id = 'sf') {
  const copies = Array.from({ length: rays }, (_, i) => `<use href="#${id}-s" transform="rotate(${(360 * i) / rays})"/>`).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-110 -110 220 220"><defs>` +
    maskMarkup(id, cuts, rays) +
    `<filter id="${id}-f" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.2" flood-color="#000" flood-opacity=".35"/></filter>` +
    `<path id="${id}-w" d="${paperPath(rays)}" fill="${paper}" mask="url(#${id}-m)"/>` +
    `<g id="${id}-s"><use href="#${id}-w"/><use href="#${id}-w" transform="${MIRROR_A}"/></g>` +
    `</defs>${bg ? `<rect x="-110" y="-110" width="220" height="220" fill="${bg}"/>` : ''}` +
    `<g filter="url(#${id}-f)">${copies}</g></svg>`
  );
}

// ---------- заготовленные фигуры (единичный размер, центр в 0,0) ----------

const ngon = (n, start = -90) =>
  Array.from({ length: n }, (_, i) => {
    const a = rad(start + (360 * i) / n);
    return [Math.cos(a), Math.sin(a)];
  });

const star = (n, inner) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = rad(-90 + (180 * i) / n);
    const r = i % 2 ? inner : 1;
    return [r * Math.cos(a), r * Math.sin(a)];
  });

const heart = Array.from({ length: 48 }, (_, i) => {
  const t = (2 * Math.PI * i) / 48;
  const x = 16 * Math.sin(t) ** 3;
  const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
  return [x / 17, y / 17 - 0.12];
});

const drop = Array.from({ length: 40 }, (_, i) => {
  const t = (2 * Math.PI * i) / 40;
  return [0.8 * Math.sin(t) * Math.sin(t / 2), -Math.cos(t)];
});

export const SHAPES = [
  { id: 'circle', label: 'Круг', pts: ngon(32) },
  { id: 'triangle', label: 'Треугольник', pts: ngon(3) },
  { id: 'square', label: 'Квадрат', pts: ngon(4, -45) },
  { id: 'diamond', label: 'Ромб', pts: [[0, -1], [0.55, 0], [0, 1], [-0.55, 0]] },
  { id: 'star', label: 'Звезда', pts: star(5, 0.45) },
  { id: 'star6', label: 'Звёздочка', pts: star(6, 0.5) },
  { id: 'heart', label: 'Сердце', pts: heart },
  { id: 'drop', label: 'Капля', pts: drop },
  { id: 'stripe', label: 'Прорезь', pts: [[-1, -0.16], [1, -0.16], [1, 0.16], [-1, 0.16]] },
];

export function placeShape(shapeId, [cx, cy], size, rotation) {
  const shape = SHAPES.find((s) => s.id === shapeId) || SHAPES[0];
  const c = Math.cos(rad(rotation));
  const s = Math.sin(rad(rotation));
  return shape.pts.map(([x, y]) => [cx + size * (x * c - y * s), cy + size * (x * s + y * c)]);
}

let seq = 0;
export const makeCut = (pts, open = false) => ({
  id: `c${Date.now().toString(36)}${seq++}`,
  pts,
  ...(open ? { open: true } : {}),
});

// ---------- вспомогательное ----------

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export const polyArea = (pts) =>
  Math.abs(pts.reduce((s, [x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    return s + x * ny - nx * y;
  }, 0)) / 2;

/** Упрощение линии от руки (Рамер — Дуглас — Пекер), чтобы у выреза было меньше точек. */
export function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  let maxD = 0;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const projection = lengthSquared ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared : 0;
    const t = Math.max(0, Math.min(1, projection));
    const d = Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD <= tol) return [a, b];
  return [...simplify(pts.slice(0, idx + 1), tol).slice(0, -1), ...simplify(pts.slice(idx), tol)];
}

// ---------- случайная снежинка ----------
// Три стиля по мотивам настоящих снежинок. Координаты — на клине: φ — угол от оси сгиба «вверх»
// (0…180/n), r — расстояние от центра. Всё, что не держится за снежинку, потом отпадёт само.

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const polar = (r, phi) => {
  const a = rad(-90 + phi);
  return [r * Math.cos(a), r * Math.sin(a)];
};
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
// > 0 — точка за второй линией сгиба (вне клина)
const beyondB = (rays) => {
  const u = polar(1, wedgeAngle(rays));
  return (p) => u[0] * p[1] - u[1] * p[0];
};

/** Ветвистая: по оси сгиба идёт луч с боковыми веточками, остальная бумага вырезана. */
function dendrite(rays) {
  const span = wedgeAngle(rays);
  const side = beyondB(rays);
  const hub = rnd(9, 17);
  const wa = rnd(2.5, 5); // половина ширины луча — чтобы его можно было вырезать из бумаги
  const armLen = rnd(84, 93);
  const tip = rnd(3, Math.min(8, 99 - armLen));
  const ang = rnd(52, 64); // угол веточек к лучу
  const dir = [Math.sin(rad(ang)), -Math.cos(rad(ang))];
  const n = 2 + Math.floor(Math.random() * 3);
  const from = hub + 8;
  const to = armLen - 9;

  const pts = [[wa, -hub]];
  for (let i = 0; i < n; i++) {
    const d = from + ((to - from) * (i + rnd(0.25, 0.75))) / n;
    const bw = rnd(3, 5);
    const lower = [wa, -d + bw / 2];
    const upper = [wa, -d - bw / 2];
    const maxL = (-2 - side(lower)) / side(dir) - bw;
    // веточки ближе к середине луча — длиннее, как у кристалла
    const L = maxL * rnd(0.55, 1) * (1 - 0.35 * Math.abs((i + 0.5) / n - 0.4));
    if (L < 3) continue;
    pts.push(lower, add(lower, dir, L), add([wa, -d], dir, L + bw), add(upper, dir, L), upper);
  }
  pts.push([wa, -armLen], [0, -armLen - tip], [0, -150], polar(150, span + 12), polar(hub, span + 12));
  const cuts = [makeCut(pts)];

  if (wa > 3.8) {
    // широкий луч — с дырочками-ромбиками по оси
    for (let d = from + 4; d < to; d += rnd(14, 20)) {
      cuts.push(makeCut(placeShape('diamond', [0, -d], wa * 0.55, 0)));
    }
  }
  if (Math.random() < 0.6) cuts.push(makeCut(placeShape(pick(['star6', 'circle']), [0, 0], hub * rnd(0.3, 0.45), 0)));
  return cuts;
}

/** Звёздная пластинка: звезда с зубчатым краем и узором дырочек внутри. */
function plate(rays) {
  const span = wedgeAngle(rays);
  const tipR = rnd(93, 99);
  const valley = rnd(55, 74);
  const cuts = [starEdge(rays, tipR, valley, 1 + Math.floor(Math.random() * 3), 9)];

  const ring = valley * rnd(0.45, 0.65);
  const holeSize = Math.min(ring * Math.sin(rad(span / 2)) * 0.6, 8);
  cuts.push(makeCut(placeShape(pick(['circle', 'diamond', 'drop', 'heart']), polar(ring, span / 2), holeSize, span / 2)));
  cuts.push(makeCut(placeShape(pick(['diamond', 'triangle', 'circle']), [0, -rnd(ring + 8, tipR - 15)], rnd(2.5, 4.5), 0)));
  if (Math.random() < 0.7) cuts.push(makeCut(placeShape(pick(['star6', 'circle', 'star']), [0, 0], rnd(4, 9), 0)));
  if (Math.random() < 0.5) cuts.push(makeCut(placeShape('circle', polar(ring * 0.55, span), rnd(2, 3.5), 0)));
  return cuts;
}

/** Пластинка со звёздным краем: от кончика луча на оси к впадине на втором сгибе. */
function starEdge(rays, tipR, valley, teeth, depth) {
  const span = wedgeAngle(rays);
  const edge = [[0, -tipR]];
  const steps = teeth * 2;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const base = tipR + (valley - tipR) * t;
    edge.push(polar(base + (i % 2 ? -rnd(depth * 0.6, depth) : rnd(0, 2)), span * t));
  }
  edge.push(polar(valley, span), polar(valley, span + 12), polar(150, span + 12), [0, -150]);
  return makeCut(edge);
}

/** Кружевная: классическая бумажная снежинка — звёздный край, крупные вырезы на сгибах, дырочки. */
function lace(rays) {
  const span = wedgeAngle(rays);
  const tipR = rnd(94, 99);
  const valley = rnd(72, 86);
  const cuts = [starEdge(rays, tipR, valley, 1 + Math.floor(Math.random() * 2), rnd(5, 10))];
  const symmetric = ['circle', 'diamond', 'triangle', 'heart', 'drop', 'star'];

  // вырезы на оси сгиба — от центра к краю, с промежутками
  let r = rnd(16, 24);
  while (r < tipR - 18) {
    const size = rnd(4.5, 8);
    cuts.push(makeCut(placeShape(pick(symmetric), [0, -r - size], size, pick([0, 180]))));
    r += size * 2 + rnd(6, 11);
  }
  // вырезы на второй линии сгиба
  r = rnd(22, 34);
  while (r < valley - 14) {
    const size = rnd(4, 7.5);
    cuts.push(makeCut(placeShape(pick(symmetric), polar(r + size, span), size, span + pick([0, 180]))));
    r += size * 2 + rnd(8, 14);
  }
  // дырочки посередине клина
  for (const hr of [rnd(30, 45), rnd(55, 68)]) {
    const hs = Math.min(hr * Math.sin(rad(span / 2)) * 0.55, 8);
    if (hs > 2.5) cuts.push(makeCut(placeShape(pick(symmetric), polar(hr, span / 2), hs, span / 2)));
  }
  if (Math.random() < 0.6) cuts.push(makeCut(placeShape(pick(['star6', 'circle']), [0, 0], rnd(4, 8), 0)));
  return cuts;
}

const STYLES = [
  { make: dendrite, weight: 0.45 },
  { make: plate, weight: 0.25 },
  { make: lace, weight: 0.3 },
];

/** Случайная снежинка одного из стилей — для кнопки «Случайная снежинка». */
export function randomCuts(rays = DEFAULT_RAYS) {
  let x = Math.random();
  const style = STYLES.find((st) => (x -= st.weight) < 0) || STYLES[0];
  return style.make(rays);
}
