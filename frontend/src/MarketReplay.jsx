import React, { useMemo, useState } from 'react';
import { scenarioPrice } from './scenarioMath';

const money = value => `$${value.toFixed(2)}`;
const MS_DAY = 86400000;

export default function MarketReplay({ history = [], scenarios, dollarsPerMbd, source, replayDate, replayScenarioId, onReplayDate, onReplayScenario }) {
  const [revealed, setRevealed] = useState(false);
  const pairs = useMemo(() => history.map((start, startIndex) => {
    const target = Date.parse(`${start.date}T00:00:00Z`) + 30 * MS_DAY;
    const finish = history.find((point, pointIndex) => pointIndex > startIndex && Date.parse(`${point.date}T00:00:00Z`) >= target);
    return finish ? { start, finish } : null;
  }).filter(Boolean), [history]);
  if (!pairs.length) return <section className="data-panel feature-panel"><h2>Market replay unavailable</h2></section>;
  const sharedIndex = replayDate ? pairs.findIndex(pair => pair.start.date === replayDate) : -1;
  const selectedIndex = sharedIndex >= 0 ? sharedIndex : Math.max(0, pairs.length - 260);
  const { start, finish } = pairs[selectedIndex];
  const estimate = scenarioPrice(start.usd_per_barrel, scenarios[replayScenarioId], dollarsPerMbd);
  const actual = finish.usd_per_barrel;
  const difference = Math.abs(estimate - actual);

  return <section className="data-panel feature-panel" id="market-replay" aria-label="Historical oil price replay">
    <div className="panel-heading"><div><p className="eyebrow">03 · HISTORICAL REPLAY</p><h2>What happened 30 days later?</h2></div><span className="small-badge">EIA WTI history</span></div>
    <p className="panel-intro">Choose a past observation. Your selected scenario is applied to that day's WTI price; reveal the observed price roughly 30 days later. This comparison does not establish what caused the change.</p>
    <label className="feature-label" htmlFor="replay-date">Starting date <strong>{start.date}</strong></label>
    <input id="replay-date" type="range" min="0" max={pairs.length - 1} value={selectedIndex} onChange={event => { onReplayDate(pairs[Number(event.target.value)].start.date); setRevealed(false); }} />
    <div className="replay-cards"><div><span>Observed starting WTI</span><strong>{money(start.usd_per_barrel)}</strong></div><div><label htmlFor="replay-scenario">Apply scenario</label><select id="replay-scenario" value={replayScenarioId} onChange={event => { onReplayScenario(event.target.value); setRevealed(false); }}><option value="A">Scenario A</option><option value="B">Scenario B</option></select></div><div><span>Illustrative estimate</span><strong>{money(estimate)}</strong></div></div>
    <button className="feature-action" type="button" onClick={() => setRevealed(true)}>{revealed ? 'Outcome revealed' : 'Reveal observed outcome'}</button>
    {revealed && <div className="replay-outcome" role="status"><div><span>Observed on {finish.date}</span><strong>{money(actual)}</strong></div><p>Your illustrative estimate differs by {money(difference)} per barrel. Markets change for many reasons; this is a learning comparison, not model validation.</p></div>}
    <p className="data-source"><a href={source} target="_blank" rel="noreferrer">EIA daily WTI spot prices</a> · Nearest available trading day on or after the 30-day target.</p>
  </section>;
}
