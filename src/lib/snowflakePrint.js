// Печать снежинки: квадратный лист в натуральную величину, на котором сразу видно,
// по каким линиям его сложить и какие места вырезать (заштрихованы). Сверху — короткая инструкция.
// Снежинка симметрична относительно всех сгибов, поэтому после складывания заштрихованные
// места всех слоёв совпадают — режем по рисунку верхнего слоя.
import {
  DEFAULT_RAYS, FOLDS, MIRROR_A, paperPath, R, buildSnowflakeSvg, cutClipPath, cutPath, exactClipPath, findIslands, islandPath, maskCutPaths, mirrorB, slitMarkup, wedgeAngle,
} from './snowflake.js';

const SQUARE_MM = 180;
const RADIUS_MM = 85; // снежинка чуть меньше половины квадрата — остаётся место для номеров линий
const MM = RADIUS_MM / R; // мм в одной единице снежинки
const HALF = SQUARE_MM / 2 / MM; // половина стороны квадрата в единицах снежинки
const rad = (d) => (d * Math.PI) / 180;

// чем позже сгиб, тем мельче пунктир — различимо и на чёрно-белом принтере
const FOLD_STYLE = {
  1: { dash: '7 3', width: 0.7 },
  2: { dash: '4 2.5', width: 0.55 },
  3: { dash: '2 2', width: 0.45 },
  4: { dash: '0.8 1.6', width: 0.45 },
};

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function sheetSvg(cuts, rays, fold) {
  const h = HALF;
  const paths = cuts.map((c) => `<path d="${cutPath(c.pts, c.open)}"/>`).join('');
  const copies = Array.from({ length: rays }, (_, i) => `<use href="#s" transform="rotate(${(360 * i) / rays})"/>`).join('');

  const a = wedgeAngle(rays);
  const lines = fold.lines
    .map((order, k) => {
      const ang = rad(-90 + k * a);
      const [dx, dy] = [Math.cos(ang), Math.sin(ang)];
      const st = FOLD_STYLE[order] || FOLD_STYLE[4];
      const L = h * 1.5;
      const d = h - 5.5; // номер у края квадрата, за пределами снежинки
      const badge = ([x, y]) =>
        `<g transform="translate(${(x * d).toFixed(2)} ${(y * d).toFixed(2)})"><circle r="3.4" fill="#fff" stroke="#000" stroke-width=".4"/>` +
        `<text y="1.5" text-anchor="middle" font-size="4.4" font-weight="700">${order}</text></g>`;
      return (
        `<line x1="${-dx * L}" y1="${-dy * L}" x2="${dx * L}" y2="${dy * L}" stroke="#000" stroke-width="${st.width}" stroke-dasharray="${st.dash}"/>` +
        badge([dx, dy]) + badge([-dx, -dy])
      );
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-h} ${-h} ${2 * h} ${2 * h}" width="${SQUARE_MM}mm" height="${SQUARE_MM}mm" font-family="sans-serif">
  <defs>
    <pattern id="hatch" patternUnits="userSpaceOnUse" width="2.6" height="2.6" patternTransform="rotate(45)">
      <rect width="2.6" height="2.6" fill="#e9e9e9"/><line x1="0" y1="0" x2="0" y2="2.6" stroke="#7a7a7a" stroke-width=".55"/>
    </pattern>
    <mask id="m" maskUnits="userSpaceOnUse" x="-130" y="-130" width="260" height="260">
      <rect x="-130" y="-130" width="260" height="260" fill="#fff"/>
      <g fill="#000">
        ${maskCutPaths(cuts, rays).map((c) => `<path d="${c.d}"/>`).join('')}
        <g id="i" clip-path="url(#x)">${slitMarkup(cuts)}${islandPath(findIslands(cuts, rays))}</g>
        <use href="#i" transform="${MIRROR_A}"/><use href="#i" transform="${mirrorB(rays)}"/>
      </g>
    </mask>
    <clipPath id="x"><path d="${cutClipPath(rays)}"/></clipPath>
    <clipPath id="xe"><path d="${exactClipPath(rays)}"/></clipPath>
    <g id="c" clip-path="url(#xe)">${paths}</g>
    <clipPath id="k"><path d="${paperPath(rays)}"/></clipPath>
    <clipPath id="sq"><rect x="${-h}" y="${-h}" width="${2 * h}" height="${2 * h}"/></clipPath>
    <path id="w" d="${paperPath(rays)}" fill="#fff" mask="url(#m)"/>
    <g id="o" clip-path="url(#k)" fill="none" stroke="#000" stroke-width=".35">
      <use href="#c"/><use href="#c" transform="${MIRROR_A}"/><use href="#c" transform="${mirrorB(rays)}"/>
    </g>
    <g id="s"><use href="#w"/><use href="#w" transform="${MIRROR_A}"/><use href="#o"/><use href="#o" transform="${MIRROR_A}"/></g>
  </defs>
  <rect x="${-h}" y="${-h}" width="${2 * h}" height="${2 * h}" fill="url(#hatch)"/>
  <circle r="${R}" fill="none" stroke="#000" stroke-width=".35"/>
  ${copies}
  <g clip-path="url(#sq)">${lines}</g>
  <rect x="${-h}" y="${-h}" width="${2 * h}" height="${2 * h}" fill="none" stroke="#000" stroke-width=".8"/>
</svg>`;
}

export function printTemplate({ cuts, rays = DEFAULT_RAYS, title }) {
  const fold = FOLDS.find((f) => f.rays === rays) || FOLDS.find((f) => f.rays === DEFAULT_RAYS);
  const preview = buildSnowflakeSvg({ cuts, rays, paper: '#cfe3f5', bg: null }, 'pv');
  const steps = [
    'Вырежи квадрат по сплошной рамке.',
    ...fold.steps,
    'Вырежи заштрихованные места сразу через все слои — рисунок виден на верхнем слое.',
    'Аккуратно разверни снежинку!',
  ];

  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Nunito', system-ui, sans-serif; color: #111; }
  .top { display: flex; gap: 6mm; align-items: flex-start; margin-bottom: 6mm; }
  .text { flex: 1; min-width: 0; }
  h1 { font-size: 18pt; margin: 0 0 1mm; }
  .sub { color: #555; margin: 0 0 2.5mm; font-size: 9.5pt; }
  ol { margin: 0; padding-left: 5mm; font-size: 11.5pt; line-height: 1.35; }
  li { margin-bottom: 0.8mm; }
  .preview { flex: none; width: 34mm; text-align: center; font-size: 8.5pt; color: #555; }
  .preview svg { width: 34mm; height: 34mm; display: block; margin-bottom: 1mm; }
  .legend { font-size: 8.5pt; color: #555; margin-top: 2mm; }
  .legend i { display: inline-block; width: 7mm; height: 3mm; vertical-align: -0.5mm; margin: 0 1mm 0 3mm; border: .2mm solid #000;
    background: repeating-linear-gradient(45deg, #e9e9e9 0 .9mm, #7a7a7a .9mm 1.3mm); }
  .sheet { display: flex; justify-content: center; }
</style></head><body>
  <div class="top">
    <div class="text">
      <h1>${escapeHtml(title)}</h1>
      <p class="sub">${fold.label}, ${rays * 2} слоёв. Печатай в масштабе 100% на тонкой бумаге.</p>
      <ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
      <div class="legend"><i></i>— вырезать&nbsp;&nbsp;&nbsp;- - -&nbsp; линия сгиба, цифра — по порядку</div>
    </div>
    <div class="preview">${preview}Так получится</div>
  </div>
  <div class="sheet">${sheetSvg(cuts, rays, fold)}</div>
</body></html>`;

  // печатаем через скрытый iframe — без всплывающих окон
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  doc.open();
  doc.write(html);
  doc.close();
  const win = iframe.contentWindow;
  const cleanup = () => setTimeout(() => iframe.remove(), 500);
  win.addEventListener('afterprint', cleanup);
  setTimeout(() => {
    win.focus();
    win.print();
  }, 300);
  setTimeout(() => iframe.isConnected && iframe.remove(), 120000);
}
