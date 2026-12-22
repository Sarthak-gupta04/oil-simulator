import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, Pause } from 'lucide-react';
import { prefersReducedMotion } from './motion';
import { DEEPEST, factAt } from './seabedMath';

const WIDTH = 1180;
const HEIGHT = 640;
const SURFACE = 84;
const y = depth => SURFACE + depth / DEEPEST * 470;
const metres = value => `${value.toLocaleString('en-US')} m`;

// Outline of the sea floor: shelf, slope down past the oil fields, then the
// flat abyssal plain. Depths are to scale, distances across are not.
const FLOOR = [[0, 120], [90, 160], [150, 900], [215, 2300], [300, 2450], [380, 2500], [440, 2900], [540, 2950], [610, 3800], [700, 4250], [900, 4320], [990, 4480], [1050, 5300], [1090, 5850], [1180, 6000]];
const floorPath = FLOOR.map(([x, depth]) => `${x},${y(depth).toFixed(1)}`).join(' ');
const floorAt = x => {
  const next = FLOOR.findIndex(point => point[0] >= x);
  const [[x1, d1], [x2, d2]] = [FLOOR[next - 1], FLOOR[next]];
  return y(d1 + (x - x1) / (x2 - x1) * (d2 - d1));
};
// The submarine moves away from land as it goes down, so it never hits the slope.
const PATH = [[0, 560], [2500, 700], [4000, 900], [4400, 1075], [DEEPEST, 1095]];
const submarineAt = depth => {
  const next = Math.max(1, PATH.findIndex(point => point[0] >= depth));
  const [[d1, x1], [d2, x2]] = [PATH[next - 1], PATH[next]];
  return x1 + (depth - d1) / (d2 - d1) * (x2 - x1);
};
const NODULES = Array.from({ length: 62 }, (_, index) => ({
  x: 712 + index * 7.5, r: 2.3 + (index * 7 % 5) * 0.55, lift: (index * 13 % 4) * 0.7,
})).filter(item => item.x < 905 || (item.x > 962 && item.x < 992) || item.x > 1096);

function OilSite({ x, depth, name, detail, ship }) {
  const reservoir = y(depth) + 92;
  return <g>
    {ship
      ? <path d={`M${x - 34},${SURFACE - 11} h68 l-8,15 h-52 z M${x - 25},${SURFACE - 11} v-13 h13 v13 M${x - 2},${SURFACE - 11} v-8 h22 v8`} fill="#cbd5e1" />
      : <path d={`M${x - 24},${SURFACE - 15} h48 v7 h-48 z M${x - 9},${SURFACE - 8} h18 v54 h-18 z M${x - 5},${SURFACE - 15} l5,-25 l5,25 z M${x + 10},${SURFACE - 15} v-10 h10 v10 z`} fill="#cbd5e1" />}
    <line x1={x} x2={x} y1={ship ? SURFACE + 4 : SURFACE + 46} y2={reservoir} stroke="#34d399" strokeWidth="2.5" />
    <ellipse cx={x} cy={reservoir + 9} rx="50" ry="13" fill="#052e25" stroke="#34d399" strokeWidth="1.5" />
    <text x={x} y={reservoir + 13} textAnchor="middle" className="dive-small">Oil in rock</text>
    <text x={x + 12} y={y(depth) - 25} className="dive-label">{name}</text>
    <text x={x + 12} y={y(depth) - 9} className="dive-small">{detail}</text>
  </g>;
}

/** A cross-section of the ocean: oil wells on one side, seabed minerals on the other. */
export default function SeabedDive() {
  const [depth, setDepth] = useState(0);
  const [diving, setDiving] = useState(false);
  const stage = useRef(null);
  const fact = factAt(depth);

  // On a phone only part of the drawing fits, so it slides along with the dive.
  useEffect(() => {
    const box = stage.current;
    box.scrollLeft = depth / DEEPEST * (box.scrollWidth - box.clientWidth);
  }, [depth]);

  useEffect(() => {
    if (!diving) return undefined;
    const timer = setInterval(() => setDepth(current => Math.min(DEEPEST, current + 40)), 70);
    return () => clearInterval(timer);
  }, [diving]);
  useEffect(() => { if (depth >= DEEPEST) setDiving(false); }, [depth]);

  const dive = () => {
    if (diving) { setDiving(false); return; }
    // Without motion, each press goes straight to the next stop.
    if (prefersReducedMotion()) { setDepth(fact.next ?? 0); return; }
    if (depth >= DEEPEST) setDepth(0);
    setDiving(true);
  };

  return <section className="lab-card dive" aria-labelledby="dive-title">
    <div className="dive-head"><h2 id="dive-title">Dive from the surface to the sea floor</h2><p className="lab-lead">Oil wells and seabed mining work in different places. Go down and see where each one happens.</p></div>
    <div className="dive-stage" ref={stage}><svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Cross-section of the ocean. Oil platforms drill into rock below water up to 2,900 metres deep. Mining ships collect loose nodules from the open sea floor 4,000 to 6,000 metres down.">
      <defs>
        <linearGradient id="dive-water" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#1181b8" /><stop offset="0.05" stopColor="#0b5f90" /><stop offset="0.2" stopColor="#07355c" /><stop offset="0.5" stopColor="#051c38" /><stop offset="1" stopColor="#030d1f" /></linearGradient>
        <linearGradient id="dive-rock" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#4a3d33" /><stop offset="1" stopColor="#1c1714" /></linearGradient>
      </defs>
      <rect width={WIDTH} height={SURFACE} fill="#081a30" />
      <rect y={SURFACE} width={WIDTH} height={HEIGHT - SURFACE} fill="url(#dive-water)" />
      <polygon points={`${floorPath} ${WIDTH},${HEIGHT} 0,${HEIGHT}`} fill="url(#dive-rock)" />
      <polyline points={floorPath} fill="none" stroke="#a08468" strokeWidth="2" />

      <OilSite x={260} depth={2430} name="Perdido" detail="2,450 m of water" />
      <OilSite x={490} depth={2925} name="Stones" detail="2,900 m, the deepest" ship />

      <path d={`M${885},${SURFACE - 13} h104 l-11,17 h-82 z M${895},${SURFACE - 13} v-15 h17 v15 M${930},${SURFACE - 13} l8,-34 l8,34 z`} fill="#fbbf24" />
      <path d={`M938,${SURFACE + 4} C 944,${y(1500)} 930,${y(3000)} 936,${y(4340) - 13}`} fill="none" stroke="#fbbf24" strokeWidth="2.5" />
      <rect x="918" y={y(4340) - 13} width="36" height="12" rx="4" fill="#fbbf24" />
      {NODULES.map(item => <circle key={item.x} cx={item.x} cy={floorAt(item.x) - item.r + item.lift} r={item.r} fill="#c9a36b" />)}
      <text x="922" y={y(2300)} textAnchor="end" className="dive-label">Mining ship and pipe</text>
      <text x="922" y={y(2300) + 17} textAnchor="end" className="dive-small">Lifts nodules, not oil</text>
      <text x="720" y={y(4400) + 34} className="dive-label">Metal nodules lie loose on the mud</text>
      <text x="720" y={y(4400) + 52} className="dive-small">4,000 to 6,000 m down, with no oil field below</text>

      {[1000, 2000, 3000, 4000, 5000].map(level => <text key={level} x={WIDTH - 12} y={y(level) + 4} textAnchor="end" className="dive-tick">{metres(level)}</text>)}
      <g style={{ transform: `translateY(${y(depth)}px)` }}>
        <line x1="0" x2={WIDTH} y1="0" y2="0" className="dive-line" />
        <g transform={`translate(${submarineAt(depth)} ${Math.min(0, y(5720) - y(depth))})`}><ellipse rx="21" ry="11" fill="#7dd3fc" /><circle cx="9" r="5" fill="#082f49" /><path d="M-21,0 l-9,-7 v14 z M-6,-10 v-6 h10 v6 z" fill="#7dd3fc" /></g>
      </g>
    </svg></div>
    <div className="dive-body">
      <div>
        <label className="lab-slider" htmlFor="dive-depth">Depth <strong>{metres(depth)}</strong></label>
        <input id="dive-depth" type="range" min="0" max={DEEPEST} step="50" value={depth} onChange={event => { setDiving(false); setDepth(Number(event.target.value)); }} />
        <div className="dive-actions"><button type="button" className="story-primary" onClick={dive}>{diving ? <Pause size={16} /> : <ArrowDownToLine size={16} />} {diving ? 'Pause' : 'Dive'}</button></div>
      </div>
      <div className="dive-fact" aria-live={diving ? 'off' : 'polite'}><span>{fact.range}</span><strong>{fact.title}</strong><p>{fact.text} {fact.source && <a href={fact.source} target="_blank" rel="noreferrer">Source ↗</a>}</p></div>
    </div>
  </section>;
}
