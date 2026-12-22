import React from 'react';
import { Link } from 'react-router-dom';

export default function ShippingRisk({ data, routeId, shipping, onShippingChange, onSelectRoute, onApplyLoss }) {
  const { delayedPercent, unavailable } = shipping;
  const route = data.routes.find(item => item.id === routeId) || data.routes[0];
  const exposed = Math.round(route.flow_mbd * delayedPercent) / 100;
  const maxUnavailable = Math.min(2, Math.floor(exposed * 10) / 10);
  const assumedLoss = Math.min(unavailable, maxUnavailable);
  const selectRoute = id => { onSelectRoute(id); onShippingChange(current => ({ ...current, unavailable: 0 })); };

  return <section className="data-panel feature-panel" id="shipping-risk" aria-label="Oil shipping disruption scenario">
    <div className="panel-heading"><div><p className="eyebrow">SHIPPING ROUTES</p><h2>Where oil transit is exposed</h2></div><span className="small-badge">EIA {data.period}</span></div>
    <p className="panel-intro">Pick a chokepoint on the globe or below. Volumes are EIA averages for {data.period}.</p>
    <Link className="feature-action shipping-detail-link" to={`/shipping?route=${route.id}`}>Simulate closing this route →</Link>
    <div className="route-list">{data.routes.map(item => <button key={item.id} type="button" aria-pressed={item.id === route.id} onClick={() => selectRoute(item.id)}><span>{item.name}</span><strong>{item.flow_mbd.toFixed(1)} mb/d</strong></button>)}</div>
    <div className="shipping-calculator">
      <label htmlFor="route-delay">Share delayed <strong>{delayedPercent}%</strong></label><input id="route-delay" type="range" min="0" max="25" step="1" value={delayedPercent} onChange={event => { onShippingChange(current => ({ ...current, delayedPercent: Number(event.target.value) })); }} />
      <div className="feature-result"><div><span>Oil exposed at {route.name}</span><strong>{exposed.toFixed(2)} mb/d</strong></div></div>
      <label htmlFor="route-unavailable">Oil that cannot reroute <strong>{assumedLoss.toFixed(1)} mb/d</strong></label><input id="route-unavailable" type="range" min="0" max={maxUnavailable} step="0.1" value={assumedLoss} disabled={maxUnavailable === 0} onChange={event => { onShippingChange(current => ({ ...current, unavailable: Number(event.target.value) })); }} />
      <button className="feature-action" type="button" onClick={() => onApplyLoss(assumedLoss)}>Try in the simulator</button>
    </div>
    <p className="data-source">Delayed oil can often take another route, so only the last slider counts as lost. <a href={data.source} target="_blank" rel="noreferrer">EIA chokepoint analysis</a></p>
  </section>;
}
