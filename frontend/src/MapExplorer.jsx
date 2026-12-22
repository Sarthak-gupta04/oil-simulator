import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import snapshot from './data/market_snapshot.json';
import chokepoints from './data/chokepoints.json';
import stormData from './data/storm_replays.json';
import EarthGlobe from './EarthGlobe';
import FieldTimeline from './FieldTimeline';
import ShippingRisk from './ShippingRisk';
import StormReplay from './StormReplay';
import { DEFAULT_SHIPPING, DEFAULT_TIMELINE, readSharedState } from './shareState';
import { marketLink } from './explorerModel';
import './explorers.css';

const TOOLS = [['fields', 'Fields'], ['storms', 'Storms'], ['routes', 'Shipping routes']];
const GULF_OF_MEXICO = { lat: 26, lng: -89, altitude: 0.75 };
const clean = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const fieldColor = status => /^operating$/i.test(status) ? '#34d399' : /development|discovered|exploration/i.test(status) ? '#fbbf24' : '#64748b';
const pointRadius = item => item.kind === 'storm' ? 0.6 : item.kind === 'route' ? 0.7 : item.kind === 'well' ? 0.14 : item.selected ? 0.6 : 0.26;
const pointAltitude = item => item.kind === 'well' ? 0.008 : item.kind || item.selected ? 0.025 : 0.01;
const stormPathColor = () => '#fb7185';

function pointColor(item) {
  if (item.kind === 'storm') return '#fb7185';
  if (item.kind === 'route') return item.selected ? '#e9d5ff' : '#c084fc';
  if (item.kind === 'well') return '#a3e635';
  return item.selected ? '#22d3ee' : fieldColor(item.status);
}

function pointLabel(item) {
  const box = lines => `<div class="map-tooltip">${lines.join('<br>')}</div>`;
  if (item.kind === 'route') return box([`<strong>${clean(item.name)}</strong>`, `${item.flow_mbd} million barrels a day (${clean(chokepoints.period)})`]);
  if (item.kind === 'storm') return box([`<strong>${clean(item.name)}</strong>`, clean(item.time)]);
  if (item.kind === 'well') return box([`<strong>${item.count} recorded ${item.count === 1 ? 'well' : 'wells'}</strong>`, clean(item.names.slice(0, 4).join(', ')), `Operator: ${clean(item.operators.join(', ') || 'Not reported')}`]);
  return box([`<strong>${clean(item.name)}</strong>`, clean(item.country), `Operator: ${clean(item.operator)}`, `Status: ${clean(item.status)}`]);
}

export default function MapExplorer() {
  const navigate = useNavigate();
  const shared = useMemo(readSharedState, []);
  const globe = useRef(null);
  const [tool, setTool] = useState(shared?.stormStep ? 'storms' : 'fields');
  const [fields, setFields] = useState(null);
  const [failed, setFailed] = useState(false);
  const [wells, setWells] = useState(null);
  const [showWells, setShowWells] = useState(shared?.mapLayer === 'wells');
  const [fieldId, setFieldId] = useState(shared?.fieldId || null);
  const [routeId, setRouteId] = useState(shared?.routeId || 'hormuz');
  const [stormId, setStormId] = useState(shared?.stormId || stormData.storms[0].id);
  const [stormStep, setStormStep] = useState(shared?.stormStep || 0);
  const [timeline, setTimeline] = useState(shared?.timeline || DEFAULT_TIMELINE);
  const [shipping, setShipping] = useState(shared?.shipping || DEFAULT_SHIPPING);

  useEffect(() => {
    let live = true;
    import('./data/globe_fields.json').then(module => { if (live) setFields(module.default); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!showWells || wells) return undefined;
    let live = true;
    import('./data/india_wells.json').then(module => { if (live) setWells(module.default); }).catch(() => { if (live) setShowWells(false); });
    return () => { live = false; };
  }, [showWells, wells]);

  const field = fields && (fields.find(item => item.id === fieldId) || fields.find(item => item.name.startsWith('Ghawar')) || fields[0]);
  const route = chokepoints.routes.find(item => item.id === routeId) || chokepoints.routes[0];
  const storm = stormData.storms.find(item => item.id === stormId) || stormData.storms[0];
  const stormPoint = storm.points[Math.min(stormStep, storm.points.length - 1)];

  // Wells are thousands of extra markers, so they are only added when asked for.
  const basePoints = useMemo(() => [
    ...(fields || []).map(item => item.id === field?.id ? { ...item, selected: true } : item),
    ...(showWells && wells ? wells.locations.map(item => ({ ...item, kind: 'well' })) : []),
    ...chokepoints.routes.map(item => ({ ...item, kind: 'route', selected: item.id === route.id })),
  ], [fields, field, showWells, wells, route]);
  const points = useMemo(() => tool === 'storms' ? [...basePoints, { ...stormPoint, kind: 'storm', name: `${storm.name} ${storm.year}` }] : basePoints, [basePoints, tool, stormPoint, storm]);
  const paths = useMemo(() => tool === 'storms' ? [{ name: `${storm.name} ${storm.year}`, points: storm.points.map(item => [item.lat, item.lng]) }] : [], [tool, storm]);

  const selectField = useCallback(id => {
    setFieldId(id);
    const chosen = fields?.find(item => item.id === id);
    if (chosen) globe.current?.flyTo({ lat: chosen.lat, lng: chosen.lng, altitude: 0.9 });
  }, [fields]);
  const selectRoute = useCallback(id => {
    setRouteId(id);
    const chosen = chokepoints.routes.find(item => item.id === id);
    if (chosen) globe.current?.flyTo({ lat: chosen.lat, lng: chosen.lng, altitude: 1.1 });
  }, []);
  const openTool = id => {
    setTool(id);
    if (id === 'storms') globe.current?.flyTo(GULF_OF_MEXICO);
    if (id === 'routes') selectRoute(route.id);
    if (id === 'fields' && field) selectField(field.id);
  };
  const clickPoint = useCallback(item => {
    if (item.kind === 'route') { setTool('routes'); selectRoute(item.id); }
    else if (!item.kind) { setTool('fields'); setFieldId(item.id); }
  }, [selectRoute]);
  const toggleWells = event => {
    setShowWells(event.target.checked);
    if (event.target.checked) globe.current?.flyTo({ lat: 21, lng: 79, altitude: 0.9 });
  };

  return <main className="explorer-page">
    <header className="explorer-hero"><div><p className="eyebrow">MAP</p><h1>Every field, route and storm</h1><p>{fields ? fields.length.toLocaleString('en-US') : '7,537'} oil and gas fields, seven shipping chokepoints and five Gulf hurricanes on one globe.</p></div></header>
    <div className="map-layout">
      <section className="globe-panel map-globe" aria-label="Interactive energy map">
        <EarthGlobe ref={globe} label="Globe with fields, shipping routes and storm tracks" startView={{ lat: 18, lng: 40, altitude: 1.7 }}
          heightFor={width => Math.round(Math.min(660, Math.max(330, width * 0.82)))}
          onReady={() => { if (tool === 'storms') globe.current?.flyTo(GULF_OF_MEXICO); }}
          pointsData={points} pointLat="lat" pointLng="lng" pointColor={pointColor} pointRadius={pointRadius} pointAltitude={pointAltitude}
          pointResolution={6} pointLabel={pointLabel} onPointClick={clickPoint}
          pathsData={paths} pathPoints="points" pathColor={stormPathColor} pathStroke={0.4} pathLabel="name" pathTransitionDuration={0} />
        <div className="globe-legend"><span><i className="dot green" />Producing</span><span><i className="dot amber" />Planned</span><span><i className="dot slate" />Closed or unknown</span><span><i className="dot purple" />Route</span>{tool === 'storms' && <span><i className="dot rose" />Storm</span>}
          <label className="map-wells"><input type="checkbox" checked={showWells} onChange={toggleWells} />Add {wells ? wells.record_count.toLocaleString('en-US') : '18,949'} India wells (2020)</label></div>
      </section>
      <div className="map-tools">
        <div className="lab-picker" role="group" aria-label="Map tool">{TOOLS.map(([id, name]) => <button key={id} type="button" aria-pressed={tool === id} onClick={() => openTool(id)}>{name}</button>)}</div>
        {tool === 'fields' && (field ? <FieldTimeline fields={fields} field={field} vintage={snapshot.field_vintage} timeline={timeline} onTimelineChange={setTimeline} onSelectField={selectField} onApplySupply={amount => navigate(marketLink(0, amount))} />
          : <section className="data-panel feature-panel"><p>{failed ? 'The field list could not load. Refresh the page to try again.' : 'Loading fields…'}</p></section>)}
        {tool === 'storms' && <StormReplay data={stormData} stormId={storm.id} step={stormStep} fields={fields || []} onSelectStorm={id => { setStormId(id); setStormStep(0); }} onStep={setStormStep} />}
        {tool === 'routes' && <ShippingRisk data={chokepoints} routeId={route.id} shipping={shipping} onShippingChange={setShipping} onSelectRoute={selectRoute} onApplyLoss={amount => navigate(marketLink(0, 0, undefined, amount))} />}
      </div>
    </div>
    <p className="explorer-sources">Fields: <a href={snapshot.sources.fields} target="_blank" rel="noreferrer">Global Energy Monitor</a>, {snapshot.field_vintage}. Wells: <a href="https://vedas.sac.gov.in/energymap/view/powergis.jsp" target="_blank" rel="noreferrer">VEDAS</a>, 2020. Storms: <a href={stormData.source} target="_blank" rel="noreferrer">NOAA HURDAT2</a>. Routes: <a href={chokepoints.source} target="_blank" rel="noreferrer">EIA</a>, {chokepoints.period}.</p>
  </main>;
}
