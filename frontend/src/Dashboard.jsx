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
const money = value => `$${Number(value).toFixed(2)}`;
const DEFAULT_SCENARIOS = { A: { demand: 1, deepwater: 0, shippingLoss: 0 }, B: { demand: 0, deepwater: 1, shippingLoss: 0 } };
const clean = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const fieldColor = status => /^operating$/i.test(status) ? '#34d399' : /development|discovered|exploration/i.test(status) ? '#fbbf24' : '#64748b';
const pointRadius = item => item.kind === 'storm' ? 0.85 : item.kind === 'route' ? 0.7 : item.kind === 'well' ? 0.14 : item.selected ? 0.65 : 0.35;
const pointAltitude = item => item.kind === 'well' ? 0.008 : item.kind ? 0.025 : 0.012;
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
  const sharedState = useMemo(readSharedState, []);
  const market = snapshot;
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
  const [mapLayer, setMapLayer] = useState(sharedState?.mapLayer || 'fields');
  const [wellData, setWellData] = useState(null);
  const [wellLoadError, setWellLoadError] = useState(false);
  const globeBox = useRef(null);
  const globeRef = useRef(null);
  const globeWidth = useWidth(globeBox);
  const globeHeight = Math.round(Math.min(640, Math.max(360, globeWidth * 0.58)));

  useEffect(() => {
    if (mapLayer !== 'wells' || wellData) return;
    let cancelled = false;
    import('./data/india_wells.json')
      .then(module => { if (!cancelled) setWellData(module.default); })
      .catch(() => { if (!cancelled) setWellLoadError(true); });
    return () => { cancelled = true; };
  }, [mapLayer, wellData]);

  const updateScenario = (id, key, value) => setScenarios(current => ({ ...current, [id]: { ...current[id], [key]: value } }));
  const resetScenarios = () => setScenarios(DEFAULT_SCENARIOS);
  const fieldVintage = snapshot.field_vintage;
  const selectedField = fields.find(item => item.id === fieldId) || fields[0];
  const selectedRoute = chokepoints.routes.find(item => item.id === routeId) || chokepoints.routes[0];
  const selectedStorm = stormData.storms.find(item => item.id === stormId) || stormData.storms[0];
  const selectedStormPoint = selectedStorm.points[Math.min(stormStep, selectedStorm.points.length - 1)];
  const globePoints = useMemo(() => [...fields.map(item => item.id === selectedField.id ? { ...item, selected: true } : item),
    ...(mapLayer === 'wells' ? (wellData?.locations || []).map(item => ({ ...item, kind: 'well' })) : []),
    ...chokepoints.routes.map(route => ({ ...route, kind: 'route', selected: route.id === selectedRoute.id })),
    { ...selectedStormPoint, kind: 'storm', name: `${selectedStorm.name} ${selectedStorm.year}` }],
  [mapLayer, wellData, selectedField.id, selectedRoute.id, selectedStormPoint, selectedStorm.name, selectedStorm.year]);
  const stormPath = useMemo(() => [{ name: `${selectedStorm.name} ${selectedStorm.year}`, points: selectedStorm.points.map(point => [point.lat, point.lng]) }], [selectedStorm]);
  const mapPointColor = useCallback(item => item.kind === 'storm' ? '#fb7185' : item.kind === 'route' ? item.selected ? '#e9d5ff' : '#c084fc' : item.kind === 'well' ? '#a3e635' : item.selected ? '#22d3ee' : fieldColor(item.status), []);
  const mapPointLabel = useCallback(item => item.kind === 'route' ? `<div class="map-tooltip"><strong>${clean(item.name)}</strong><br>EIA ${clean(chokepoints.period)} transit: ${item.flow_mbd} mb/d<br>Click to explore</div>` : item.kind === 'storm' ? `<div class="map-tooltip"><strong>${clean(item.name)}</strong><br>${clean(item.time)}<br>NOAA historical track</div>` : item.kind === 'well' ? `<div class="map-tooltip"><strong>${item.count} recorded ${item.count === 1 ? 'well' : 'wells'}</strong><br>${item.names.slice(0, 4).map(clean).join(', ')}${item.names.length > 4 ? ` and ${item.names.length - 4} more` : ''}<br>Operator: ${clean(item.operators.join(', ') || 'Not reported')}<br>VEDAS 2020 · current activity not reported</div>` : `<div class="map-tooltip"><strong>${clean(item.name)}</strong><br>Operator: ${clean(item.operator)}<br>Country: ${clean(item.country)}<br>Reported status: ${clean(item.status)}<br>Field data: ${clean(fieldVintage)}<br>Click for timeline</div>`, [fieldVintage]);
  const mapPointClick = useCallback(item => { if (item.kind === 'route') setRouteId(item.id); else if (!item.kind) setFieldId(item.id); }, []);
  const chooseMapLayer = layer => {
    setMapLayer(layer);
    setWellLoadError(false);
    globeRef.current?.pointOfView(layer === 'wells' ? { lat: 20, lng: 78, altitude: 1.35 } : { lat: 15, lng: 0, altitude: 1.35 }, 900);
  };
  const selectField = id => {
    setFieldId(id);
    const field = fields.find(item => item.id === id);
    if (field) globeRef.current?.pointOfView({ lat: field.lat, lng: field.lng, altitude: 1.35 }, 900);
  };

  return <main className="dashboard">
    <div className="dashboard-content">
      <header className="page-intro"><div><p className="eyebrow">MARKET OBSERVATIONS + SCENARIOS</p><h1>Explore the oil market</h1><p>Real prices and dated activity data. Change assumptions to see an illustrative scenario.</p></div><span className="data-badge">Dated snapshot · WTI {market.wti.date}</span></header>

      <section className="globe-panel" aria-label="Explore oil and gas fields and wells">
        <div className="globe-panel-heading"><div><p className="eyebrow">INTERACTIVE ENERGY MAP</p><h2>Explore the Earth</h2><p>{fields.length.toLocaleString()} global extraction units · GEM {fieldVintage}{mapLayer === 'wells' && (wellData ? ` + ${wellData.record_count.toLocaleString()} India wells · VEDAS ${wellData.vintage}` : wellLoadError ? ' · India well layer could not load' : ' · loading India wells…')}</p></div><p className="globe-hint">Drag to rotate · Scroll to zoom · Select a marker</p></div>
        <div className="map-layer-bar"><div className="map-layer-switch" role="group" aria-label="Map layers"><span className="map-layer-base">Global fields</span><label className={`map-layer-add ${mapLayer === 'wells' ? 'active' : ''}`}><input type="checkbox" checked={mapLayer === 'wells'} onChange={event => chooseMapLayer(event.target.checked ? 'wells' : 'fields')} />India wells</label></div><p>{mapLayer === 'fields' ? 'Global field markers stay on. Add recorded India wells to see more locations.' : <>Global fields remain visible. India well locations are not active rigs or current production. <a href="https://vedas.sac.gov.in/energymap/view/powergis.jsp" target="_blank" rel="noreferrer">VEDAS source</a> · 2020</>}</p></div>
        <div className="globe-stage" ref={globeBox} aria-label="Globe showing documented oil and gas extraction fields">
          <Suspense fallback={<div className="globe-fallback">Loading field map…</div>}>
            <Globe ref={globeRef} width={globeWidth} height={globeHeight}
          onGlobeReady={() => globeRef.current?.pointOfView(mapLayer === 'wells' ? { lat: 20, lng: 78, altitude: 1.35 } : { lat: 15, lng: 0, altitude: 1.35 }, 0)}
          globeImageUrl="//unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
          bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
          backgroundColor="rgba(0,0,0,0)"
          pointsData={globePoints} pointLat="lat" pointLng="lng"
          pointColor={mapPointColor} pointRadius={pointRadius} pointAltitude={pointAltitude}
          pointsTransitionDuration={0}
          pointLabel={mapPointLabel} onPointClick={mapPointClick}
          pathsData={stormPath} pathPoints="points" pathColor={pathColor} pathStroke={0.3} pathLabel="name"
            />
          </Suspense>
        </div>
        <div className="globe-legend"><span><i className="dot green"/>Operating field</span><span><i className="dot amber"/>Other field stage</span>{mapLayer === 'wells' && <span><i className="dot lime"/>Recorded well</span>}<span><i className="dot purple"/>Oil route</span><span><i className="dot rose"/>Storm track</span></div>
      </section>

      <section className="market-grid" aria-label="Oil market metrics">
        <MarketCard title="Observed WTI" value={money(market.wti.usd_per_barrel)} detail={`USD/barrel · ${market.wti.date}`} />
        <MarketCard title="Observed Brent" value={money(market.brent.usd_per_barrel)} detail={`USD/barrel · ${market.brent.date}`} />
        <MarketCard title="Scenario A" value={money(scenarioPrice(market.wti.usd_per_barrel, scenarios.A, dollarsPerMbd))} detail="Illustrative · edit below" className="scenario-card" />
        <MarketCard title="Scenario B" value={money(scenarioPrice(market.wti.usd_per_barrel, scenarios.B, dollarsPerMbd))} detail="Illustrative · edit below" className="scenario-card" />
      </section>

      <section className="lower-grid">
        <ScenarioLab scenarios={scenarios} observedWti={market.wti.usd_per_barrel} dollarsPerMbd={dollarsPerMbd} onChange={updateScenario} onReset={resetScenarios} />
      </section>

      <section className="feature-grid" aria-label="Explore oil market scenarios">
        <FieldTimeline fields={fields} field={selectedField} vintage={fieldVintage} timeline={timeline} onTimelineChange={setTimeline} onSelectField={selectField} onApplySupply={amount => updateScenario('B', 'deepwater', amount)} />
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
      <ScenarioReport state={{ scenarios, dollarsPerMbd, fieldId: selectedField.id, routeId: selectedRoute.id, stormId: selectedStorm.id, stormStep, timeline, shipping, replayDate, replayScenarioId, mapLayer }} market={market} field={selectedField} route={selectedRoute} storm={selectedStorm} stormPoint={selectedStormPoint} />
      <footer className="sources">Sources: <a href={market.sources.wti} target="_blank" rel="noreferrer">EIA prices</a> · <a href={market.sources.balance} target="_blank" rel="noreferrer">EIA STEO</a> · <a href={market.sources.rigs} target="_blank" rel="noreferrer">Baker Hughes</a> · <a href={market.sources.jodi} target="_blank" rel="noreferrer">JODI</a> · <a href={market.sources.fields} target="_blank" rel="noreferrer">GEM fields</a>. Figures show their source dates; they are not a live price feed.</footer>
    </div>
  </main>;
}
