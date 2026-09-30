import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import regions from './data/seabed_regions.json';
import snapshot from './data/market_snapshot.json';
import { DEFAULT_EXPLORER, explorerPrice, extraMiningDemand, marketLink, netDemand, readExplorer, writeExplorer } from './explorerModel';
import { EnvironmentalEvidence, EvidenceBadge, MineralPathway, StatusTimeline } from './SeabedInsights';
import './explorers.css';

const Globe = lazy(() => import('react-globe.gl'));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const money = value => `$${value.toFixed(2)}`;
const safe = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const tones = { 'Polymetallic nodules': '#fbbf24', 'Polymetallic sulphides': '#a78bfa', 'Cobalt-rich crusts': '#34d399' };

function Control({ label, value, suffix, min, max, step, onChange, disabled = false }) {
  const id = label.toLowerCase().replace(/[^a-z]+/g, '-');
  return <div className="explorer-control"><label htmlFor={id}>{label}<strong>{value}{suffix}</strong></label><input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={event => onChange(Number(event.target.value))} /></div>;
}

export default function Deepwater() {
  const [model, setModel] = useState(readExplorer);
  const [selectedId, setSelectedId] = useState('ccz');
  const [filter, setFilter] = useState('All minerals');
  const [globeReady, setGlobeReady] = useState(false);
  const globeBox = useRef(null);
  const globeRef = useRef(null);
  const [width, setWidth] = useState(740);
  useEffect(() => { const observer = new ResizeObserver(entries => setWidth(entries[0].contentRect.width)); if (globeBox.current) observer.observe(globeBox.current); return () => observer.disconnect(); }, []);
  useEffect(() => writeExplorer(model), [model]);
  const selected = regions.find(region => region.id === selectedId) || regions[0];
  const visible = useMemo(() => regions.filter(region => filter === 'All minerals' || region.mineral === filter), [filter]);
  useEffect(() => { if (globeReady) globeRef.current?.pointOfView({ lat: selected.lat, lng: selected.lng, altitude: 1.7 }, 850); }, [globeReady, selected]);
  const points = useMemo(() => visible.map(region => ({ ...region, selected: region.id === selectedId })), [visible, selectedId]);
  const mining = model.mining;
  const exampleOutput = mining.permitted ? mining.projectOutput : 0;
  const indirectDemand = extraMiningDemand(mining);
  const combinedDemand = netDemand(model.demand) + indirectDemand;
  const illustrativePrice = explorerPrice(snapshot.wti.usd_per_barrel, combinedDemand, 0, model.priceResponse);
  const changeMining = (key, value) => setModel(current => ({ ...current, mining: { ...current.mining, [key]: value } }));
  const choose = region => setSelectedId(region.id);

  return <main className="explorer-page">
    <header className="explorer-hero"><div><p className="eyebrow">PAGE 02 · MINERAL FUTURES</p><h1>What if deep-sea mining is allowed?</h1><p>Explore ocean regions with mineral exploration contracts. Test one proposed nodule project and a separate, optional EV adoption assumption. Minerals from the seabed do not add crude oil production.</p></div><span className="explorer-pill">Exploration ≠ approval to mine</span></header>
    <div className="explorer-stat-grid">
      <div className="explorer-stat"><span>Direct oil production</span><strong>+0 mb/d</strong><small>Mineral collection yields no crude oil</small><EvidenceBadge kind="Physical fact" /></div>
      <div className="explorer-stat"><span>Direct oil capacity</span><strong>+0 mb/d</strong><small>Permission does not create oil capacity</small><EvidenceBadge kind="Physical fact" /></div>
      <div className="explorer-stat"><span>Example nodule output</span><strong>{exampleOutput.toFixed(1)} Mt/yr</strong><small>One company proposal · wet tonnes · user scenario</small><EvidenceBadge kind="User scenario" /></div>
      <div className="explorer-stat accent"><span>Assumed indirect oil demand</span><strong>{indirectDemand.toFixed(1)} mb/d</strong><small>Extra EV displacement entered by you</small><EvidenceBadge kind="User assumption" /></div>
    </div>

    <div className="deepwater-layout">
      <section className="explorer-card deepwater-map-card" aria-label="Deep-sea mineral exploration globe">
        <div className="explorer-card-heading"><div><p className="eyebrow">REGIONAL LOCATORS</p><h2>Minerals on the ocean floor</h2><p>These markers identify broad exploration regions. They are not lease boundaries, exact mine sites, or producing facilities.</p></div><span className="small-badge">Approximate positions</span></div>
        <div className="deepwater-layer-bar"><label htmlFor="mineral-filter">Mineral type</label><select id="mineral-filter" value={filter} onChange={event => { setFilter(event.target.value); const first = regions.find(region => event.target.value === 'All minerals' || region.mineral === event.target.value); if (first) setSelectedId(first.id); }}><option>All minerals</option><option>Polymetallic nodules</option><option>Polymetallic sulphides</option><option>Cobalt-rich crusts</option></select></div>
        <div className="deepwater-globe" ref={globeBox}>
          <Suspense fallback={<div className="globe-fallback">Loading mineral globe…</div>}>
            <Globe ref={globeRef} width={width} height={clamp(width * 0.7, 370, 600)}
              onGlobeReady={() => setGlobeReady(true)}
              globeImageUrl="//unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
              bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
              backgroundColor="rgba(0,0,0,0)"
              pointsData={points} pointLat="lat" pointLng="lng" pointsTransitionDuration={0}
              pointColor={region => region.selected ? '#67e8f9' : tones[region.mineral]}
              pointRadius={region => region.selected ? 1.05 : 0.75} pointAltitude={region => region.selected ? 0.05 : 0.025}
              pointLabel={region => `<div class="map-tooltip"><strong>${safe(region.name)}</strong><br>${safe(region.mineral)}<br>Approximate regional locator<br>Exploration, not commercial mining<br>Click for details</div>`}
              onPointClick={choose}
            />
          </Suspense>
        </div>
        <div className="deepwater-map-foot"><span><i className="dot amber"/>Nodules</span><span><i className="dot purple"/>Sulphides</span><span><i className="dot lime"/>Cobalt crusts</span><span><i className="dot" style={{ background: '#67e8f9' }}/>Selected</span><small>Drag to rotate · Scroll to zoom</small></div>
        <div className="deepwater-site-list" aria-label="Select an exploration region">{visible.map(region => <button key={region.id} type="button" aria-pressed={region.id === selectedId} onClick={() => choose(region)}>{region.name}<small>{region.ocean}</small></button>)}</div>
      </section>

      <aside className="explorer-card deepwater-controls">
        <p className="eyebrow">EXPLORATION REGION</p><h2>{selected.name}</h2><p className="selected-region">{selected.ocean}</p>
        <dl className="site-facts"><div><dt>Mineral target</dt><dd>{selected.mineral}</dd></div><div><dt>Potential metals</dt><dd>{selected.minerals}</dd></div><div><dt>Status</dt><dd>{selected.status}</dd></div><div><dt>Map position</dt><dd>Approximate region centre</dd></div></dl>
        <p className="control-note">{selected.detail}</p><EvidenceBadge kind="Source checked" date="2026-09-30" /> <a className="source-link" href={selected.source} target="_blank" rel="noreferrer">Region source ↗</a>
        <div className="control-divider"/>
        <p className="eyebrow">IF MINING WERE APPROVED</p><h3>One nodule project example</h3>
        <p className="control-note">TMC reports a proposed 3.0 million wet tonne/year collection system, subject to regulatory approval. This control explores that single company target. It does not estimate output from all contract areas.</p>
        <label className="mining-switch"><input type="checkbox" checked={mining.permitted} onChange={event => changeMining('permitted', event.target.checked)} /> Assume commercial permission and investment</label>
        <Control label="Example nodule output" value={mining.projectOutput.toFixed(1)} suffix=" Mt/yr" min={0} max={3} step={0.1} disabled={!mining.permitted} onChange={value => changeMining('projectOutput', value)} />
        <a className="source-link" href="https://investors.metals.co/news-releases/news-release-details/tmc-provides-second-quarter-2026-corporate-update" target="_blank" rel="noreferrer">TMC Q2 2026 company target ↗</a>
        <div className="control-divider"/>
        <h3>Possible link to oil demand</h3><p className="control-note">More minerals might ease some battery supply constraints, but mining tonnes cannot be converted to EV sales or oil displacement. Enter an independent extra EV displacement assumption. It remains separate from the battery chemistry choice. Default is zero.</p>
        <Control label="Extra EV oil displacement" value={mining.extraEvDisplacement.toFixed(1)} suffix=" mb/d" min={0} max={2} step={0.1} disabled={!mining.permitted} onChange={value => changeMining('extraEvDisplacement', value)} />
        <button className="reset-button" type="button" onClick={() => setModel(current => ({ ...current, mining: DEFAULT_EXPLORER.mining }))}>Reset mining assumptions</button>
      </aside>
    </div>

    <div className="seabed-insights">
      <StatusTimeline region={selected} />
      <MineralPathway mining={mining} output={exampleOutput} indirectDemand={indirectDemand} changeMining={changeMining} />
      <EnvironmentalEvidence region={selected} />
    </div>

    <section className="explorer-card result-card seabed-summary"><p className="eyebrow">OIL MARKET RESULT</p><h2>Oil supply stays the same</h2><p>Allowing seabed <strong>mineral</strong> mining changes direct oil production and production capacity by <strong>0 mb/d</strong>. Permission alone establishes no global mineral output or oil-price effect. A mine still needs a viable deposit, technology, finance, processing, environmental review, and time.</p><p>Your optional EV assumption changes oil demand by <strong>{indirectDemand.toFixed(1)} mb/d</strong>. Combined with the future demand page's saved sector assumptions ({netDemand(model.demand).toFixed(1)} mb/d), the editable price sensitivity gives <strong>{money(illustrativePrice)}</strong>. That is an illustration from an <a href={snapshot.sources.wti} target="_blank" rel="noreferrer">EIA WTI observation dated {snapshot.wti.date}</a> and user assumptions, not a forecast or a calculated effect of mining. <EvidenceBadge kind="Illustration" /></p><Link className="explorer-action" to={marketLink(combinedDemand, 0, model.priceResponse)}>Open this assumed demand case in market dashboard →</Link></section>
    <footer className="explorer-sources">Locations: <a href="https://isa.org.jm/exploration-contracts/exploration-areas/" target="_blank" rel="noreferrer">ISA exploration areas</a>, <a href="https://isa.org.jm/exploration-contracts/" target="_blank" rel="noreferrer">ISA contract overview</a>, and <a href="https://www.sbma.gov.ck/register-of-titles" target="_blank" rel="noreferrer">Cook Islands licensing register</a>. Project target: <a href="https://investors.metals.co/news-releases/news-release-details/tmc-provides-second-quarter-2026-corporate-update" target="_blank" rel="noreferrer">TMC, August 2026</a>. Context: <a href="https://isa.org.jm/news/from-the-31st-to-the-32nd-session-advancing-the-mining-code-and-strengthening-the-common-heritage-of-humankind/" target="_blank" rel="noreferrer">ISA mining code, September 2026</a> · <a href="https://repository.library.noaa.gov/view/noaa/69973/noaa_69973_DS1.pdf" target="_blank" rel="noreferrer">NOAA impacts</a> · <a href="https://www.iea.org/reports/global-ev-outlook-2026/electric-vehicle-batteries" target="_blank" rel="noreferrer">IEA batteries</a>. Markers are broad region centres and do not reproduce official map boundaries.</footer>
  </main>;
}
