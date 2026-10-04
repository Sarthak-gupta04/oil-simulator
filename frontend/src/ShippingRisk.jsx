import React, { useState } from 'react';
import { Link } from 'react-router-dom';

export default function ShippingRisk({ data, routeId, shipping, onShippingChange, onSelectRoute, onApplyLoss }) {
  const [applied, setApplied] = useState(false);
  const { delayedPercent, unavailable } = shipping;
  const route = data.routes.find(item => item.id === routeId) || data.routes[0];
  const exposed = Math.round(route.flow_mbd * delayedPercent) / 100;
  const maxUnavailable = Math.min(2, Math.floor(exposed * 10) / 10);
  const assumedLoss = Math.min(unavailable, maxUnavailable);
  const selectRoute = id => { onSelectRoute(id); onShippingChange(current => ({ ...current, unavailable: 0 })); setApplied(false); };

  return <section className="data-panel feature-panel" id="shipping-risk" aria-label="Oil shipping disruption scenario">
    <div className="panel-heading"><div><p className="eyebrow">02 · SHIPPING ROUTES</p><h2>Where oil transit is exposed</h2></div><span className="small-badge">EIA {data.period}</span></div>
    <p className="panel-intro">Select a chokepoint on the globe or below. EIA estimates petroleum liquids passing each route in {data.period}; these are historical transit volumes, not current outages.</p>
    <Link className="feature-action shipping-detail-link" to={`/shipping?route=${route.id}`}>Explore 0–100% closures, duration, and buffers →</Link>
    <div className="route-list">{data.routes.map(item => <button key={item.id} type="button" aria-pressed={item.id === route.id} onClick={() => selectRoute(item.id)}><span>{item.name}</span><strong>{item.flow_mbd.toFixed(1)} mb/d</strong></button>)}</div>
    <div className="shipping-calculator">
      <label htmlFor="route-delay">Hypothetical share delayed <strong>{delayedPercent}%</strong></label><input id="route-delay" type="range" min="0" max="25" step="1" value={delayedPercent} onChange={event => { onShippingChange(current => ({ ...current, delayedPercent: Number(event.target.value) })); setApplied(false); }} />
      <div className="feature-result"><div><span>Transit exposed at {route.name}</span><strong>{exposed.toFixed(2)} mb/d</strong></div></div>
      <label htmlFor="route-unavailable">Assumed oil actually unavailable <strong>{assumedLoss.toFixed(1)} mb/d</strong></label><input id="route-unavailable" type="range" min="0" max={maxUnavailable} step="0.1" value={assumedLoss} disabled={maxUnavailable === 0} onChange={event => { onShippingChange(current => ({ ...current, unavailable: Number(event.target.value) })); setApplied(false); }} />
      <button className="feature-action" type="button" onClick={() => { onApplyLoss(assumedLoss); setApplied(true); }}>Use unavailable amount in scenario B</button>
      {applied && <p className="inline-confirmation" role="status">Scenario B now includes {assumedLoss.toFixed(1)} mb/d of hypothetical shipping loss.</p>}
    </div>
    <p className="data-source">Transit may be rerouted or delayed rather than lost, and routes can overlap. The second slider is your scenario assumption, capped by the exposed volume. It is not an EIA estimate of supply loss. <a href={data.source} target="_blank" rel="noreferrer">EIA chokepoint analysis</a></p>
  </section>;
}
