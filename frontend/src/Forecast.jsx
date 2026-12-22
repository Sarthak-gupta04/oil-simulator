import React, { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import forecast from './data/forecast.json';
import snapshot from './data/market_snapshot.json';
import FanChart from './FanChart';
import BeatTheModel from './BeatTheModel';
import ShockTimeline from './ShockTimeline';
import { chanceBelow, formatChance, priceBuckets, rangeFor } from './forecastMath';
import './explorers.css';
import { longDate } from './dates';

const HORIZONS = [['5', '1 week'], ['20', '1 month'], ['60', '3 months']];
const MODELS = {
  long_run: ['Long-run average', 'Baseline'],
  last_20: ['Last 20 days', 'Baseline'],
  ewma: ['Weighted average (EWMA)', 'Statistics'],
  garch: ['GARCH(1,1)', 'Statistics'],
  har: ['HAR regression', 'Machine learning'],
  boosting: ['Gradient boosting', 'Machine learning'],
  lstm: ['LSTM neural network', 'Deep learning'],
  blend: ['Blend: HAR + boosting + LSTM', 'Ensemble'],
  no_change: ['Price stays the same', 'Baseline'],
  ridge: ['Ridge regression', 'Machine learning'],
  forest: ['Random forest', 'Machine learning'],
};
const money = (value, digits = 2) => `$${value.toFixed(digits)}`;
const signed = value => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}%`;
const ordinal = place => `${place}${{ 1: 'st', 2: 'nd', 3: 'rd' }[place] ?? 'th'}`;

function HorizonPicker({ value, onChange, label }) {
  return <div className="lab-picker" role="group" aria-label={label}>{HORIZONS.map(([id, name]) =>
    <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{name}</button>)}</div>;
}

function OddsChart({ horizon, low, high, price }) {
  const buckets = useMemo(() => priceBuckets(horizon, low, high, 5), [horizon, low, high]);
  const most = Math.max(...buckets.map(item => item.chance));
  const step = 520 / buckets.length;
  return <><svg viewBox="0 0 520 124" className="odds-chart" role="img" aria-label={`Chance of WTI ending in each $5 step between $${low} and $${high}`}>
    {buckets.map((item, index) => <rect key={item.from} x={index * step + 1} width={Math.max(1, step - 2)} rx="3" y={100 - item.chance / most * 94} height={Math.max(1, item.chance / most * 94)} className={item.from >= price ? 'above' : ''}><title>{`$${item.from} to $${item.to}: ${formatChance(item.chance)}`}</title></rect>)}
    {[0, 0.25, 0.5, 0.75, 1].map(share => <text key={share} x={share * 520} y="118" textAnchor={share === 0 ? 'start' : share === 1 ? 'end' : 'middle'} className="chart-label">${Math.round(low + share * (high - low))}</text>)}
  </svg><p className="odds-caption">Taller bars are more likely prices. Blue bars are above your price.</p></>;
}

function ChanceTool() {
  const [days, setDays] = useState('20');
  const [price, setPrice] = useState(Math.round(forecast.price / 5) * 5);
  const horizon = forecast.horizons[days];
  const below = chanceBelow(horizon, price);
  const above = 1 - below;
  const low = Math.max(5, Math.floor(forecast.horizons['60'].prices[0] / 5) * 5);
  const high = Math.ceil(forecast.horizons['60'].prices.at(-1) / 5) * 5;
  return <section className="lab-card" aria-labelledby="chance-title">
    <div className="lab-card-head"><h2 id="chance-title">What are the odds?</h2><HorizonPicker value={days} onChange={setDays} label="How far ahead" /></div>
    <p className="lab-lead">Pick any price. The model gives the chance that WTI ends above it.</p>
    <label className="lab-slider" htmlFor="chance-price">Price <strong>{money(price, 0)}</strong></label>
    <input id="chance-price" type="range" min={low} max={high} step="1" value={price} onChange={event => setPrice(Number(event.target.value))} />
    <div className="chance-result" aria-live="polite">
      <div><strong>{formatChance(above)}</strong><span>chance of ending above {money(price, 0)}</span></div>
      <div className="chance-bar" aria-hidden="true"><i style={{ width: `${above * 100}%` }} /></div>
      <small>{formatChance(below)} chance of ending below, {HORIZONS.find(([id]) => id === days)[1]} after {longDate(forecast.data_through)}</small>
    </div>
    <OddsChart horizon={horizon} low={low} high={high} price={price} />
  </section>;
}

function SkillRow({ row, limit, chosen, columns }) {
  const [name, kind] = MODELS[row.model];
  const width = Math.min(50, Math.abs(row.skill_pct) / limit * 50);
  return <tr className={chosen ? 'chosen' : ''}>
    <th scope="row">{name}{chosen && <em>Used on this site</em>}<small>{kind}</small></th>
    <td className="skill-cell"><span className="skill-track" aria-hidden="true"><i className={row.skill_pct < 0 ? 'worse' : 'better'} style={{ width: `${width}%`, left: row.skill_pct < 0 ? `${50 - width}%` : '50%' }} /></span><strong>{signed(row.skill_pct)}</strong></td>
    {columns.map(([key, render]) => <td key={key}>{render(row)}</td>)}
  </tr>;
}

function Scoreboard() {
  const [task, setTask] = useState('range');
  const [days, setDays] = useState('20');
  const isRange = task === 'range';
  const rows = isRange ? forecast.test.ranges[days] : forecast.test.points;
  const count = isRange ? forecast.test.days[days] : forecast.test.point_days;
  const ordered = [...rows].sort((a, b) => b.skill_pct - a.skill_pct);
  const place = ordered.findIndex(row => row.model === 'lstm') + 1;
  const limit = Math.max(1, ...rows.map(row => Math.abs(row.skill_pct))) * 1.05;
  const proof = row => row.p_value == null ? '–' : row.p_value < 0.05
    ? <span className="proof yes"><Check size={14} /> Yes</span> : <span className="proof no"><X size={14} /> Not proven</span>;
  const columns = isRange
    ? [['coverage', row => `${row.coverage_80_pct.toFixed(0)}%`], ['proof', proof]]
    : [['mae', row => money(row.mae_usd)], ['direction', row => row.direction_pct == null ? '–' : `${row.direction_pct.toFixed(0)}%`], ['proof', proof]];
  const beaten = forecast.test.points.filter(row => row.model !== 'no_change' && row.skill_pct > 0 && row.p_value < 0.05).length;

  return <section className="lab-card" aria-labelledby="score-title">
    <div className="lab-card-head"><h2 id="score-title">Which model wins?</h2>
      <div className="lab-picker" role="group" aria-label="What is being predicted"><button type="button" aria-pressed={isRange} onClick={() => setTask('range')}>Price range</button><button type="button" aria-pressed={!isRange} onClick={() => setTask('point')}>Exact price</button></div></div>
    <p className="lab-lead">{isRange
      ? `How far could the price move? This is what the forecast above answers. The best model is ${ordered[0].skill_pct.toFixed(1)}% better than the baseline, and the neural network came ${ordinal(place)} of ${rows.length}.`
      : `Where exactly will the price be in a month? ${beaten === 0 ? 'No model proved better than guessing that nothing changes, so this site does not publish a single-price prediction.' : `${beaten} of 4 models beat guessing that nothing changes.`}`}</p>
    {isRange && <HorizonPicker value={days} onChange={setDays} label="Forecast length" />}
    <div className="table-scroll"><table className="lab-table">
      <thead><tr><th scope="col">Model</th><th scope="col">{isRange ? 'Versus “last 20 days”' : 'Versus “no change”'}</th>
        {isRange ? <th scope="col">Inside its 80% range</th> : <><th scope="col">Average miss</th><th scope="col">Direction right</th></>}<th scope="col">Real edge?</th></tr></thead>
      <tbody>{ordered.map(row => <SkillRow key={row.model} row={row} limit={limit} columns={columns} chosen={isRange && row.model === forecast.model} />)}</tbody>
    </table></div>
    <p className="lab-note">Tested on {count.toLocaleString('en-US')} days since {forecast.test.from.slice(0, 4)}. Each year, models were trained only on earlier years. The model used here was picked on 2005–2015 results, before looking at these. “Real edge” means under a 5% chance that the gain is luck (Diebold–Mariano test).</p>
  </section>;
}

function Calibration() {
  const size = 300;
  const place = value => 40 + value / 100 * (size - 62);
  const points = forecast.calibration;
  const [active, setActive] = useState(null);
  const worst = Math.max(...points.map(item => Math.abs(item.expected_pct - item.observed_pct)));
  const byYear = [...forecast.coverage_by_year].sort((a, b) => a.coverage_pct - b.coverage_pct);
  const [low, high] = [byYear[0], byYear.at(-1)];
  return <section className="lab-card" aria-labelledby="calibration-title">
    <h2 id="calibration-title">When it says 80%, is it 80%?</h2>
    <p className="lab-lead">On the diagonal, the stated odds match what really happened. The largest gap is {worst.toFixed(1)} percentage points. Single years vary more: the 80% range held {low.coverage_pct.toFixed(0)}% of the time in {low.year} and {high.coverage_pct.toFixed(0)}% in {high.year}.</p>
    <div className="calibration-wrap"><svg viewBox={`0 0 ${size} ${size}`} className="calibration-chart" role="img" aria-label={`Calibration of one-month forecasts. Largest gap between stated and observed frequency: ${worst.toFixed(1)} percentage points.`}>
      {[0, 25, 50, 75, 100].map(tick => <g key={tick}><line x1={place(0)} x2={place(100)} y1={size - place(tick)} y2={size - place(tick)} className="chart-gridline" /><text x={place(0) - 6} y={size - place(tick) + 4} textAnchor="end" className="chart-label">{tick}%</text><text x={place(tick)} y={size - 14} textAnchor="middle" className="chart-label">{tick}%</text></g>)}
      <line x1={place(0)} y1={size - place(0)} x2={place(100)} y2={size - place(100)} className="calibration-ideal" />
      <polyline className="wti-line" points={points.map(item => `${place(item.expected_pct)},${size - place(item.observed_pct)}`).join(' ')} />
      {points.map(item => <g key={item.expected_pct} onPointerEnter={() => setActive(item)} onPointerLeave={() => setActive(null)}><circle cx={place(item.expected_pct)} cy={size - place(item.observed_pct)} r="11" fill="transparent" /><circle cx={place(item.expected_pct)} cy={size - place(item.observed_pct)} r={active === item ? 6 : 4} className="wti-point" /></g>)}
    </svg></div>
    <p className="lab-note" aria-live="polite">{active ? <>Model said <strong>{active.expected_pct}%</strong> of prices would land below its line. In fact <strong>{active.observed_pct}%</strong> did.</> : 'Across: the odds the model gave. Up: how often it happened. One-month forecasts since 2016.'}</p>
  </section>;
}

function LiveRecord() {
  const rows = forecast.log.flatMap(entry => Object.entries(entry.ranges).map(([days, item]) => ({ ...item, days, from: entry.from, issued: entry.issued_on })));
  return <section className="lab-card" aria-labelledby="record-title">
    <h2 id="record-title">The public record</h2>
    <p className="lab-lead">Every forecast is saved when it is made and never edited. The result is filled in once the date passes.</p>
    <div className="table-scroll"><table className="lab-table">
      <thead><tr><th scope="col">Prices up to</th><th scope="col">Looking ahead</th><th scope="col">80% range</th><th scope="col">What happened</th></tr></thead>
      <tbody>{rows.toReversed().slice(0, 12).map(row => <tr key={`${row.from}-${row.days}`}>
        <th scope="row">{longDate(row.from)}<small>Saved {longDate(row.issued)}</small></th><td>{HORIZONS.find(([id]) => id === row.days)[1]}</td><td>{money(row.low)} – {money(row.high)}</td>
        <td>{row.actual == null ? 'Waiting' : <span className={`proof ${row.actual >= row.low && row.actual <= row.high ? 'yes' : 'no'}`}>{row.actual >= row.low && row.actual <= row.high ? <Check size={14} /> : <X size={14} />} {money(row.actual)}</span>}</td></tr>)}</tbody>
    </table></div>
  </section>;
}

export default function Forecast() {
  const [days, setDays] = useState('20');
  const range = rangeFor(forecast.horizons[days]);
  const history = useMemo(() => snapshot.wti_history.filter(item => item.date <= forecast.data_through), []);
  const [name] = MODELS[forecast.model];
  const chosen = forecast.test.ranges['20'].find(row => row.model === forecast.model);

  return <main className="explorer-page lab-page">
    <header className="explorer-hero"><div><p className="eyebrow">FORECAST</p><h1>Where could oil go next?</h1><p>An honest range instead of a lucky guess, from models trained and tested on {forecast.observations.toLocaleString('en-US')} days of real prices.</p></div></header>

    <section className="lab-card lab-hero" aria-labelledby="range-title">
      <div className="lab-hero-copy">
        <HorizonPicker value={days} onChange={setDays} label="How far ahead" />
        <h2 id="range-title">8 in 10 chance WTI is between</h2>
        <p className="lab-range">{money(range.low, 0)} <span>and</span> {money(range.high, 0)}</p>
        <p>{HORIZONS.find(([id]) => id === days)[1]} after {longDate(forecast.data_through)}, when oil closed at {money(forecast.price)}.</p>
        <dl>
          <div><dt>Model</dt><dd>{name}</dd></div>
          <div><dt>In testing</dt><dd>{chosen.coverage_80_pct.toFixed(0)}% of one-month prices landed inside the range</dd></div>
        </dl>
      </div>
      <FanChart history={history} fan={forecast.fan} days={Number(days)} past={Number(days) === 5 ? 40 : 90} />
    </section>

    <div className="lab-columns"><ChanceTool /><BeatTheModel /></div>
    <Scoreboard />
    <div className="lab-columns"><Calibration /><LiveRecord /></div>
    <ShockTimeline />

    <section className="lab-card" aria-labelledby="built-title">
      <h2 id="built-title">How it works</h2>
      <ol className="lab-steps">
        <li><strong>Learn how jumpy oil is.</strong> Models read recent price swings, the gap between Brent and WTI, and how far prices sit below their high. The LSTM reads the last 60 days in order.</li>
        <li><strong>Never peek ahead.</strong> For each test year, a model sees only days whose outcome was already known before that year began.</li>
        <li><strong>Correct for its own mistakes.</strong> Ranges are widened or narrowed using the model’s earlier errors, so 80% means 80%.</li>
        <li><strong>Keep the losers visible.</strong> Every model is scored against a simple baseline and shown above, including those that failed.</li>
      </ol>
      <p className="lab-note">What it cannot do: it sees only prices, so it does not know about wars, sanctions or OPEC meetings until they move the market. Not trading advice. Data: <a href={snapshot.sources.wti} target="_blank" rel="noreferrer">EIA daily spot prices</a>, {forecast.data_from.slice(0, 4)}–{forecast.data_through.slice(0, 4)}. <a href="https://github.com/Sarthak-gupta04/oil-simulator/tree/main/ml" target="_blank" rel="noreferrer">Read the code</a>.</p>
    </section>
  </main>;
}
