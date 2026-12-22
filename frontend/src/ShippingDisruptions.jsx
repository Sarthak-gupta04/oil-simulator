import React, { useEffect, useMemo, useRef, useState } from 'react';
import data from './data/chokepoints.json';
import context from './data/shipping_context.json';
import snapshot from './data/market_snapshot.json';
import forecast from './data/forecast.json';
import EarthGlobe from './EarthGlobe';
import { averageBetween } from './forecastMath';
import { DEFAULT_SHIPPING_CASE, normalizeShippingCase, PRICE_SPAN, REAL_2026_CASE, shippingCsv, shippingOutcome, shippingSearch } from './shippingMath';
import './explorers.css';
import './shipping.css';

// Flow and price both start from the same calm period. Starting from today's
// price would count the 2026 closure twice, because it is already in there.
const CALM_PRICE = averageBetween(snapshot.wti_history, '2025-01-01', '2025-06-30') ?? snapshot.wti.usd_per_barrel;
const BASELINE = { usd_per_barrel: Number(CALM_PRICE.toFixed(2)), date: 'average, January to June 2025' };
const quarterPrice = name => forecast.hormuz.quarters.find(item => item.quarter === name).wti;
const REAL_RISE = quarterPrice('2026Q2') - quarterPrice('2025Q4');
const IDS = data.routes.map(route => route.id);
const KEY = 'oil-shipping-case-v2';
const CASES_KEY = 'oil-shipping-comparisons-v1';
const money = value => `$${value.toFixed(2)}`;
const minus = value => value > 0.004 ? `−${value.toFixed(2)}` : '0.00';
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
  return <figure className="shipping-trend"><svg viewBox="0 0 690 225" role="img" aria-label={`Still missing and net balance gap across ${rows.length} days; values in million barrels per day`}><title>Daily shortfall under your assumptions</title><desc>Blue shows delivery shortfall after replacement supplies and inventories. Amber subtracts the separate demand reduction. The table below provides selected days.</desc>
    <line x1="45" y1={y(0)} x2="655" y2={y(0)} stroke="#52657d" strokeDasharray="4 4" />
    <text x="4" y="30">{max.toFixed(1)}</text><text x="8" y={y(0) - 5}>0</text>
    {min < 0 && <text x="4" y="190">{min.toFixed(1)}</text>}
    <polyline points={line('shortfall')} fill="none" stroke="#38bdf8" strokeWidth="3" />
    <polyline points={line('netGap')} fill="none" stroke="#fbbf24" strokeWidth="2" strokeDasharray="6 4" />
    <circle cx={x(rows.length - 1)} cy={y(rows.at(-1).shortfall)} r="4" fill="#38bdf8" />
    <text x="45" y="218">Day 1</text><text x="655" y="218" textAnchor="end">Day {rows.length}</text>
  </svg><figcaption><span><i className="cyan-dot" /> Still missing</span><span><i className="amber-dot" /> After people use less</span></figcaption></figure>;
}

export default function ShippingDisruptions() {
  const [model, setModel] = useState(initialCase);
  const [comparisons, setComparisons] = useState(initialComparisons);
  const [notice, setNotice] = useState('');
  const globeRef = useRef(null);
  const route = findRoute(model.route);
  const info = context.routes[route.id];
  const period = route.id === 'panama' ? 'FY2025' : data.period;
  const result = useMemo(() => shippingOutcome(route.flow_mbd, model, BASELINE.usd_per_barrel), [route, model]);
  const points = useMemo(() => [...data.routes.map(item => ({ ...item, selected: item.id === route.id })), ...info.alternatives.map(item => ({ ...item, alternative: true }))], [route, info]);
  useEffect(() => store(KEY, model), [model]);
  useEffect(() => store(CASES_KEY, comparisons), [comparisons]);
  const view = useMemo(() => ({ lat: route.lat, lng: route.lng, altitude: 1.5 }), [route]);
  useEffect(() => { globeRef.current?.flyTo(view, 900); }, [view]);
  const change = (name, value) => { setModel(current => normalizeShippingCase({ ...current, [name]: value }, IDS)); setNotice(''); };
  const comparisonRows = comparisons.map(item => { const selected = findRoute(item.route); return { model: item, route: selected, result: shippingOutcome(selected.flow_mbd, item, BASELINE.usd_per_barrel) }; });
  const exhaustionDay = model.stockBudget > 0 ? result.daily.find(row => row.remainingStocks < 1e-9)?.day : null;
  const selectedDays = [...new Set([1, 7, 30, 90, model.days, model.lag + 1, exhaustionDay, exhaustionDay ? exhaustionDay + 1 : null].filter(day => day && day <= model.days))].sort((a, b) => a - b);
  const share = `${window.location.origin}/shipping${shippingSearch(model)}`;
  const csv = shippingCsv(route, period, data.source, BASELINE, model, result);
  const saveCase = () => {
    if (comparisons.some(item => JSON.stringify(item) === JSON.stringify(model))) { setNotice('This case is already saved.'); return; }
    if (comparisons.length === 3) { setNotice('Three cases are saved. Remove one to save another.'); return; }
    setComparisons(current => [...current, { ...model }]); setNotice('Case saved for comparison below.');
  };
  const copyLink = async () => { try { await navigator.clipboard.writeText(share); setNotice('Scenario link copied.'); } catch { setNotice('Select and copy the scenario link below.'); } };

  return <main className="explorer-page shipping-page">
    <header className="explorer-hero"><div><p className="eyebrow">SHIPPING</p><h1>What if an oil route closes?</h1><p>Shut a chokepoint, then use detours and emergency stocks to soften the blow.</p></div></header>
    <div className="explorer-stat-grid" aria-live="polite">
      <div className="explorer-stat"><span>Oil blocked</span><strong>{result.interrupted.toFixed(2)} mb/d</strong><small>{model.closure}% of {route.flow_mbd.toFixed(1)} mb/d · {period}</small></div>
      <div className="explorer-stat"><span>Oil still missing</span><strong>{result.averageShortfall.toFixed(2)} mb/d</strong><small>After detours and emergency stocks</small></div>
      <div className="explorer-stat"><span>Total missing</span><strong>{result.cumulativeShortfall.toFixed(1)} M bbl</strong><small>Across {model.days} days</small></div>
      <div className="explorer-stat accent"><span>Estimated WTI price</span><strong>{money(result.price)}</strong><small>From {money(BASELINE.usd_per_barrel)}, the average for January to June 2025</small></div>
    </div>
    <div className="shipping-live-result" aria-label="Current scenario result"><span>{model.closure}% interrupted · {model.days} days</span><span>Oil missing <strong>{signed(result.averageGap)} mb/d</strong></span><span>Estimated price <strong>{money(result.price)}</strong></span></div>
    <div className="shipping-layout">
      <div className="shipping-map-column">
        <section className="explorer-card deepwater-map-card" aria-label="Shipping chokepoint globe">
          <div className="explorer-card-heading"><div><p className="eyebrow">CHOOSE A PASSAGE</p><h2>{route.name}</h2><p>Red: selected passage · Blue: other passages · Green: possible alternatives</p></div><span className="small-badge">EIA · {period}</span></div>
          <div className="shipping-globe"><EarthGlobe ref={globeRef} label="Globe with oil chokepoints and possible alternatives" startView={view} heightFor={width => Math.round(Math.max(330, Math.min(500, width * 0.65)))} pointsData={points} pointLat="lat" pointLng="lng" pointColor={point => point.alternative ? '#34d399' : point.selected ? '#fb7185' : '#38bdf8'} pointAltitude={point => point.selected ? 0.06 : 0.015} pointRadius={point => point.selected ? 0.8 : 0.4} pointLabel={point => `<div class="map-tooltip"><strong>${safe(point.name)}</strong><br>${point.alternative ? 'Possible alternative' : `${point.flow_mbd} million barrels a day`}</div>`} onPointClick={point => { if (!point.alternative) change('route', point.id); }} /></div>
          <div className="shipping-route-picker">{data.routes.map(item => <button type="button" key={item.id} aria-pressed={route.id === item.id} onClick={() => change('route', item.id)}><span>{item.name}</span><small>{item.flow_mbd.toFixed(1)} mb/d</small></button>)}</div>
          <p className="shipping-map-note">Drag to rotate, or use the buttons to zoom. Marker positions are approximate.</p>
        </section>
        <section className="explorer-card shipping-evidence"><p className="eyebrow">ROUTE CONTEXT</p><h2>Is there another way out?</h2><p>{info.note}</p><p><strong>Possible alternatives:</strong> {info.alternatives.map(item => item.name).join(' · ')}.</p><p>Set how much of the blocked oil finds another way, and how long that takes.</p><a href={data.source} target="_blank" rel="noreferrer">EIA route evidence ↗</a><small>Publication: {context.publication} · Source checked: {context.checked}. Transit is petroleum and other liquids, including products; it is not solely crude oil.</small>{route.id === 'suez' && <p className="shipping-scope-note">This source combines Suez Canal and SUMED flows. A 100% setting interrupts both in this case. A canal-only estimate needs a separate canal flow baseline.</p>}{route.id === 'turkish' && <p className="shipping-scope-note">EIA’s 3.7 mb/d figure measures Dardanelles transit. Bosporus transit is a different volume; the model does not add them.</p>}</section>
      </div>
      <section className="explorer-card shipping-controls" aria-label="Shipping disruption assumptions"><p className="eyebrow">BUILD A CASE</p><h2>Closure and response</h2>
        {route.id === 'hormuz' && <div className="real-case"><p><strong>This really happened.</strong> From April to June 2026 about three quarters of Hormuz oil stopped, and average WTI rose {money(REAL_RISE)}.</p><button type="button" className="story-primary" onClick={() => { setModel(normalizeShippingCase(REAL_2026_CASE, IDS)); setNotice(''); }}>Load the 2026 closure</button></div>}
        <Control name="closure" label="Share of oil blocked" value={model.closure} suffix="%" max={100} step={5} onChange={change} />
        <div className="closure-ticks" aria-hidden="true"><span>0% · Open</span><span>50%</span><span>100% · Fully interrupted</span></div>
        <Control name="days" label="How long it lasts" value={model.days} suffix=" days" min={1} max={90} onChange={change} />
        <div className="shipping-presets" aria-label="Duration presets">{[1, 7, 30, 90].map(day => <button key={day} type="button" aria-pressed={model.days === day} onClick={() => change('days', day)}>{day} {day === 1 ? 'day' : 'days'}</button>)}</div>
        
        <div className="control-divider" /><h3>Detours</h3>
        <Control name="reroute" label="Blocked oil that finds a detour" value={model.reroute} suffix="%" max={100} step={5} onChange={change} />
        <Control name="lag" label="Days until detours start" value={model.lag} suffix=" days" max={90} onChange={change} />
        <Control name="extraSupply" label="Extra oil from other producers" value={model.extraSupply} suffix=" mb/d" max={5} step={0.1} onChange={change} />
        <p className="control-note">Detours start on day {model.lag + 1}. Extra oil from other producers starts on day 1.</p>
        {route.id === 'hormuz' && result.interrupted * model.reroute / 100 > 4.7 && <p className="shipping-scope-note">Your restored flow exceeds EIA’s cited 4.7 mb/d potential Saudi/UAE bypass capacity. This assumption would require further alternatives; usable spare pipeline capacity may be lower.</p>}
        <div className="control-divider" /><h3>Emergency stocks</h3>
        <Control name="stockBudget" label="Emergency stocks available" value={model.stockBudget} suffix=" million bbl" max={200} onChange={change} />
        <Control name="stockRate" label="Most that can be released a day" value={model.stockRate} suffix=" mb/d" max={5} step={0.1} onChange={change} />
        <p className="control-note">Stocks are used only while oil is missing, and stop when they run out.</p>
        <div className="control-divider" /><h3>Demand and price</h3>
        <Control name="demandReduction" label="People use less oil" value={model.demandReduction} suffix=" mb/d" max={5} step={0.1} onChange={change} />
        <Control name="response" label="Price rise per 1 mb/d missing" value={model.response} suffix=" dollars" min={1} max={10} step={0.5} onChange={change} />
        <p className="control-note">$4 comes from the 2026 closure. Other crises had other reactions.</p>
        <button type="button" className="reset-button" onClick={() => { setModel({ ...DEFAULT_SHIPPING_CASE, route: model.route }); setNotice('Assumptions reset for this route.'); }}>Reset this route’s assumptions</button>
      </section>
    </div>
    <div className="explorer-bottom-grid shipping-results">
      <section className="explorer-card"><p className="eyebrow">FOLLOW THE BARRELS</p><h2>How much oil is still missing?</h2><p>Average over {model.days} days, in million barrels a day.</p><dl className="shipping-waterfall"><div><dt>Oil blocked</dt><dd>{result.interrupted.toFixed(2)} mb/d</dd></div><div><dt>Detours</dt><dd>{minus(result.averageRerouted)} mb/d</dd></div><div><dt>Extra oil from other producers</dt><dd>{minus(result.averageExtraSupply)} mb/d</dd></div><div><dt>Emergency stocks</dt><dd>{minus(result.averageStockDraw)} mb/d</dd></div><div className="waterfall-total"><dt>Still missing</dt><dd>{result.averageShortfall.toFixed(2)} mb/d</dd></div><div><dt>People use less</dt><dd>{minus(model.demandReduction)} mb/d</dd></div><div className="waterfall-total"><dt>Final gap</dt><dd>{signed(result.averageGap)} mb/d</dd></div></dl><p>Stocks used: <strong>{result.stocksUsed.toFixed(1)} million barrels</strong>. Stocks left: <strong>{result.last.remainingStocks.toFixed(1)} million barrels</strong>. Total missing: <strong>{result.cumulativeUnmet.toFixed(1)} million barrels</strong>.</p><p className="control-note">Petrol prices, freight costs and refinery output are outside this model.</p></section>
      <section className="explorer-card"><p className="eyebrow">PRICE</p><h2>What would oil cost?</h2><div className="shipping-price-span"><strong>{money(result.priceLow)} – {money(result.priceHigh)}</strong><span>If each missing million barrels a day adds ${PRICE_SPAN[0]} to ${PRICE_SPAN[1]}</span></div><p>At your setting: <strong>{money(result.price)}</strong>, a change of {signed(result.price - BASELINE.usd_per_barrel)} dollars.</p><p>Price = calm price + missing oil × your price setting.</p><p className="control-note">Flow and price both start from the first half of 2025, before the crisis. Starting from today’s price would count the 2026 closure twice. A straight-line rule is a rough guide, most of all for very large shocks.</p><a href={snapshot.sources?.wti || 'https://www.eia.gov/dnav/pet/hist/RWTCD.htm'} target="_blank" rel="noreferrer">EIA WTI source ↗</a></section>
    </div>
    <section className="explorer-card shipping-timeline"><p className="eyebrow">DAY BY DAY</p><h2>When do detours and stocks help?</h2><p>Detours need time to start, and stocks run out.</p><Trend rows={result.daily} /><div className="shipping-table-wrap"><table><caption>Selected days. Flows in million barrels a day, stocks in million barrels.</caption><thead><tr><th scope="col">Day</th><th scope="col">Detours</th><th scope="col">Stocks used</th><th scope="col">Stocks left</th><th scope="col">Still missing</th><th scope="col">After people use less</th><th scope="col">Price</th></tr></thead><tbody>{selectedDays.map(day => { const row = result.daily[day - 1]; return <tr key={day}><th scope="row">{day}</th><td>{row.rerouted.toFixed(2)}</td><td>{row.stockDraw.toFixed(2)}</td><td>{row.remainingStocks.toFixed(1)}</td><td>{row.shortfall.toFixed(2)}</td><td>{signed(row.netGap)}</td><td>{money(row.price)}</td></tr>; })}</tbody></table></div></section>
    <section className="explorer-card shipping-comparison"><p className="eyebrow">COMPARE AND SHARE</p><h2>Which closure hurts more?</h2><p>Save up to three cases and compare them side by side.</p><div className="shipping-actions"><button type="button" className="explorer-action" onClick={saveCase}>Save current case</button><button type="button" className="reset-button" onClick={copyLink}>Copy scenario link</button><a className="explorer-action" href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download={`shipping-${route.id}-${model.closure}pct-${model.days}days.csv`}>Download daily CSV</a></div><p className="shipping-status" role="status">{notice}</p><label className="shipping-share-label" htmlFor="shipping-share-link">Scenario link</label><input id="shipping-share-link" className="shipping-share-link" readOnly value={share} onFocus={event => event.target.select()} />
      {comparisonRows.length ? <div className="shipping-table-wrap"><table><caption>Saved cases in this browser · recalculated against the displayed baselines</caption><thead><tr><th scope="col">Route / case</th><th scope="col">Still missing</th><th scope="col">After people use less</th><th scope="col">Price</th><th scope="col">Actions</th></tr></thead><tbody>{comparisonRows.map((item, index) => <tr key={index}><th scope="row">{item.route.name}<small>{item.model.closure}% · {item.model.days} days · {item.model.reroute}% restored after {item.model.lag} days</small></th><td>{item.result.averageShortfall.toFixed(2)} mb/d</td><td>{signed(item.result.averageGap)} mb/d</td><td>{money(item.result.price)}<small>{money(item.result.priceLow)} – {money(item.result.priceHigh)}</small></td><td><button type="button" className="reset-button" onClick={() => { setModel(item.model); setNotice('Saved case restored.'); }} aria-label={`Restore case ${index + 1}`}>Restore</button><button type="button" className="reset-button" onClick={() => { setComparisons(current => current.filter((_, position) => position !== index)); setNotice('Saved case removed.'); }} aria-label={`Remove case ${index + 1}`}>Remove</button></td></tr>)}</tbody></table></div> : <p className="control-note">Save a case, change the route or assumptions, and save again to compare.</p>}
    </section>
    <p className="explorer-sources">Baseline: <a href={data.source} target="_blank" rel="noreferrer">EIA world oil transit chokepoints</a>, first half of 2025, except Panama (fiscal year 2025). One cargo can use several passages, so route totals cannot be added together.</p>
  </main>;
}
