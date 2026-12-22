import React, { useEffect, useMemo, useRef, useState } from 'react';
import { niceTicks } from './forecastMath';
import { longDate } from './dates';

const WIDTH = 1180;
const HEIGHT = 300;
const PLOT = { left: 52, right: 14, top: 16, bottom: 28 };
const money = value => `$${value.toFixed(2)}`;

export default function ShockTimeline() {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const scroller = useRef(null);
  useEffect(() => {
    let live = true;
    import('./data/shocks.json').then(module => {
      if (!live) return;
      setData(module.default);
      const { shocks } = module.default;
      setSelected((shocks.findLast(item => item.label) ?? shocks.at(-1))?.date);
    }).catch(() => {});
    return () => { live = false; };
  }, []);

  const chart = useMemo(() => {
    if (!data) return null;
    const times = data.weekly.map(([date]) => Date.parse(date));
    const ticks = niceTicks(0, Math.max(...data.weekly.map(([, price]) => price)), 5);
    const x = time => PLOT.left + (time - times[0]) / (times.at(-1) - times[0]) * (WIDTH - PLOT.left - PLOT.right);
    const y = price => PLOT.top + (ticks.at(-1) - price) / ticks.at(-1) * (HEIGHT - PLOT.top - PLOT.bottom);
    const first = new Date(times[0]).getUTCFullYear();
    const last = new Date(times.at(-1)).getUTCFullYear();
    const years = Array.from({ length: last - first }, (_, index) => first + 1 + index).filter(year => year % 5 === 0);
    return { x, y, ticks, years, line: data.weekly.map(([, price], index) => `${x(times[index]).toFixed(1)},${y(price).toFixed(1)}`).join(' ') };
  }, [data]);
  // Keep the chosen shock in view where the chart is wider than the screen.
  useEffect(() => {
    const box = scroller.current;
    if (!box || !chart || !selected) return;
    box.scrollLeft = chart.x(Date.parse(selected)) / WIDTH * box.scrollWidth - box.clientWidth / 2;
  }, [chart, selected]);
  if (!chart) return <section className="lab-card"><h2>The shock detector</h2><p className="lab-lead">Loading price history…</p></section>;

  const { shocks, hormuz_start: missed } = data;
  const active = shocks.find(item => item.date === selected);
  const position = shocks.indexOf(active);
  const years = new Date(data.weekly.at(-1)[0]).getUTCFullYear() - new Date(data.weekly[0][0]).getUTCFullYear();
  const step = change => setSelected(shocks[(position + change + shocks.length) % shocks.length].date);

  return <section className="lab-card" aria-labelledby="shock-title">
    <div className="lab-card-head"><h2 id="shock-title">{shocks.length} shocks in {years} years, found without reading the news</h2>
      <div className="shock-nav"><button type="button" onClick={() => step(-1)}>Earlier</button><button type="button" onClick={() => step(1)}>Later</button></div></div>
    <p className="lab-lead">The detector flags a day when oil moves at least four times more than recent days suggested. The names were added afterwards.{missed.score < 4 && ` It missed the start of the 2026 closure: prices climbed for weeks, and even the wildest day, ${longDate(missed.date)}, was only ${missed.score} times larger.`}</p>
    <div className="table-scroll" ref={scroller}><svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="shock-chart" role="group" aria-label="WTI price history with detected shocks">
      {chart.ticks.map(tick => <g key={tick}><line x1={PLOT.left} x2={WIDTH - PLOT.right} y1={chart.y(tick)} y2={chart.y(tick)} className="chart-gridline" /><text x={PLOT.left - 7} y={chart.y(tick) + 4} textAnchor="end" className="chart-label">${tick}</text></g>)}
      {chart.years.map(year => <text key={year} x={chart.x(Date.UTC(year, 0, 1))} y={HEIGHT - 7} textAnchor="middle" className="chart-label">{year}</text>)}
      <polyline points={chart.line} className="shock-line" />
      {shocks.map(item => {
        const cx = chart.x(Date.parse(item.date));
        const cy = chart.y(item.after);
        const up = item.move_pct > 0;
        const size = item.date === selected ? 10 : 6.5;
        return <g key={item.date} className={`shock-mark ${up ? 'up' : 'down'} ${item.date === selected ? 'selected' : ''}`} role="button" tabIndex={0}
          aria-label={`${longDate(item.date)}: ${item.label ?? 'unnamed shock'}, ${item.move_pct}%`} aria-pressed={item.date === selected}
          onClick={() => setSelected(item.date)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(item.date); } }}>
          <circle cx={cx} cy={cy} r="13" fill="transparent" />
          <path d={up ? `M${cx},${cy - size} l${size},${size * 1.6} h${-2 * size} z` : `M${cx},${cy + size} l${size},${-size * 1.6} h${-2 * size} z`} />
        </g>;
      })}
    </svg></div>
    {active && <div className="shock-detail" aria-live="polite">
      <div><span>{longDate(active.date)}</span><strong>{active.label ?? 'Not matched to one event'}</strong>{active.source && <a href={active.source} target="_blank" rel="noreferrer">Source ↗</a>}</div>
      <div><span>Move that day</span><strong>{active.move_pct > 0 ? '▲ +' : '▼ −'}{Math.abs(active.move_pct).toFixed(1)}%</strong></div>
      <div><span>Price</span><strong>{money(active.before)} → {money(active.after)}</strong></div>
      <div><span>Versus a normal day</span><strong>{Math.abs(active.score).toFixed(1)}× larger</strong></div>
    </div>}
    <p className="lab-note">▲ jump · ▼ drop. Weekly prices are drawn; detection uses daily prices. A flag counts only if futures moved too. Flags within 20 trading days of each other are merged into the largest. 20 April 2020, when WTI closed below zero, is left out because a percentage change cannot cross zero.</p>
  </section>;
}
