import React, { useMemo, useState } from 'react';
import { niceTicks } from './forecastMath';
import { useWidth } from './useWidth';
import { shortDay } from './dates';

const money = value => `$${value.toFixed(2)}`;
const BANDS = [['p05', 'p95', '90% range', 0.12], ['p10', 'p90', '80% range', 0.2], ['p25', 'p75', '50% range', 0.34]];

/** Recent prices followed by a forecast range that widens with time. */
export default function FanChart({ history, fan, days = 60, past = 90 }) {
  const [box, width] = useWidth(860);
  const height = width < 560 ? 250 : 340;
  const [active, setActive] = useState(null);
  const { plot, before, after, ticks, x, y, now, total, band } = useMemo(() => {
    const plot = { left: 42, right: 62, top: 16, bottom: 30 };
    const before = history.slice(-past);
    const after = fan.slice(0, days + 1);
    const values = [...before.map(item => item.usd_per_barrel), ...after.flatMap(item => [item.p05, item.p95])];
    const ticks = niceTicks(Math.min(...values), Math.max(...values), 5);
    const total = before.length - 1 + days;
    const x = index => plot.left + index / total * (width - plot.left - plot.right);
    const y = value => plot.top + (ticks.at(-1) - value) / (ticks.at(-1) - ticks[0]) * (height - plot.top - plot.bottom);
    const now = before.length - 1;
    const band = (low, high) => [
      ...after.map(item => `${x(now + item.day)},${y(item[high])}`),
      ...after.toReversed().map(item => `${x(now + item.day)},${y(item[low])}`)].join(' ');
    return { plot, before, after, ticks, x, y, now, total, band };
  }, [history, fan, days, past, width, height]);

  const end = after.at(-1);
  const tight = x(total) - x(now) < 90; // the two dates would touch
  const point = active == null ? null : active <= now
    ? { x: x(active), date: before[active].date, rows: [['Observed', money(before[active].usd_per_barrel)]] }
    : { x: x(active), date: after[active - now].date, rows: [['80% range', `${money(after[active - now].p10)} – ${money(after[active - now].p90)}`], ['Middle', money(after[active - now].p50)]] };
  const move = event => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = ((event.clientX - box.left) / box.width * width - plot.left) / (width - plot.left - plot.right);
    setActive(Math.round(Math.max(0, Math.min(1, share)) * total));
  };
  const onKey = event => {
    const change = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!change) return;
    event.preventDefault();
    setActive(current => Math.max(0, Math.min(total, (current ?? now) + change)));
  };

  return <figure className="fan-chart" ref={box}>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" tabIndex={0} onKeyDown={onKey} onBlur={() => setActive(null)}
      onPointerMove={move} onPointerDown={move} onPointerLeave={() => setActive(null)}
      aria-label={`WTI price and forecast range. In ${days} trading days the 80% range is ${money(end.p10)} to ${money(end.p90)}. Use the arrow keys to read values.`}>
      {ticks.map(tick => <g key={tick}><line x1={plot.left} x2={width - plot.right} y1={y(tick)} y2={y(tick)} className="chart-gridline" /><text x={plot.left - 8} y={y(tick) + 4} textAnchor="end" className="chart-label">${tick}</text></g>)}
      {BANDS.map(([low, high, name, opacity]) => <polygon key={name} points={band(low, high)} fill="#38bdf8" opacity={opacity} />)}
      <polyline className="fan-middle" points={after.map(item => `${x(now + item.day)},${y(item.p50)}`).join(' ')} />
      <polyline className="wti-line" points={before.map((item, index) => `${x(index)},${y(item.usd_per_barrel)}`).join(' ')} />
      <line x1={x(now)} x2={x(now)} y1={plot.top} y2={height - plot.bottom} className="fan-now" />
      <circle cx={x(now)} cy={y(before.at(-1).usd_per_barrel)} r="5" className="wti-point" />
      <g className="fan-end"><text x={x(total) + 7} y={y(end.p90) + 4}>{money(end.p90)}</text><text x={x(total) + 7} y={y(end.p10) + 4}>{money(end.p10)}</text></g>
      <text x={plot.left} y={height - 8} className="chart-label">{shortDay(before[0].date)}</text>
      <text x={x(now)} y={height - 8} textAnchor={tight ? 'end' : 'middle'} className="chart-label">{shortDay(before.at(-1).date)}</text>
      <text x={tight ? x(now) + 8 : x(total)} y={height - 8} textAnchor={tight ? 'start' : 'end'} className="chart-label">{shortDay(end.date)}</text>
      {point && <line x1={point.x} x2={point.x} y1={plot.top} y2={height - plot.bottom} className="chart-cursor" />}
    </svg>
    {point && <div className="chart-tip" style={{ left: `${Math.min(82, Math.max(12, point.x / width * 100))}%` }}><small>{shortDay(point.date)}</small>{point.rows.map(([name, value]) => <span key={name}>{name} <strong>{value}</strong></span>)}</div>}
    <figcaption className="fan-legend"><span><i className="line" />Observed WTI</span><span><i className="middle" />Middle estimate</span>{BANDS.toReversed().map(([, , name, opacity]) => <span key={name}><i style={{ background: '#38bdf8', opacity: opacity + 0.25 }} />{name}</span>)}</figcaption>
  </figure>;
}
