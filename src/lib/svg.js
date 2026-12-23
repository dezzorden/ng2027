const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';
const SHAPES = 'path, rect, circle, ellipse, polygon, polyline';
const NON_RENDERED = 'defs, clipPath, mask, pattern, symbol, marker, linearGradient, radialGradient';

/**
 * Проверяет и подготавливает SVG для раскрашивания:
 *  - убирает скрипты и обработчики событий (безопасность);
 *  - выставляет viewBox, чтобы картинка масштабировалась;
 *  - помечает каждую фигуру атрибутом data-region — это и есть «области» для заливки.
 * Фигуры с атрибутом data-locked="true" (или классом no-fill) не закрашиваются.
 */
export function prepareSvg(raw, { restoreColors = false } = {}) {
  const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Файл повреждён или не является SVG');
  }
  const svg = doc.documentElement;
  if (!svg || svg.localName !== 'svg') {
    throw new Error('В файле нет корневого элемента <svg>');
  }

  // --- безопасность ---
  svg.querySelectorAll('script, foreignObject, iframe, object, embed').forEach((n) => n.remove());
  [svg, ...svg.querySelectorAll('*')].forEach((el) => {
    [...el.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) el.removeAttribute(attr.name);
      if ((name === 'href' || name === 'xlink:href') && /^\s*javascript:/i.test(attr.value)) {
        el.removeAttribute(attr.name);
      }
    });
  });

  // --- размеры ---
  if (!svg.getAttribute('viewBox')) {
    const w = parseFloat(svg.getAttribute('width'));
    const h = parseFloat(svg.getAttribute('height'));
    if (w > 0 && h > 0) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  }
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('xmlns', SVG_NS);
  if (svg.querySelector('[*|href]') && !svg.getAttribute('xmlns:xlink')) {
    svg.setAttribute('xmlns:xlink', XLINK_NS);
  }

  // --- области ---
  const fills = {};
  let regions = 0;
  svg.querySelectorAll(SHAPES).forEach((el) => {
    if (el.closest(NON_RENDERED)) return;
    const cls = el.getAttribute('class') || '';
    if (el.getAttribute('data-locked') === 'true' || /\bno-fill\b/.test(cls)) {
      el.setAttribute('data-locked', 'true');
      el.setAttribute('pointer-events', 'none');
      return;
    }
    const id = String(regions++);
    el.setAttribute('data-region', id);
    if (restoreColors && el.style.fill) fills[id] = el.style.fill;
  });

  const stickers = [];
  if (restoreColors) {
    const layer = svg.querySelector(':scope > g[data-stickers]');
    for (const text of layer?.querySelectorAll('text[data-sticker]') ?? []) {
      const x = Number(text.getAttribute('x'));
      const y = Number(text.getAttribute('y'));
      const size = Number(text.getAttribute('font-size'));
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(size) && size > 0) {
        stickers.push({ id: text.getAttribute('data-sticker'), emoji: text.textContent, x, y, size });
      }
    }
    layer?.remove();
  }

  return { markup: new XMLSerializer().serializeToString(svg), regions, fills, stickers };
}

/**
 * Вызывается после вставки SVG в страницу. Фигуры без заливки (fill="none", типичный
 * контурный рисунок) по умолчанию «прозрачны» для кликов — делаем их кликабельными.
 */
export function activateRegions(svgEl) {
  svgEl.querySelectorAll('[data-region]').forEach((el) => {
    if (getComputedStyle(el).fill === 'none') {
      el.setAttribute('pointer-events', 'all');
      el.setAttribute('data-added-pe', '');
    }
  });
}

const area = (el) => {
  try {
    const b = el.getBBox();
    return b.width * b.height;
  } catch {
    return Infinity;
  }
};

/**
 * Находит область под курсором. Берём все фигуры в точке сверху вниз до первой
 * видимо залитой; среди них выбираем самую маленькую — так корректно работают
 * и вложенные контуры, и обычные залитые фигуры.
 */
export function pickRegion(x, y, root) {
  const stack = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
  const candidates = [];
  for (const el of stack) {
    if (el === root) break;
    if (!root.contains(el)) continue;
    const region = el.closest('[data-region]');
    if (!region || candidates.includes(region)) continue;
    candidates.push(region);
    const cs = getComputedStyle(region);
    if (cs.fill !== 'none' && parseFloat(cs.fillOpacity) > 0) break;
  }
  if (!candidates.length) return null;
  return candidates.reduce((best, el) => (area(el) < area(best) ? el : best));
}

/** Сериализует раскрашенный SVG из DOM, убирая служебные атрибуты. */
export function serializeColored(svgEl) {
  const clone = svgEl.cloneNode(true);
  clone.querySelectorAll('[data-added-pe]').forEach((el) => {
    el.removeAttribute('pointer-events');
    el.removeAttribute('data-added-pe');
  });
  clone.querySelectorAll('[data-region]').forEach((el) => el.removeAttribute('data-region'));
  clone.removeAttribute('class');
  if (!clone.getAttribute('xmlns')) clone.setAttribute('xmlns', SVG_NS);
  return new XMLSerializer().serializeToString(clone);
}

export const svgToDataUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

function viewBoxSize(svgString) {
  const m = svgString.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (m) {
    const [, , w, h] = m[1].trim().split(/[\s,]+/).map(Number);
    if (w > 0 && h > 0) return { w, h };
  }
  return { w: 400, h: 400 };
}

/** Рендерит SVG в PNG (с подписью внизу, если она есть). Возвращает dataURL. */
export async function svgToPng(svgString, caption = '', width = 1600) {
  const { w, h } = viewBoxSize(svgString);
  const height = Math.round((width * h) / w);
  const sized = svgString.replace(/<svg\b/i, `<svg width="${width}" height="${height}"`);

  const img = new Image();
  img.decoding = 'async';
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error('Не удалось отрисовать изображение'));
    img.src = svgToDataUrl(sized);
  });

  const captionH = caption ? Math.round(width * 0.09) : 0;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height + captionH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, width, height);

  if (caption) {
    ctx.fillStyle = '#0f2340';
    ctx.font = `${Math.round(captionH * 0.45)}px Lobster, Nunito, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, width / 2, height + captionH / 2, width * 0.92);
  }
  return canvas.toDataURL('image/png');
}

export function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const safeFileName = (s) =>
  (s || 'raskraska').replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 60) || 'raskraska';
