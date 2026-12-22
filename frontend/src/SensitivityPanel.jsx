import React from 'react';
import { RESPONSE_RANGE } from './scenarioMath';

const { min, max, step } = RESPONSE_RANGE;
const place = value => `${(Math.max(min, Math.min(max, value)) - min) / (max - min) * 100}%`;
const money = value => Math.abs(value) < 0.25 ? 'about $0' : `$${value.toFixed(1)}`;

/** Lets visitors set the price response, next to what real shocks showed. */
export default function SensitivityPanel({ dollarsPerMbd, onRateChange, events, hormuz }) {
  const calm = hormuz.quarters.find(item => item.quarter === '2025Q4');
  const shut = hormuz.quarters.find(item => item.quarter === '2026Q2');
  const real = [
    ...events.map(item => ({ name: item.name, year: item.date.slice(0, 4), lost: item.loss_mbd, rate: item.wti_usd_per_mbd, source: item.source })),
    { name: 'Hormuz closure', year: '2026', lost: hormuz.lost_production_mbd, rate: (shut.wti - calm.wti) / hormuz.lost_production_mbd, source: hormuz.lost_production_source },
  ];
  return <section className="data-panel feature-panel sensitivity-panel" id="sensitivity" aria-labelledby="sensitivity-title">
    <div className="panel-heading"><div><p className="eyebrow">THE KEY ASSUMPTION</p><h2 id="sensitivity-title">How strongly does oil react?</h2></div></div>
    <div className="response-layout">
      <div>
        <label className="feature-label" htmlFor="price-response">Price change for each million barrels a day of missing oil <strong>${dollarsPerMbd}</strong></label>
        <div className="response-track">
          <input id="price-response" type="range" min={min} max={max} step={step} value={dollarsPerMbd} onChange={event => onRateChange(Number(event.target.value))} />
          <div className="response-marks" aria-hidden="true">{real.filter(item => item.rate >= min && item.rate <= max).map(item => <i key={item.name} style={{ left: place(item.rate) }} title={`${item.name}: ${money(item.rate)}`} />)}</div>
          <div className="response-ends"><span>${min}</span><span>${max}</span></div>
        </div>
        <p className="data-source">Marks show real shocks. The default sits close to the largest one, Hormuz in 2026. After the Abqaiq attack oil came back within weeks, so the price rise faded.</p>
      </div>
      <table className="lab-table response-table">
        <thead><tr><th scope="col">Real shock</th><th scope="col">Oil lost</th><th scope="col">Price rise per 1 mb/d</th></tr></thead>
        <tbody>{real.map(item => <tr key={item.name}><th scope="row"><a href={item.source} target="_blank" rel="noreferrer">{item.name}</a> <small>{item.year}</small></th><td>{item.lost.toFixed(1)} mb/d</td><td>{money(item.rate)}</td></tr>)}</tbody>
      </table>
    </div>
    <p className="data-source">Hormuz compares quarterly averages; the others compare the month before with the 30 trading days after, in dollars of that year. Other news also moved prices, so treat these as a guide.</p>
  </section>;
}
