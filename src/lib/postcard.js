import { svgToDataUrl } from './svg.js';

// Открытка: картинка (раскраска или снежинка) слева, поздравление справа, праздничная рамка.
// Рисуется на canvas 1600×1000 — её можно скачать PNG или скопировать и вставить в мессенджер.

export const CARD_THEMES = {
  red: { name: 'Красная', bg: ['#b3122b', '#6d0a1c'], frame: '#ffd23f', ink: '#fff6e0', accent: '#ffd23f', paper: '#fffaf0' },
  winter: { name: 'Зимняя', bg: ['#1d4f8a', '#0b1a3a'], frame: '#bfe3ff', ink: '#ffffff', accent: '#9fd8ff', paper: '#f4fbff' },
  gold: { name: 'Золотая', bg: ['#fff4d6', '#f3d58a'], frame: '#b07a12', ink: '#4a2c05', accent: '#c0392b', paper: '#ffffff' },
};

export const CARD_WISHES = [
  'Пусть Новый год принесёт много радости, тепла и вдохновения!',
  'Желаю ярких идей, смелых проектов и кода, который работает с первого раза!',
  'Пусть каждый день будет немного волшебным, а мандарины — всегда сладкими!',
  'Здоровья, уюта и побольше поводов для салюта!',
  'Пусть всё задуманное сбудется, а праздничное настроение не заканчивается!',
];

const W = 1600;
const H = 1000;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не удалось нарисовать картинку'));
    img.src = src;
  });
}

/** Переносит текст по словам; возвращает строки, которые влезают в ширину. */
function wrap(ctx, text, width) {
  const lines = [];
  text.split('\n').forEach((para) => {
    let line = '';
    para.split(/\s+/).filter(Boolean).forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > width && line) {
        lines.push(line);
        line = word;
      } else line = test;
    });
    lines.push(line);
  });
  return lines;
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Рисует открытку и возвращает canvas.
 * svg — картинка; picBg — фон под ней (для снежинки), theme — ключ CARD_THEMES.
 */
export async function drawPostcard({ svg, picBg, theme = 'red', to = '', text = '', from = '' }) {
  const t = CARD_THEMES[theme] || CARD_THEMES.red;
  await document.fonts?.load?.('64px Lobster').catch(() => {});
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // фон и «снег» — одинаковый у одной и той же открытки (псевдослучайно от длины текста)
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, t.bg[0]);
  g.addColorStop(1, t.bg[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  let seed = 7 + text.length * 13 + to.length * 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = t.frame;
  for (let i = 0; i < 70; i++) {
    ctx.globalAlpha = 0.12 + rnd() * 0.25;
    ctx.beginPath();
    ctx.arc(rnd() * W, rnd() * H, 2 + rnd() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // двойная рамка со звёздочками по углам
  ctx.strokeStyle = t.frame;
  ctx.lineWidth = 8;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.lineWidth = 2.5;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(54, 54, W - 108, H - 108);
  ctx.setLineDash([]);
  ctx.fillStyle = t.frame;
  [[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]].forEach(([x, y]) => star(ctx, x, y, 26));

  // Картинка чуть повёрнута. Бумажная подложка нужна снежинке с отдельным фоном.
  const pic = await loadImage(svgToDataUrl(svg));
  const box = 700;
  const ratio = pic.width && pic.height ? pic.width / pic.height : 1;
  const pw = ratio >= 1 ? box : box * ratio;
  const ph = ratio >= 1 ? box / ratio : box;
  ctx.save();
  ctx.translate(120 + box / 2, H / 2);
  ctx.rotate(-0.035);
  if (picBg) {
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = t.paper;
    ctx.fillRect(-pw / 2 - 22, -ph / 2 - 22, pw + 44, ph + 44);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = picBg;
    ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
  }
  ctx.drawImage(pic, -pw / 2, -ph / 2, pw, ph);
  ctx.restore();

  // текст справа
  const tx = 900;
  const tw = W - tx - 110;
  const cx = tx + tw / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = t.accent;
  ctx.font = '84px Lobster, Georgia, serif';
  const title = wrap(ctx, 'С Новым 2027 годом!', tw);
  let y = 220;
  title.forEach((l) => {
    ctx.fillText(l, cx, y);
    y += 92;
  });
  y += 20;
  ctx.fillStyle = t.ink;
  if (to.trim()) {
    ctx.font = 'italic 52px Nunito, Arial, sans-serif';
    ctx.fillText(`${to.trim()}!`, cx, y);
    y += 82;
  }
  ctx.font = '46px Nunito, Arial, sans-serif';
  const body = wrap(ctx, text.trim(), tw).slice(0, 7);
  body.forEach((l) => {
    ctx.fillText(l, cx, y);
    y += 62;
  });
  if (from.trim()) {
    ctx.font = 'italic 46px Nunito, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`— ${from.trim()}`, tx + tw, Math.max(y + 40, H - 150));
  }
  ctx.textAlign = 'center';
  ctx.globalAlpha = 0.7;
  ctx.font = '26px Nunito, Arial, sans-serif';
  ctx.fillText('🎄 WebTech · ярмарка 2027', cx, H - 90);
  ctx.globalAlpha = 1;
  return canvas;
}

/** Копирует картинку открытки в буфер обмена (вставляется в мессенджер). */
export async function copyCanvas(canvas) {
  if (!navigator.clipboard?.write || !window.ClipboardItem) throw new Error('Браузер не умеет копировать картинки');
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}
