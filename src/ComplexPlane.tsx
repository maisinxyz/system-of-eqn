import { useState } from 'react';
import { type C } from './solver';

// Validated categorical palette (light surface), fixed order — one slot per variable, max 8.
const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
const SIZE = 440, PAD = 44, MID = SIZE / 2, R = MID - PAD;

const fmt = (x: number) => { if (!Number.isFinite(x)) return '—'; const s = Number(x.toPrecision(5)).toString(); return s === '-0' ? '0' : s; };
function niceStep(max: number) {
  const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw)), f = raw / mag;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
}
const jPart = (x: number) => x === 1 ? 'j' : x === -1 ? '−j' : `${fmt(x)}j`;
const rect = (re: number, im: number) => im === 0 ? fmt(re) : re === 0 ? jPart(im) : `${fmt(re)} ${im < 0 ? '−' : '+'} ${jPart(Math.abs(im))}`;

/** Argand diagram: each solution drawn as a phasor from the origin, with its angle arc and magnitude. */
export function ComplexPlane({ variables, values }: { variables: string[]; values: C[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const points = values.map((v, i) => ({ name: variables[i], color: SERIES[i % SERIES.length], ...v.approx() }));
  const finite = points.filter(p => Number.isFinite(p.mag));
  const max = Math.max(...finite.map(p => Math.max(Math.abs(p.re), Math.abs(p.im))), 0);
  const step = max > 0 ? niceStep(max * 1.12) : 1, extent = Math.max(step, Math.ceil(max * 1.12 / step) * step);
  const sx = (x: number) => MID + (x / extent) * R, sy = (y: number) => MID - (y / extent) * R;
  const ticks: number[] = []; for (let t = -extent; t <= extent + step / 2; t += step) ticks.push(Math.round(t / step) * step);
  const active = hover === null ? null : points[hover];

  return <details className="complex-plane panel" open>
    <summary><span>Complex plane</span><span className="plane-sub">Each solution as a phasor: length = magnitude, arc = angle</span></summary>
    <div className="plane-body">
      <div className="plane-chart">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Complex plane showing ${points.map(p => `${p.name} = ${rect(p.re, p.im)}, magnitude ${fmt(p.mag)}, angle ${fmt(p.deg)} degrees`).join('; ')}`}>
          {ticks.map(t => <g key={t}>
            <line x1={sx(t)} x2={sx(t)} y1={PAD} y2={SIZE - PAD} className={t === 0 ? 'axis' : 'grid'} />
            <line y1={sy(t)} y2={sy(t)} x1={PAD} x2={SIZE - PAD} className={t === 0 ? 'axis' : 'grid'} />
            {t !== 0 && <text x={sx(t)} y={MID + 15} className="tick" textAnchor="middle">{fmt(t)}</text>}
            {t !== 0 && <text x={MID - 7} y={sy(t) + 3.5} className="tick" textAnchor="end">{fmt(t)}j</text>}
          </g>)}
          <text x={SIZE - PAD + 6} y={MID + 4} className="axis-label">Re</text>
          <text x={MID} y={PAD - 10} className="axis-label" textAnchor="middle">Im</text>
          {points.map((p, i) => {
            if (!Number.isFinite(p.mag) || p.mag === 0) return null;
            const x = sx(p.re), y = sy(p.im), dim = hover !== null && hover !== i;
            const r = 34 + i * 15, a = p.deg * Math.PI / 180, mid = a / 2;
            const showAngle = points.length <= 4 || hover === i;
            const arc = Math.abs(p.deg) > 0.01 ? `M ${MID + r} ${MID} A ${r} ${r} 0 0 ${p.deg > 0 ? 0 : 1} ${MID + r * Math.cos(a)} ${MID - r * Math.sin(a)}` : '';
            const len = Math.hypot(x - MID, y - MID) || 1, ox = (x - MID) / len, oy = (y - MID) / len;
            return <g key={i} className={dim ? 'dim' : ''} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}>
              {arc && <path d={arc} fill="none" stroke={p.color} strokeWidth={1.5} strokeDasharray="4 3" />}
              <line x1={MID} y1={MID} x2={x} y2={y} stroke={p.color} strokeWidth={2} strokeLinecap="round" />
              {hover === i && <text x={(MID + x) / 2 - oy * 10} y={(MID + y) / 2 + ox * 10 + 4} className="mag-label" textAnchor="middle">|{p.name}| = {fmt(p.mag)}</text>}
              {arc && showAngle && <text x={MID + (r + 9) * Math.cos(mid)} y={MID - (r + 9) * Math.sin(mid) + 4} className="angle-label" fill={p.color} textAnchor={Math.cos(mid) < -0.3 ? 'end' : 'start'}>{fmt(Number(p.deg.toFixed(1)))}°</text>}
              <circle cx={x} cy={y} r={5} fill={p.color} stroke="white" strokeWidth={2} />
              <circle cx={x} cy={y} r={14} fill="transparent" />
              <text x={x + ox * 13} y={y + oy * 13 + 4} className="point-label" textAnchor={ox > 0.3 ? 'start' : ox < -0.3 ? 'end' : 'middle'}>{p.name}</text>
            </g>;
          })}
        </svg>
        {active && <div className="plane-tooltip" style={{ left: `${(sx(active.re) / SIZE) * 100}%`, top: `${(sy(active.im) / SIZE) * 100}%`, transform: `translate(${active.re >= 0 ? '16px' : 'calc(-100% - 16px)'}, ${active.im >= 0 ? 'calc(-100% + 6px)' : '-6px'})` }}>
          <strong><i style={{ background: active.color }} />{active.name}</strong>
          <span>{rect(active.re, active.im)}</span>
          <span>|{active.name}| = {fmt(active.mag)}</span>
          <span>∠ {fmt(active.deg)}°</span>
        </div>}
      </div>
      <table className="plane-legend">
        <thead><tr><th>Variable</th><th>Rectangular</th><th>Magnitude</th><th>Angle</th></tr></thead>
        <tbody>{points.map((p, i) => <tr key={i} className={hover === i ? 'active' : ''} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
          <td><i style={{ background: p.color }} />{p.name}</td><td>{rect(p.re, p.im)}</td><td>{fmt(p.mag)}</td><td>{p.mag === 0 ? '—' : `${fmt(p.deg)}°`}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </details>;
}
