import { memo } from 'react';
import { ElephantHead, toneStyle } from './Elephant.jsx';

// Слоник-танцор для ярмарки: собран из частей (ноги, туловище, голова, руки), каждую двигает CSS.
// Показывается вместо стоящего слоника, пока играет музыка (см. .dance-art в styles.css).
// Ноги — в (0, 0), смотрит вправо, рост ~95 единиц; scale подгоняет под рисунок ElephantArt.

function Arm({ side }) {
  return (
    <g transform={`translate(${side > 0 ? 12 : -10} -48)`}>
      <g className={side > 0 ? 'dz-armF' : 'dz-armB'}>
        <path d="M0 0Q4 12 2 23" fill="none" stroke="#2b1712" strokeWidth="9.5" strokeLinecap="round" />
        <path d="M0 0Q4 12 2 23" fill="none" style={{ stroke: 'var(--ep-body)' }} strokeWidth="6.5" strokeLinecap="round" />
        <circle cx="2" cy="23.5" r="4.4" style={{ fill: 'var(--ep-light)' }} stroke="#2b1712" strokeWidth="1.3" />
      </g>
    </g>
  );
}

function Leg({ side, boot }) {
  return (
    <g transform={`translate(${side * 7} -27)`}>
      <g className={side > 0 ? 'dz-legF' : 'dz-legB'}>
        <rect x="-6" y="0" width="12" height="24" rx="5.5" style={{ fill: side > 0 ? 'var(--ep-body)' : 'var(--ep-dark)' }} />
        <path d="M-7 17h14v6a3 3 0 0 1 -3 3h-8a3 3 0 0 1 -3 -3z" fill={boot} opacity={side > 0 ? 1 : 0.8} />
      </g>
    </g>
  );
}

function DanceFellaImpl({ look, scarf, scale = 1.75 }) {
  return (
    <g transform={`scale(${scale})`} style={toneStyle(look.tone)}>
      <ellipse cx="0" cy="1" rx="22" ry="4" fill="rgba(0, 0, 0, .18)" />
      <g className="dz-rig">
        <Leg side={-1} boot={scarf} />
        <g className="dz-body">
          <Arm side={-1} />
          <path d="M-19 -34q-9 2 -10 -8" fill="none" style={{ stroke: 'var(--ep-dark)' }} strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="0" cy="-42" rx="21" ry="22" style={{ fill: 'var(--ep-body)' }} />
          <ellipse cx="6" cy="-37" rx="12" ry="14" style={{ fill: 'var(--ep-light)' }} opacity=".8" />
          <g transform="translate(6 -76)">
            <g className="dz-head">
              <g transform="scale(1.05)">
                <ElephantHead scarf={scarf} look={look} />
              </g>
            </g>
          </g>
          <Arm side={1} />
        </g>
        <Leg side={1} boot={scarf} />
      </g>
    </g>
  );
}

// перерисовываются, только когда меняются их данные (а не при каждом рендере ярмарки)
export const DanceFella = memo(DanceFellaImpl);
