import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import data from './data/chokepoints.json';
import context from './data/shipping_context.json';
import snapshot from './data/market_snapshot.json';
import { DEFAULT_SHIPPING_CASE, normalizeShippingCase, shippingCsv, shippingOutcome, shippingSearch } from './shippingMath';
import './explorers.css';
import './shipping.css';

const Globe = lazy(() => import('react-globe.gl'));
const IDS = data.routes.map(route => route.id);
const KEY = 'oil-shipping-case-v1';
const CASES_KEY = 'oil-shipping-comparisons-v1';
const money = value => `$${value.toFixed(2)}`;
const signed = value => `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
const safe = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const findRoute = id => data.routes.find(route => route.id === id) || data.routes[1];
function load(key, fallback) { try { return JSON.parse(window.localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function store(key, value) { try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* Optional browser storage. */ } }
function initialCase() {
  const params = new URLSearchParams(window.location.search);
  const input = params.get('sc') === '1' ? Object.fromEntries(params) : params.has('route') ? { ...DEFAULT_SHIPPING_CASE, route: params.get('route') } : load(KEY, DEFAULT_SHIPPING_CASE);
  return normalizeShippingCase(input && typeof input === 'object' ? input : {}, IDS);
}
function initialComparisons() {
  const saved = load(CASES_KEY, []);
  return Array.isArray(saved) ? saved.slice(0, 3).filter(item => item && typeof item === 'object').map(item => normalizeShippingCase(item, IDS)) : [];
}
function Control({ name, label, value, suffix = '', min = 0, max, step = 1, onChange }) {
  return <div className="explorer-control"><label htmlFor={`shipping-${name}`}>{label}<strong>{value}{suffix}</strong></label><input id={`shipping-${name}`} type="range" min={min} max={max} step={step} value={value} onChange={event => onChange(name, Number(event.target.value))} /></div>;
}
function Trend({ rows }) {
  const max = Math.max(1, ...rows.map(row => row.shortfall));
  const min = Math.min(0, ...rows.map(row => row.netGap));
  const x = index => 45 + index / Math.max(1, rows.length - 1) * 610;
  const y = value => 185 - (value - min) / (max - min) * 155;
  const line = key => rows.map((row, index) => `${x(index)},${y(row[key])}`).join(' ');
  return <figure className="shipping-trend"><svg viewBox="0 0 690 225" role="img" aria-label={`Delivery shortfall and net balance gap across ${rows.length} days; values in million barrels per day`}><title>Daily shortfall under your assumptions</title><desc>Blue shows delivery shortfall after replacement supplies and inventories. Amber subtracts the separate demand reduction. The table below provides selected days.</desc>
    <line x1="45" y1={y(0)} x2="655" y2={y(0)} stroke="#52657d" strokeDasharray="4 4" />
    <text x="4" y="30">{max.toFixed(1)}</text><text x="8" y={y(0) - 5}>0</text>
    {min < 0 && <text x="4" y="190">{min.toFixed(1)}</text>}
    <polyline points={line('shortfall')} fill="none" stroke="#38bdf8" strokeWidth="3" />
    <polyline points={line('netGap')} fill="none" stroke="#fbbf24" strokeWidth="2" strokeDasharray="6 4" />
    <circle cx={x(rows.length - 1)} cy={y(rows.at(-1).shortfall)} r="4" fill="#38bdf8" />
    <text x="45" y="218">Day 1</text><text x="655" y="218" textAnchor="end">Day {rows.length}</text>
  </svg><figcaption><span><i className="cyan-dot" /> Delivery shortfall</span><span><i className="amber-dot" /> Net gap after demand reduction</span></figcaption></figure>;
}

export default function ShippingDisruptions() {
  const [model, setModel] = useState(initialCase);
  const [comparisons, setComparisons] = useState(initialComparisons);
  const [notice, setNotice] = useState('');
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(700);
  const globeBox = useRef(null);
  const globeRef = useRef(null);
  const route = findRoute(model.route);
  const info = context.routes[route.id];
  const period = route.id === 'panama' ? 'FY2025' : data.period;
  const result = useMemo(() => shippingOutcome(route.flow_mbd, model, snapshot.wti.usd_per_barrel), [route, model]);
  const points = useMemo(() => [...data.routes.map(item => ({ ...item, selected: item.id === route.id })), ...info.alternatives.map(item => ({ ...item, alternative: true }))], [route, info]);
  useEffect(() => { const observer = new ResizeObserver(entries => setWidth(entries[0].contentRect.width)); if (globeBox.current) observer.observe(globeBox.current); return () => observer.disconnect(); }, []);
  useEffect(() => store(KEY, model), [model]);
  useEffect(() => store(CASES_KEY, comparisons), [comparisons]);
  useEffect(() => { if (ready) globeRef.current?.pointOfView({ lat: route.lat, lng: route.lng, altitude: 1.8 }, 800); }, [route, ready]);
  const change = (name, value) => { setModel(current => normalizeShippingCase({ ...current, [name]: value }, IDS)); setNotice(''); };
  const comparisonRows = comparisons.map(item => { const selected = findRoute(item.route); return { model: item, route: selected, result: shippingOutcome(selected.flow_mbd, item, snapshot.wti.usd_per_barrel) }; });
  const exhaustionDay = model.stockBudget > 0 ? result.daily.find(row => row.remainingStocks < 1e-9)?.day : null;
  const selectedDays = [...new Set([1, 7, 30, 90, model.days, model.lag + 1, exhaustionDay, exhaustionDay ? exhaustionDay + 1 : null].filter(day => day && day <= model.days))].sort((a, b) => a - b);
  const share = `${window.location.origin}/shipping${shippingSearch(model)}`;
  const csv = shippingCsv(route, period, data.source, snapshot.wti, model, result);
  const saveCase = () => {
    if (comparisons.some(item => JSON.stringify(item) === JSON.stringify(model))) { setNotice('This case is already saved.'); return; }
    if (comparisons.length === 3) { setNotice('Three cases are saved. Remove one to save another.'); return; }
    setComparisons(current => [...current, { ...model }]); setNotice('Case saved for comparison below.');
  };
  const copyLink = async () => { try { await navigator.clipboard.writeText(share); setNotice('Scenario link copied.'); } catch { setNotice('Select and copy the scenario link below.'); } };

  return <main className="explorer-page shipping-page">
    <header className="explorer-hero"><div><p className="eyebrow">SHIPPING DISRUPTIONS</p><h1>What if an oil route closes?</h1><p>Interrupt 0–100% of a route’s normal transit. Explore how duration, alternative deliveries, inventories, and demand responses change the shortfall.</p></div><span className="explorer-pill">One route · hypothetical case</span></header>
    <div className="explorer-stat-grid" aria-live="polite">
      <div className="explorer-stat"><span>Transit interrupted</span><strong>{result.interrupted.toFixed(2)} mb/d</strong><small>{model.closure}% of {route.flow_mbd.toFixed(1)} mb/d · {period}</small></div>
      <div className="explorer-stat"><span>Average delivery shortfall</span><strong>{result.averageShortfall.toFixed(2)} mb/d</strong><small>After alternative supply and stock draws</small></div>
      <div className="explorer-stat"><span>Cumulative delivery shortfall</span><strong>{result.cumulativeShortfall.toFixed(1)} M bbl</strong><small>Across {model.days} days · before demand response</small></div>
      <div className="explorer-stat accent"><span>Price illustration</span><strong>{money(result.price)}</strong><small>WTI {snapshot.wti.date} + average net gap × response</small></div>
    </div>
    <div className="shipping-live-result" aria-label="Current scenario result"><span>{model.closure}% interrupted · {model.days} days</span><span>Average net gap <strong>{signed(result.averageGap)} mb/d</strong></span><span>Price illustration <strong>{money(result.price)}</strong></span></div>
    <div className="shipping-layout">
      <div className="shipping-map-column">
        <section className="explorer-card deepwater-map-card" aria-label="Shipping chokepoint globe">
          <div className="explorer-card-heading"><div><p className="eyebrow">CHOOSE A PASSAGE</p><h2>{route.name}</h2><p>Red: selected passage · Blue: other passages · Green: possible alternatives</p></div><span className="small-badge">EIA · {period}</span></div>
          <div className="shipping-globe" ref={globeBox} aria-label="Globe with approximate chokepoint and alternative locations"><Suspense fallback={<div className="route-fallback">Loading Earth…</div>}><Globe ref={globeRef} width={width} height={Math.max(330, Math.min(500, width * 0.65))} backgroundColor="rgba(0,0,0,0)" globeImageUrl="//unpkg.com/three-globe/example/img/earth-blue-marble.jpg" bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png" onGlobeReady={() => setReady(true)} pointsData={points} pointLat="lat" pointLng="lng" pointColor={point => point.alternative ? '#34d399' : point.selected ? '#fb7185' : '#38bdf8'} pointAltitude={point => point.selected ? 0.06 : 0.015} pointRadius={point => point.selected ? 0.8 : 0.4} pointLabel={point => `<div class="map-tooltip"><strong>${safe(point.name)}</strong><br>${point.alternative ? 'Possible alternative · capacity not assumed' : `${point.flow_mbd} mb/d · dated EIA transit`}<br>Approximate location</div>`} onPointClick={point => { if (!point.alternative) change('route', point.id); }} /></Suspense></div>
          <div className="shipping-route-picker">{data.routes.map(item => <button type="button" key={item.id} aria-pressed={route.id === item.id} onClick={() => change('route', item.id)}><span>{item.name}</span><small>{item.flow_mbd.toFixed(1)} mb/d</small></button>)}</div>
          <p className="shipping-map-note">Drag to rotate · Scroll to zoom. Markers locate passages and alternative export areas approximately; they do not trace tanker voyages.</p>
        </section>
        <section className="explorer-card shipping-evidence"><p className="eyebrow">ROUTE CONTEXT</p><h2>How could deliveries adapt?</h2><p>{info.note}</p><p><strong>Possible alternatives:</strong> {info.alternatives.map(item => item.name).join(' · ')}.</p><p>Set replacement deliveries below using your own assumption. A named alternative does not establish spare capacity, cargo compatibility, or delivery time.</p><a href={data.source} target="_blank" rel="noreferrer">EIA route evidence ↗</a><small>Publication: {context.publication} · Source checked: {context.checked}. Transit is petroleum and other liquids, including products; it is not solely crude oil.</small>{route.id === 'suez' && <p className="shipping-scope-note">This source combines Suez Canal and SUMED flows. A 100% setting interrupts both in this case. A canal-only estimate needs a separate canal flow baseline.</p>}{route.id === 'turkish' && <p className="shipping-scope-note">EIA’s 3.7 mb/d figure measures Dardanelles transit. Bosporus transit is a different volume; the model does not add them.</p>}</section>
      </div>
      <section className="explorer-card shipping-controls" aria-label="Shipping disruption assumptions"><p className="eyebrow">BUILD A CASE</p><h2>Closure and response</h2>
        <Control name="closure" label="Normal transit interrupted" value={model.closure} suffix="%" max={100} step={10} onChange={change} />
        <div className="closure-ticks" aria-hidden="true"><span>0% · Open</span><span>50%</span><span>100% · Fully interrupted</span></div>
        <Control name="days" label="Disruption duration" value={model.days} suffix=" days" min={1} max={90} onChange={change} />
        <div className="shipping-presets" aria-label="Duration presets">{[1, 7, 30, 90].map(day => <button key={day} type="button" aria-pressed={model.days === day} onClick={() => change('days', day)}>{day} {day === 1 ? 'day' : 'days'}</button>)}</div>
        <p className="control-note">The chosen percentage remains interrupted for the whole period. These settings describe reduced normal transit, rather than the physical width closed.</p>
        <div className="control-divider" /><h3>Alternative deliveries</h3>
        <Control name="reroute" label="Interrupted flow restored by alternatives" value={model.reroute} suffix="%" max={100} step={10} onChange={change} />
        <Control name="lag" label="Wait before alternative deliveries begin" value={model.lag} suffix=" days" max={90} onChange={change} />
        <Control name="extraSupply" label="Extra deliveries from other producers" value={model.extraSupply} suffix=" mb/d" max={5} step={0.1} onChange={change} />
        <p className="control-note">Alternative deliveries begin on day {model.lag + 1}. Extra producer deliveries are assumed available from day 1. Both are hypothetical, and replacement is capped at interrupted flow.</p>
        {route.id === 'hormuz' && result.interrupted * model.reroute / 100 > 4.7 && <p className="shipping-scope-note">Your restored flow exceeds EIA’s cited 4.7 mb/d potential Saudi/UAE bypass capacity. This assumption would require further alternatives; usable spare pipeline capacity may be lower.</p>}
        <div className="control-divider" /><h3>Inventory buffer</h3>
        <Control name="stockBudget" label="Available inventory budget" value={model.stockBudget} suffix=" million bbl" max={200} onChange={change} />
        <Control name="stockRate" label="Maximum daily inventory release" value={model.stockRate} suffix=" mb/d" max={5} step={0.1} onChange={change} />
        <p className="control-note">Both controls are needed for a release. The model draws only enough to cover a positive net gap and stops when the budget is exhausted.</p>
        <div className="control-divider" /><h3>Demand and price assumptions</h3>
        <Control name="demandReduction" label="Independent demand reduction" value={model.demandReduction} suffix=" mb/d" max={5} step={0.1} onChange={change} />
        <Control name="response" label="Price response per 1 mb/d net gap" value={model.response} suffix=" $/barrel" min={2} max={10} onChange={change} />
        <p className="control-note">Closure changes deliveries. Demand falls only by the amount you enter; the model does not estimate consumers’ reaction to price.</p>
        <button type="button" className="reset-button" onClick={() => { setModel({ ...DEFAULT_SHIPPING_CASE, route: model.route }); setNotice('Assumptions reset for this route.'); }}>Reset this route’s assumptions</button>
      </section>
    </div>
    <div className="explorer-bottom-grid shipping-results">
      <section className="explorer-card"><p className="eyebrow">FOLLOW THE BARRELS</p><h2>What remains unavailable?</h2><p>Average rates over {model.days} days. Inventory is allocated after the independent demand response.</p><dl className="shipping-waterfall"><div><dt>Transit interrupted</dt><dd>{result.interrupted.toFixed(2)} mb/d</dd></div><div><dt>Alternative deliveries restored</dt><dd>−{result.averageRerouted.toFixed(2)} mb/d</dd></div><div><dt>Extra producer deliveries used</dt><dd>−{result.averageExtraSupply.toFixed(2)} mb/d</dd></div><div><dt>Inventory releases used</dt><dd>−{result.averageStockDraw.toFixed(2)} mb/d</dd></div><div className="waterfall-total"><dt>Delivery shortfall</dt><dd>{result.averageShortfall.toFixed(2)} mb/d</dd></div><div><dt>Independent demand reduction</dt><dd>−{model.demandReduction.toFixed(2)} mb/d</dd></div><div className="waterfall-total"><dt>Net balance gap</dt><dd>{signed(result.averageGap)} mb/d</dd></div></dl><p>Stocks used: <strong>{result.stocksUsed.toFixed(1)} million barrels</strong>. Stock budget left: <strong>{result.last.remainingStocks.toFixed(1)} million barrels</strong>. Cumulative positive unmet demand: <strong>{result.cumulativeUnmet.toFixed(1)} million barrels</strong>.</p><p className="control-note">A positive net gap represents demand above the modeled available deliveries. This model does not infer a change in oil production, refinery output, freight rates, or retail fuel prices.</p></section>
      <section className="explorer-card"><p className="eyebrow">PRICE SENSITIVITY</p><h2>How strongly could the assumption matter?</h2><div className="shipping-price-span"><strong>{money(result.priceLow)} – {money(result.priceHigh)}</strong><span>Assumption span: $2–$10/barrel per 1 mb/d net gap</span></div><p>Selected response: <strong>{money(result.price)}</strong> ({signed(result.price - snapshot.wti.usd_per_barrel)} USD/barrel from WTI {money(snapshot.wti.usd_per_barrel)} on {snapshot.wti.date}).</p><p>Formula: dated WTI + average net gap × your price response. This is a sensitivity illustration, not a fitted forecast or statistical confidence interval.</p>{Math.abs(result.averageGap) > 2 && <p className="shipping-scope-note">Large stress case: this gap exceeds the dashboard’s usual 0–2 mb/d shipping range. The linear price response is extrapolated and does not capture a severe market shock.</p>}<p className="control-note">Transit includes crude, products, and other liquids; the WTI calculation treats them as a broad oil-market proxy. The {period} route baseline and {snapshot.wti.date} WTI observation come from different dates. This deliberately combines dated evidence with your hypothetical case; it is not a reconstruction of either period.</p><a href={snapshot.sources?.wti || 'https://www.eia.gov/dnav/pet/hist/RWTCD.htm'} target="_blank" rel="noreferrer">EIA WTI source ↗</a></section>
    </div>
    <section className="explorer-card shipping-timeline"><p className="eyebrow">DAY BY DAY</p><h2>When do the buffers help?</h2><p>Alternative deliveries begin after your waiting period. The inventory budget is finite. Each day of this fixed-duration case is calculated separately.</p><Trend rows={result.daily} /><div className="shipping-table-wrap"><table><caption>Selected days · flow in million barrels/day; inventory in million barrels</caption><thead><tr><th scope="col">Day</th><th scope="col">Alternatives</th><th scope="col">Inventory draw</th><th scope="col">Inventory left</th><th scope="col">Delivery shortfall</th><th scope="col">Net gap</th><th scope="col">Price illustration</th></tr></thead><tbody>{selectedDays.map(day => { const row = result.daily[day - 1]; return <tr key={day}><th scope="row">{day}</th><td>{row.rerouted.toFixed(2)}</td><td>{row.stockDraw.toFixed(2)}</td><td>{row.remainingStocks.toFixed(1)}</td><td>{row.shortfall.toFixed(2)}</td><td>{signed(row.netGap)}</td><td>{money(row.price)}</td></tr>; })}</tbody></table></div></section>
    <section className="explorer-card shipping-comparison"><p className="eyebrow">COMPARE AND SHARE</p><h2>Which case leaves the larger gap?</h2><p>Save up to three independent cases. Their results use the same dated WTI baseline. Cases are compared individually; the page does not add overlapping routes together.</p><div className="shipping-actions"><button type="button" className="explorer-action" onClick={saveCase}>Save current case</button><button type="button" className="reset-button" onClick={copyLink}>Copy scenario link</button><a className="explorer-action" href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download={`shipping-${route.id}-${model.closure}pct-${model.days}days.csv`}>Download daily CSV</a></div><p className="shipping-status" role="status">{notice}</p><label className="shipping-share-label" htmlFor="shipping-share-link">Scenario link</label><input id="shipping-share-link" className="shipping-share-link" readOnly value={share} onFocus={event => event.target.select()} />
      {comparisonRows.length ? <div className="shipping-table-wrap"><table><caption>Saved cases in this browser · recalculated against the displayed baselines</caption><thead><tr><th scope="col">Route / case</th><th scope="col">Mean shortfall</th><th scope="col">Mean net gap</th><th scope="col">Price illustration</th><th scope="col">Actions</th></tr></thead><tbody>{comparisonRows.map((item, index) => <tr key={index}><th scope="row">{item.route.name}<small>{item.model.closure}% · {item.model.days} days · {item.model.reroute}% restored after {item.model.lag} days</small></th><td>{item.result.averageShortfall.toFixed(2)} mb/d</td><td>{signed(item.result.averageGap)} mb/d</td><td>{money(item.result.price)}<small>{money(item.result.priceLow)} – {money(item.result.priceHigh)}</small></td><td><button type="button" className="reset-button" onClick={() => { setModel(item.model); setNotice('Saved case restored.'); }} aria-label={`Restore case ${index + 1}`}>Restore</button><button type="button" className="reset-button" onClick={() => { setComparisons(current => current.filter((_, position) => position !== index)); setNotice('Saved case removed.'); }} aria-label={`Remove case ${index + 1}`}>Remove</button></td></tr>)}</tbody></table></div> : <p className="control-note">Save a case, change the route or assumptions, and save again to compare.</p>}
    </section>
    <p className="explorer-sources">Baseline: <a href={data.source} target="_blank" rel="noreferrer">EIA world oil transit chokepoints</a>, 1H2025 except Panama FY2025. All closure, replacement, inventory, demand, and price-response controls are user assumptions. A cargo may traverse several passages, so transit totals cannot be summed into global lost supply.</p>
  </main>;
}
