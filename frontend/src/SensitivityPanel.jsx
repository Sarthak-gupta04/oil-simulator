import React from 'react';
import { scenarioPrice } from './scenarioMath';

const money = value => `$${value.toFixed(2)}`;

export default function SensitivityPanel({ scenarios, observedWti, dollarsPerMbd, onRateChange }) {
  return <section className="data-panel feature-panel sensitivity-panel" id="sensitivity" aria-label="Scenario price response sensitivity">
    <div className="panel-heading"><div><p className="eyebrow">05 · ASSUMPTION SENSITIVITY</p><h2>How much does the assumption matter?</h2></div><span className="small-badge">Illustrative</span></div>
    <p className="panel-intro">Change the assumed WTI response to a 1 mb/d net demand shift. The displayed span uses $2 and $10 responses; it is not a confidence interval or market forecast.</p>
    <label className="feature-label" htmlFor="price-response">Assumed response <strong>${dollarsPerMbd}/barrel per 1 mb/d</strong></label>
    <input id="price-response" type="range" min="2" max="10" step="1" value={dollarsPerMbd} onChange={event => onRateChange(Number(event.target.value))} />
    <div className="sensitivity-grid">{['A', 'B'].map(id => { const low = scenarioPrice(observedWti, scenarios[id], 2); const high = scenarioPrice(observedWti, scenarios[id], 10); return <div key={id}><span>Scenario {id} assumption span</span><strong>{money(Math.min(low, high))}–{money(Math.max(low, high))}</strong><small>Selected response: {money(scenarioPrice(observedWti, scenarios[id], dollarsPerMbd))}</small></div>; })}</div>
  </section>;
}
