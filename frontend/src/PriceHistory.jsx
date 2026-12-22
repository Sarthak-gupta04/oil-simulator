import React, { useMemo, useState } from 'react';
import { shortMonth, shortDate } from './dates';

const WIDTH = 720;
const HEIGHT = 280;
const PLOT = { left: 52, right: 18, top: 20, bottom: 38 };
const money = value => value == null ? 'No observation' : `$${value.toFixed(2)}`;

function nearestIndex(points, time) {
  let low = 0;
  let high = points.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (points[middle].time < time) low = middle + 1;
    else high = middle;
  }
  if (low > 0 && Math.abs(points[low - 1].time - time) < Math.abs(points[low].time - time)) return low - 1;
  return low;
}

export default function PriceHistory({ wtiHistory = [], brentHistory = [], sources, shocks = [] }) {
  const [period, setPeriod] = useState('1Y');
  const [selectedIndex, setSelectedIndex] = useState(null);
  const chart = useMemo(() => {
    const latestDate = [wtiHistory.at(-1)?.date, brentHistory.at(-1)?.date].filter(Boolean).sort().at(-1);
    if (!latestDate) return null;
    const days = { '1M': 30, '1Y': 365, '5Y': 366 * 5 }[period];
    const cutoff = new Date(`${latestDate}T00:00:00Z`);
    cutoff.setUTCDate(cutoff.getUTCDate() - days);
    const byDate = new Map();
    for (const [key, history] of [['wti', wtiHistory], ['brent', brentHistory]]) {
      for (const item of history) {
        if (item.date < cutoff.toISOString().slice(0, 10)) continue;
        const record = byDate.get(item.date) || { date: item.date, time: Date.parse(`${item.date}T00:00:00Z`) };
        record[key] = item.usd_per_barrel;
        byDate.set(item.date, record);
      }
    }
    const points = [...byDate.values()].sort((a, b) => a.time - b.time);
    if (points.length < 2) return null;
    const prices = points.flatMap(point => [point.wti, point.brent]).filter(Number.isFinite);
    const minimum = Math.floor((Math.min(...prices) - 4) / 10) * 10;
    const maximum = Math.ceil((Math.max(...prices) + 4) / 10) * 10;
    const firstTime = points[0].time;
    const lastTime = points.at(-1).time;
    const plotWidth = WIDTH - PLOT.left - PLOT.right;
    const plotHeight = HEIGHT - PLOT.top - PLOT.bottom;
    const x = time => PLOT.left + (time - firstTime) / (lastTime - firstTime) * plotWidth;
    const y = price => PLOT.top + (maximum - price) / (maximum - minimum) * plotHeight;
    const path = key => points.filter(point => Number.isFinite(point[key])).map((point, index) => `${index ? 'L' : 'M'}${x(point.time).toFixed(1)},${y(point[key]).toFixed(1)}`).join(' ');
    return { points, minimum, maximum, firstTime, lastTime, x, y, wtiPath: path('wti'), brentPath: path('brent') };
  }, [wtiHistory, brentHistory, period]);

  if (!chart) return <section className="data-panel"><h2>Price history unavailable</h2><p>The next data refresh can restore the chart.</p></section>;
  const activeIndex = Math.min(selectedIndex ?? chart.points.length - 1, chart.points.length - 1);
  const selected = chart.points[activeIndex];
  const plotWidth = WIDTH - PLOT.left - PLOT.right;
  const plotHeight = HEIGHT - PLOT.top - PLOT.bottom;
  const cursorX = chart.x(selected.time);
  const marks = shocks.map(item => ({ ...item, time: Date.parse(`${item.date}T00:00:00Z`) })).filter(item => item.time >= chart.firstTime && item.time <= chart.lastTime).map((item, index) => ({ ...item, number: index + 1 }));
  const choosePoint = event => {
    const rect = event.currentTarget.getBoundingClientRect();
    const svgX = (event.clientX - rect.left) / rect.width * WIDTH;
    const fraction = Math.max(0, Math.min(1, (svgX - PLOT.left) / plotWidth));
    const time = chart.firstTime + fraction * (chart.lastTime - chart.firstTime);
    setSelectedIndex(nearestIndex(chart.points, time));
  };

  return <section className="data-panel history-panel" aria-label="Historical WTI and Brent oil prices">
    <div className="panel-heading"><div><p className="eyebrow">PRICE HISTORY</p><h2>WTI and Brent history</h2></div><div className="period-options" aria-label="Chart period">{['1M', '1Y', '5Y'].map(option => <button key={option} type="button" aria-pressed={period === option} onClick={() => { setPeriod(option); setSelectedIndex(null); }}>{option}</button>)}</div></div>
    <div className="selected-prices"><strong>{shortDate(selected.date)}</strong><span className="wti-legend">WTI {money(selected.wti)}</span><span className="brent-legend">Brent {money(selected.brent)}</span></div>
    <svg className="history-chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`Observed oil prices from ${chart.points[0].date} to ${chart.points.at(-1).date}. Use the date slider below to inspect values.`}>
      {[0, 0.5, 1].map(fraction => {
        const price = chart.maximum - fraction * (chart.maximum - chart.minimum);
        const axisY = chart.y(price);
        return <g key={fraction}><line x1={PLOT.left} y1={axisY} x2={WIDTH - PLOT.right} y2={axisY} className="chart-gridline"/><text x={PLOT.left - 9} y={axisY + 4} textAnchor="end" className="chart-label">${price.toFixed(0)}</text></g>;
      })}
      <path d={chart.brentPath} className="brent-line" />
      <path d={chart.wtiPath} className="wti-line" />
      {marks.map(item => <g key={item.date} className="history-mark"><title>{`${item.label}, ${shortDate(item.date)}`}</title><circle cx={chart.x(item.time)} cy={PLOT.top + 5} r="7" /><text x={chart.x(item.time)} y={PLOT.top + 8.5} textAnchor="middle">{item.number}</text><line x1={chart.x(item.time)} x2={chart.x(item.time)} y1={PLOT.top + 13} y2={PLOT.top + plotHeight} /></g>)}
      <line x1={cursorX} y1={PLOT.top} x2={cursorX} y2={PLOT.top + plotHeight} className="chart-cursor" />
      {['wti', 'brent'].map(key => Number.isFinite(selected[key]) && <circle key={key} cx={cursorX} cy={chart.y(selected[key])} r="5" className={`${key}-point`} />)}
      <text x={PLOT.left} y={HEIGHT - 8} className="chart-label">{shortMonth(chart.points[0].date)}</text>
      <text x={PLOT.left + plotWidth / 2} y={HEIGHT - 8} textAnchor="middle" className="chart-label">{shortMonth(chart.points[Math.floor(chart.points.length / 2)].date)}</text>
      <text x={WIDTH - PLOT.right} y={HEIGHT - 8} textAnchor="end" className="chart-label">{shortMonth(chart.points.at(-1).date)}</text>
      <rect x={PLOT.left} y={PLOT.top} width={plotWidth} height={plotHeight} fill="transparent" onPointerMove={choosePoint} onClick={choosePoint} />
    </svg>
    {marks.length > 0 && <ol className="history-marks">{marks.map(item => <li key={item.date}><b>{item.number}</b>{item.label}, {shortDate(item.date)}</li>)}</ol>}
    <label className="chart-slider-label" htmlFor="history-date">Explore date</label>
    <input id="history-date" className="history-slider" type="range" min="0" max={chart.points.length - 1} step="1" value={activeIndex} onChange={event => setSelectedIndex(Number(event.target.value))} />
    <p className="data-source">USD per barrel · Daily observations · <a href={sources.wti} target="_blank" rel="noreferrer">EIA WTI</a> · <a href={sources.brent} target="_blank" rel="noreferrer">EIA Brent</a></p>
  </section>;
}
