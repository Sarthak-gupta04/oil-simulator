import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BatteryCharging, Droplets, Ship } from 'lucide-react';
import regions from './data/seabed_regions.json';
import snapshot from './data/market_snapshot.json';
import { DEFAULT_EXPLORER, explorerPrice, extraMiningDemand, marketLink, netDemand, readExplorer, writeExplorer } from './explorerModel';
import EarthGlobe from './EarthGlobe';
import SeabedDive from './SeabedDive';
import { EnvironmentalEvidence, EvidenceBadge, MineralPathway, StatusTimeline } from './SeabedInsights';
import { shortDate } from './dates';
import './explorers.css';

const money = value => `$${value.toFixed(2)}`;
const signed = value => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(1)}`;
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
  const globeRef = useRef(null);
  useEffect(() => writeExplorer(model), [model]);
  const selected = regions.find(region => region.id === selectedId) || regions[0];
  const visible = useMemo(() => regions.filter(region => filter === 'All minerals' || region.mineral === filter), [filter]);
  const view = useMemo(() => ({ lat: selected.lat, lng: selected.lng, altitude: 1.7 }), [selected]);
  useEffect(() => { globeRef.current?.flyTo(view, 900); }, [view]);
  const points = useMemo(() => visible.map(region => ({ ...region, selected: region.id === selectedId })), [visible, selectedId]);
  const mining = model.mining;
  const exampleOutput = mining.permitted ? mining.projectOutput : 0;
  const indirectDemand = extraMiningDemand(mining);
  const combinedDemand = netDemand(model.demand) + indirectDemand;
  const price = explorerPrice(snapshot.wti.usd_per_barrel, combinedDemand, 0, model.priceResponse);
  const changeMining = (key, value) => setModel(current => ({ ...current, mining: { ...current.mining, [key]: value } }));
  const choose = region => setSelectedId(region.id);

  return <main className="explorer-page">
    <header className="explorer-hero"><div><p className="eyebrow">DEEP SEA</p><h1>Oil, metal and the bottom of the sea</h1><p>People drill for oil offshore and want to mine metals from the deep seabed. Here is how the two really connect.</p></div></header>

    <SeabedDive />

    <section className="lab-card" aria-labelledby="answer-title">
      <div className="answer-card"><strong>No.</strong><div><h2 id="answer-title">Does deep-sea mining bring up oil?</h2><p>Miners scoop loose metal nodules off the mud and never drill. Oil sits kilometres down inside rock, mostly near continents. So mining adds no oil to the market, but the two industries are linked in three other ways:</p></div></div>
      <div className="link-cards">
        <article><Ship size={22} aria-hidden="true" /><strong>The same ships</strong><p>Hidden Gem, the ship that lifted nodules from 4.3 kilometres down in 2022, was built as an oil drilling ship and later converted.</p><a href="https://allseas.com/hidden-gem" target="_blank" rel="noreferrer">Allseas ↗</a></article>
        <article><Droplets size={22} aria-hidden="true" /><strong>Oil already goes deep</strong><p>Deepwater fields supply nearly 8% of the world’s oil. Seabed mining borrows the same kind of ships, long pipes and underwater robots.</p><a href="https://worldoil.com/news/2026/5/8/otc-2026-deepwater-re-emerges-as-critical-supply-engine-amid-global-exploration-slowdown/" target="_blank" rel="noreferrer">World Oil ↗</a></article>
        <article><BatteryCharging size={22} aria-hidden="true" /><strong>Batteries cut oil use</strong><p>Nickel and cobalt can go into car batteries. Electric vehicles already replaced about 1.7 million barrels of oil a day in 2025.</p><a href="https://www.iea.org/reports/global-ev-outlook-2026/outlook-for-electric-mobility-chap-9-11" target="_blank" rel="noreferrer">IEA ↗</a></article>
      </div>
    </section>

    <div className="deepwater-layout">
      <section className="explorer-card deepwater-map-card" aria-label="Deep-sea mineral exploration globe">
        <div className="explorer-card-heading"><div><p className="eyebrow">MAP</p><h2>Where companies want to mine</h2><p>Each marker is the middle of a large exploration region. No commercial mine is running yet.</p></div></div>
        <div className="deepwater-layer-bar"><label htmlFor="mineral-filter">Mineral type</label><select id="mineral-filter" value={filter} onChange={event => { setFilter(event.target.value); const first = regions.find(region => event.target.value === 'All minerals' || region.mineral === event.target.value); if (first) setSelectedId(first.id); }}><option>All minerals</option><option>Polymetallic nodules</option><option>Polymetallic sulphides</option><option>Cobalt-rich crusts</option></select></div>
        <div className="deepwater-globe"><EarthGlobe ref={globeRef} label="Globe with deep-sea mineral regions" startView={view} heightFor={width => Math.round(Math.max(340, Math.min(600, width * 0.7)))}
          pointsData={points} pointLat="lat" pointLng="lng" pointColor={region => region.selected ? '#67e8f9' : tones[region.mineral]}
          pointRadius={region => region.selected ? 1.05 : 0.75} pointAltitude={region => region.selected ? 0.05 : 0.025}
          pointLabel={region => `<div class="map-tooltip"><strong>${safe(region.name)}</strong><br>${safe(region.mineral)}</div>`} onPointClick={choose} /></div>
        <div className="deepwater-map-foot"><span><i className="dot amber"/>Nodules</span><span><i className="dot purple"/>Sulphides</span><span><i className="dot lime"/>Cobalt crusts</span><span><i className="dot" style={{ background: '#67e8f9' }}/>Selected</span></div>
        <div className="deepwater-site-list" aria-label="Select an exploration region">{visible.map(region => <button key={region.id} type="button" aria-pressed={region.id === selectedId} onClick={() => choose(region)}>{region.name}<small>{region.ocean}</small></button>)}</div>
      </section>

      <aside className="explorer-card deepwater-controls">
        <p className="eyebrow">EXPLORATION REGION</p><h2>{selected.name}</h2><p className="selected-region">{selected.ocean}</p>
        <dl className="site-facts"><div><dt>Mineral target</dt><dd>{selected.mineral}</dd></div><div><dt>Potential metals</dt><dd>{selected.minerals}</dd></div><div><dt>Status</dt><dd>{selected.status}</dd></div></dl>
        <p className="control-note">{selected.detail}</p><EvidenceBadge kind="Source checked" date="2026-09-30" /> <a className="source-link" href={selected.source} target="_blank" rel="noreferrer">Region source ↗</a>
        <div className="control-divider"/>
        <p className="eyebrow">TRY IT</p><h3>What if one mine opened?</h3>
        <p className="control-note">The Metals Company plans to collect 3 million wet tonnes of nodules a year if it gets a permit.</p>
        <label className="mining-switch"><input type="checkbox" checked={mining.permitted} onChange={event => changeMining('permitted', event.target.checked)} /> Assume it gets permission</label>
        <Control label="Nodules collected" value={mining.projectOutput.toFixed(1)} suffix=" Mt/yr" min={0} max={3} step={0.1} disabled={!mining.permitted} onChange={value => changeMining('projectOutput', value)} />
        <a className="source-link" href="https://investors.metals.co/news-releases/news-release-details/tmc-provides-second-quarter-2026-corporate-update" target="_blank" rel="noreferrer">Company plan, 2026 ↗</a>
        <div className="control-divider"/>
        <h3>Would it cut oil use?</h3><p className="control-note">Nobody can turn tonnes of nodules into a number of electric cars. Pick your own guess for the oil that extra electric cars would replace.</p>
        <Control label="Oil replaced by extra electric cars" value={mining.extraEvDisplacement.toFixed(1)} suffix=" mb/d" min={0} max={2} step={0.1} disabled={!mining.permitted} onChange={value => changeMining('extraEvDisplacement', value)} />
        <button className="reset-button" type="button" onClick={() => setModel(current => ({ ...current, mining: DEFAULT_EXPLORER.mining }))}>Reset</button>
      </aside>
    </div>

    <div className="seabed-insights">
      <StatusTimeline region={selected} />
      <MineralPathway mining={mining} output={exampleOutput} indirectDemand={indirectDemand} changeMining={changeMining} />
      <EnvironmentalEvidence region={selected} />
    </div>

    <section className="explorer-card result-card seabed-summary"><p className="eyebrow">BACK TO OIL</p><h2>What would this do to the oil price?</h2><p>Mining adds <strong>no oil supply</strong>. Your guess for electric cars changes oil use by <strong>{indirectDemand.toFixed(1)} million barrels a day</strong>. Add the {signed(netDemand(model.demand))} mb/d set on the <Link to="/demand">demand page</Link>, and the simulator puts WTI at <strong>{money(price)}</strong>, against {money(snapshot.wti.usd_per_barrel)} on {shortDate(snapshot.wti.date)}.</p><Link className="explorer-action" to={marketLink(combinedDemand, 0, model.priceResponse)}>Open this in the simulator →</Link></section>
    <footer className="explorer-sources">Locations: <a href="https://isa.org.jm/exploration-contracts/exploration-areas/" target="_blank" rel="noreferrer">ISA exploration areas</a>, <a href="https://isa.org.jm/exploration-contracts/" target="_blank" rel="noreferrer">ISA contract overview</a>, and <a href="https://www.sbma.gov.ck/register-of-titles" target="_blank" rel="noreferrer">Cook Islands licensing register</a>. Project target: <a href="https://investors.metals.co/news-releases/news-release-details/tmc-provides-second-quarter-2026-corporate-update" target="_blank" rel="noreferrer">TMC, August 2026</a>. Context: <a href="https://isa.org.jm/news/from-the-31st-to-the-32nd-session-advancing-the-mining-code-and-strengthening-the-common-heritage-of-humankind/" target="_blank" rel="noreferrer">ISA mining code, September 2026</a> · <a href="https://repository.library.noaa.gov/view/noaa/69973/noaa_69973_DS1.pdf" target="_blank" rel="noreferrer">NOAA impacts</a> · <a href="https://www.iea.org/reports/global-ev-outlook-2026/electric-vehicle-batteries" target="_blank" rel="noreferrer">IEA batteries</a>.</footer>
  </main>;
}
