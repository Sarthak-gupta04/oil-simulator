import React from 'react';
import { scenarioPrice } from './scenarioMath';

const money = value => `$${value.toFixed(2)}`;
const signedMoney = value => `${value >= 0 ? '+' : '−'}$${Math.abs(value).toFixed(2)}`;

function ScenarioCard({ id, scenario, observedWti, dollarsPerMbd, onChange }) {
  const price = scenarioPrice(observedWti, scenario, dollarsPerMbd);
  const change = price - observedWti;
  return <article className="scenario-option">
    <div className="scenario-option-head">
      <div><span className="eyebrow">SCENARIO {id}</span><strong>{id === 'A' ? 'Your first idea' : 'Your second idea'}</strong></div>
      <div className="scenario-price"><strong>{money(price)}</strong><small>{signedMoney(change)} from today’s price</small></div>
    </div>
    <label htmlFor={`demand-${id}`}>Demand change <strong>{scenario.demand > 0 ? '+' : ''}{scenario.demand.toFixed(1)} mb/d</strong></label>
    <input id={`demand-${id}`} type="range" min="-7" max="7" step="0.1" value={scenario.demand}
      onChange={event => onChange(id, 'demand', Number(event.target.value))} />
    <label htmlFor={`deepwater-${id}`}>Extra supply <strong>+{scenario.deepwater.toFixed(1)} mb/d</strong></label>
    <input id={`deepwater-${id}`} type="range" min="0" max="2" step="0.1" value={scenario.deepwater}
      onChange={event => onChange(id, 'deepwater', Number(event.target.value))} />
    <label htmlFor={`shipping-${id}`}>Oil stuck in shipping <strong>+{(scenario.shippingLoss || 0).toFixed(1)} mb/d</strong></label>
    <input id={`shipping-${id}`} type="range" min="0" max="2" step="0.1" value={scenario.shippingLoss || 0}
      onChange={event => onChange(id, 'shippingLoss', Number(event.target.value))} />
  </article>;
}

export default function ScenarioLab({ scenarios, observedWti, dollarsPerMbd, onChange, onReset }) {
  const a = scenarioPrice(observedWti, scenarios.A, dollarsPerMbd);
  const b = scenarioPrice(observedWti, scenarios.B, dollarsPerMbd);
  return <section className="scenario-lab" aria-label="Compare two hypothetical oil price scenarios">
    <div className="scenario-lab-head">
      <div><p className="eyebrow">SIMULATOR</p><h2>Run your own scenarios</h2></div>
      <button className="reset-button" type="button" onClick={onReset}>Reset</button>
    </div>
    <div className="scenario-options">
      <ScenarioCard id="A" scenario={scenarios.A} observedWti={observedWti} dollarsPerMbd={dollarsPerMbd} onChange={onChange} />
      <ScenarioCard id="B" scenario={scenarios.B} observedWti={observedWti} dollarsPerMbd={dollarsPerMbd} onChange={onChange} />
    </div>
    <div className="comparison-result">
      <strong>{money(Math.abs(a - b))} difference</strong>
      <span>{a === b ? 'Both scenarios show the same price.' : `Scenario ${a > b ? 'A' : 'B'} is higher.`}</span>
    </div>
    <p className="scenario-note">Starts from the latest WTI price of {money(observedWti)} and adds ${dollarsPerMbd} for each million barrels a day of missing oil. Change that number below.</p>
  </section>;
}
