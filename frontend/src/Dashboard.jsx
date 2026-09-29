import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import snapshot from './data/market_snapshot.json';
import fields from './data/globe_fields.json';
import ScenarioLab from './ScenarioLab';
import { scenarioPrice } from './scenarioMath';
import PriceHistory from './PriceHistory';
import WeeklyPulse from './WeeklyPulse';
import FieldTimeline from './FieldTimeline';
import ShippingRisk from './ShippingRisk';
import MarketReplay from './MarketReplay';
import StormReplay from './StormReplay';
import SensitivityPanel from './SensitivityPanel';
import ScenarioReport from './ScenarioReport';
import { DEFAULT_SHIPPING, DEFAULT_TIMELINE, readSharedState } from './shareState';
import chokepoints from './data/chokepoints.json';
import stormData from './data/storm_replays.json';

const Globe = lazy(() => import('react-globe.gl'));
const API = import.meta.env.VITE_API_URL || 'https://oil-simulator.onrender.com';
const money = value => `$${Number(value).toFixed(2)}`;
const DEFAULT_SCENARIOS = { A: { demand: 1, deepwater: 0, shippingLoss: 0 }, B: { demand: 0, deepwater: 1, shippingLoss: 0 } };
const sharedState = readSharedState();
const clean = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const fieldColor = status => /^operating$/i.test(status) ? '#34d399' : /development|discovered|exploration/i.test(status) ? '#fbbf24' : '#64748b';
const pointRadius = item => item.kind === 'storm' ? 0.85 : item.kind === 'route' ? 0.7 : item.selected ? 0.65 : 0.35;
const pointAltitude = item => item.kind ? 0.025 : 0.012;
const pathColor = () => '#fb7185';

function useWidth(ref) {
  const [width, setWidth] = useState(800);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(entries => setWidth(entries[0].contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

function MarketCard({ title, value, detail, className = '' }) {
  return <article className={`market-card ${className}`}><span className="eyebrow">{title}</span><strong>{value}</strong><small>{detail}</small></article>;
}

export default function Dashboard() {
  const [market, setMarket] = useState(snapshot);
  const [sourceState, setSourceState] = useState('Bundled snapshot');
  const [scenarios, setScenarios] = useState(sharedState?.scenarios || DEFAULT_SCENARIOS);
  const [dollarsPerMbd, setDollarsPerMbd] = useState(sharedState?.dollarsPerMbd || 5);
  const [fieldId, setFieldId] = useState(sharedState?.fieldId || fields.find(item => item.name === 'Mero')?.id || fields[0].id);
  const [routeId, setRouteId] = useState(sharedState?.routeId || 'hormuz');
  const [stormId, setStormId] = useState(sharedState?.stormId || stormData.storms[0].id);
  const [stormStep, setStormStep] = useState(sharedState?.stormStep || 0);
  const [timeline, setTimeline] = useState(sharedState?.timeline || DEFAULT_TIMELINE);
  const [shipping, setShipping] = useState(sharedState?.shipping || DEFAULT_SHIPPING);
  const [replayDate, setReplayDate] = useState(sharedState?.replayDate || snapshot.wti_history[Math.max(0, snapshot.wti_history.length - 280)]?.date);
  const [replayScenarioId, setReplayScenarioId] = useState(sharedState?.replayScenarioId || 'A');
  const globeBox = useRef(null);
  const globeWidth = useWidth(globeBox);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    fetch(`${API}/api/market`, { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('API unavailable'); return response.json(); })
      .then(data => {
        if (data?.wti?.date && data.wti.date >= snapshot.wti.date && data.weekly && data.wti_history?.length > 100 && data.brent_history?.length > 100) {
          setMarket(data);
          setSourceState('API snapshot');
        }
      })
      .catch(() => setSourceState('Bundled snapshot'))
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, []);

  const updateScenario = (id, key, value) => setScenarios(current => ({ ...current, [id]: { ...current[id], [key]: value } }));
  const resetScenarios = () => setScenarios(DEFAULT_SCENARIOS);
  const fieldVintage = snapshot.field_vintage;
  const selectedField = fields.find(item => item.id === fieldId) || fields[0];
  const selectedRoute = chokepoints.routes.find(item => item.id === routeId) || chokepoints.routes[0];
  const selectedStorm = stormData.storms.find(item => item.id === stormId) || stormData.storms[0];
  const selectedStormPoint = selectedStorm.points[Math.min(stormStep, selectedStorm.points.length - 1)];
  const globePoints = useMemo(() => [...fields.map(item => item.id === selectedField.id ? { ...item, selected: true } : item),
    ...chokepoints.routes.map(route => ({ ...route, kind: 'route', selected: route.id === selectedRoute.id })),
    { ...selectedStormPoint, kind: 'storm', name: `${selectedStorm.name} ${selectedStorm.year}` }],
  [selectedField.id, selectedRoute.id, selectedStormPoint, selectedStorm.name, selectedStorm.year]);
  const stormPath = useMemo(() => [{ name: `${selectedStorm.name} ${selectedStorm.year}`, points: selectedStorm.points.map(point => [point.lat, point.lng]) }], [selectedStorm]);
  const mapPointColor = useCallback(item => item.kind === 'storm' ? '#fb7185' : item.kind === 'route' ? item.selected ? '#e9d5ff' : '#c084fc' : item.selected ? '#22d3ee' : fieldColor(item.status), []);
  const mapPointLabel = useCallback(item => item.kind === 'route' ? `<div class="map-tooltip"><strong>${clean(item.name)}</strong><br>EIA ${clean(chokepoints.period)} transit: ${item.flow_mbd} mb/d<br>Click to explore</div>` : item.kind === 'storm' ? `<div class="map-tooltip"><strong>${clean(item.name)}</strong><br>${clean(item.time)}<br>NOAA historical track</div>` : `<div class="map-tooltip"><strong>${clean(item.name)}</strong><br>Operator: ${clean(item.operator)}<br>Country: ${clean(item.country)}<br>Reported status: ${clean(item.status)}<br>Field data: ${clean(fieldVintage)}<br>Click for timeline</div>`, [fieldVintage]);
  const mapPointClick = useCallback(item => { if (item.kind === 'route') setRouteId(item.id); else if (!item.kind) setFieldId(item.id); }, []);

  return <main className="dashboard">
    <div className="globe-stage" ref={globeBox} aria-label="Globe showing documented oil and gas extraction fields">
      <Suspense fallback={<div className="globe-fallback">Loading field map…</div>}>
        <Globe width={globeWidth} height={Math.max(420, window.innerHeight - 68)}
          globeImageUrl="//unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
          bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
          backgroundColor="rgba(0,0,0,0)"
          pointsData={globePoints} pointLat="lat" pointLng="lng"
          pointColor={mapPointColor} pointRadius={pointRadius} pointAltitude={pointAltitude}
          pointLabel={mapPointLabel} onPointClick={mapPointClick}
          pathsData={stormPath} pathPoints="points" pathColor={pathColor} pathStroke={0.3} pathLabel="name"
        />
      </Suspense>
      <div className="globe-legend"><span><i className="dot green"/>Operating</span><span><i className="dot amber"/>Other stage</span><span><i className="dot purple"/>Oil route</span><span><i className="dot rose"/>Storm track</span></div>
    </div>

    <div className="dashboard-content">
      <header className="page-intro"><div><p className="eyebrow">MARKET OBSERVATIONS + SCENARIOS</p><h1>Explore the oil market</h1><p>Real prices and dated activity data. Change assumptions to see an illustrative scenario.</p></div><span className="data-badge">{sourceState} · WTI {market.wti.date}</span></header>

      <section className="market-grid" aria-label="Oil market metrics">
        <MarketCard title="Observed WTI" value={money(market.wti.usd_per_barrel)} detail={`USD/barrel · ${market.wti.date}`} />
        <MarketCard title="Observed Brent" value={money(market.brent.usd_per_barrel)} detail={`USD/barrel · ${market.brent.date}`} />
        <MarketCard title="Scenario A" value={money(scenarioPrice(market.wti.usd_per_barrel, scenarios.A, dollarsPerMbd))} detail="Illustrative · edit below" className="scenario-card" />
        <MarketCard title="Scenario B" value={money(scenarioPrice(market.wti.usd_per_barrel, scenarios.B, dollarsPerMbd))} detail="Illustrative · edit below" className="scenario-card" />
      </section>

      <section className="lower-grid">
        <div className="map-spacer" aria-hidden="true" />
        <ScenarioLab scenarios={scenarios} observedWti={market.wti.usd_per_barrel} dollarsPerMbd={dollarsPerMbd} onChange={updateScenario} onReset={resetScenarios} />
      </section>

      <section className="feature-grid" aria-label="Explore oil market scenarios">
        <FieldTimeline fields={fields} field={selectedField} vintage={fieldVintage} timeline={timeline} onTimelineChange={setTimeline} onSelectField={setFieldId} onApplySupply={amount => updateScenario('B', 'deepwater', amount)} />
        <ShippingRisk data={chokepoints} routeId={selectedRoute.id} shipping={shipping} onShippingChange={setShipping} onSelectRoute={setRouteId} onApplyLoss={amount => updateScenario('B', 'shippingLoss', amount)} />
        <MarketReplay history={market.wti_history} scenarios={scenarios} dollarsPerMbd={dollarsPerMbd} source={market.sources.wti} replayDate={replayDate} replayScenarioId={replayScenarioId} onReplayDate={setReplayDate} onReplayScenario={setReplayScenarioId} />
        <StormReplay data={stormData} stormId={selectedStorm.id} step={stormStep} fields={fields} onSelectStorm={id => { setStormId(id); setStormStep(0); }} onStep={setStormStep} />
      </section>
      <SensitivityPanel scenarios={scenarios} observedWti={market.wti.usd_per_barrel} dollarsPerMbd={dollarsPerMbd} onRateChange={setDollarsPerMbd} />

      <section className="insights-grid" aria-label="Market history and weekly indicators">
        <PriceHistory wtiHistory={market.wti_history} brentHistory={market.brent_history} sources={market.sources} />
        <WeeklyPulse weekly={market.weekly} sources={market.sources} />
      </section>

      <section className="context-strip" aria-label="Other data context">
        <div><span className="eyebrow">SUPPLY</span><strong>{market.balance.supply_mbd.toFixed(1)} mb/d</strong><small>EIA world estimate · {market.balance.month}</small></div>
        <div><span className="eyebrow">OFFSHORE RIGS</span><strong>{market.rigs.international_offshore_rigs}</strong><small>Baker Hughes international · {market.rigs.month}</small></div>
        <div><span className="eyebrow">JODI COVERAGE</span><strong>{market.jodi.reporting_countries} countries</strong><small>Reported crude output · {market.jodi.month}; partial coverage</small></div>
        <div><span className="eyebrow">FIELD MAP</span><strong>{fields.length.toLocaleString()} fields</strong><small>GEM {fieldVintage} · source dated</small></div>
      </section>
      <ScenarioReport state={{ scenarios, dollarsPerMbd, fieldId: selectedField.id, routeId: selectedRoute.id, stormId: selectedStorm.id, stormStep, timeline, shipping, replayDate, replayScenarioId }} market={market} field={selectedField} route={selectedRoute} storm={selectedStorm} stormPoint={selectedStormPoint} />
      <footer className="sources">Sources: <a href={market.sources.wti} target="_blank" rel="noreferrer">EIA prices</a> · <a href={market.sources.balance} target="_blank" rel="noreferrer">EIA STEO</a> · <a href={market.sources.rigs} target="_blank" rel="noreferrer">Baker Hughes</a> · <a href={market.sources.jodi} target="_blank" rel="noreferrer">JODI</a> · <a href={market.sources.fields} target="_blank" rel="noreferrer">GEM fields</a>. Figures show their source dates; they are not a live price feed.</footer>
    </div>
  </main>;
}
