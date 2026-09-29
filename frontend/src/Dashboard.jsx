import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import snapshot from './data/market_snapshot.json';
import fields from './data/globe_fields.json';

const Globe = lazy(() => import('react-globe.gl'));
const API = import.meta.env.VITE_API_URL || 'https://oil-simulator.onrender.com';
const money = value => `$${Number(value).toFixed(2)}`;
const clean = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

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
  const [demand, setDemand] = useState(0);
  const [deepwater, setDeepwater] = useState(0);
  const globeBox = useRef(null);
  const globeWidth = useWidth(globeBox);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    fetch(`${API}/api/market`, { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('API unavailable'); return response.json(); })
      .then(data => {
        if (data?.wti?.date && data.wti.date >= snapshot.wti.date) {
          setMarket(data);
          setSourceState('API snapshot');
        }
      })
      .catch(() => setSourceState('Bundled snapshot'))
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, []);

  const scenarioChange = 5 * (demand - deepwater);
  const scenarioPrice = Math.max(0, market.wti.usd_per_barrel + scenarioChange);
  const fieldVintage = snapshot.field_vintage;
  const color = status => /^operating$/i.test(status) ? '#34d399' : /development|discovered|exploration/i.test(status) ? '#fbbf24' : '#64748b';

  return <main className="dashboard">
    <div className="globe-stage" ref={globeBox} aria-label="Globe showing documented oil and gas extraction fields">
      <Suspense fallback={<div className="globe-fallback">Loading field map…</div>}>
        <Globe width={globeWidth} height={Math.max(420, window.innerHeight - 68)}
          globeImageUrl="//unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
          bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
          backgroundColor="rgba(0,0,0,0)"
          pointsData={fields} pointLat="lat" pointLng="lng"
          pointColor={item => color(item.status)} pointRadius={0.35} pointAltitude={0.012}
          pointLabel={item => `<div class="map-tooltip"><strong>${clean(item.name)}</strong><br>Operator: ${clean(item.operator)}<br>Country: ${clean(item.country)}<br>Reported status: ${clean(item.status)}<br>Field data: ${clean(fieldVintage)}</div>`}
        />
      </Suspense>
      <div className="globe-legend"><span><i className="dot green"/>Operating</span><span><i className="dot amber"/>Other project stage</span><span><i className="dot slate"/>Other</span></div>
    </div>

    <div className="dashboard-content">
      <header className="page-intro"><div><p className="eyebrow">MARKET OBSERVATIONS + SCENARIOS</p><h1>Explore the oil market</h1><p>Real prices and dated activity data. Change assumptions to see an illustrative scenario.</p></div><span className="data-badge">{sourceState} · WTI {market.wti.date}</span></header>

      <section className="market-grid" aria-label="Oil market metrics">
        <MarketCard title="Observed WTI" value={money(market.wti.usd_per_barrel)} detail={`USD/barrel · ${market.wti.date}`} />
        <MarketCard title="Observed Brent" value={money(market.brent.usd_per_barrel)} detail={`USD/barrel · ${market.brent.date}`} />
        <MarketCard title="Scenario WTI" value={money(scenarioPrice)} detail={`${scenarioChange >= 0 ? '+' : ''}${money(scenarioChange)} vs observed · illustrative`} className="scenario-card" />
        <MarketCard title="World oil demand" value={`${market.balance.demand_mbd.toFixed(1)} mb/d`} detail={`EIA estimate · ${market.balance.month}`} />
      </section>

      <section className="lower-grid">
        <div className="map-spacer" aria-hidden="true" />
        <aside className="control-panel">
          <div className="panel-header"><p className="eyebrow">WHAT IF</p><h2>Change the market balance</h2></div>
          <label htmlFor="demand">Demand change <strong>{demand > 0 ? '+' : ''}{demand.toFixed(1)} mb/d</strong></label>
          <input id="demand" type="range" min="-2" max="2" step="0.1" value={demand} onChange={event => setDemand(Number(event.target.value))} />
          <p className="helper">A change relative to current world demand; not an observed change.</p>
          <label htmlFor="deepwater">Extra deepwater supply <strong>+{deepwater.toFixed(1)} mb/d</strong></label>
          <input id="deepwater" type="range" min="0" max="2" step="0.1" value={deepwater} onChange={event => setDeepwater(Number(event.target.value))} />
          <p className="helper">Enter an assumed new supply volume. The field map does not imply these projects are approved or producing.</p>
          <div className="assumption"><strong>How the scenario is calculated</strong><p>Observed WTI + $5 for each 1 mb/d of added demand, minus $5 for each 1 mb/d of added supply. This teaching assumption is not a forecast or a fitted model.</p></div>
          <button className="reset-button" type="button" onClick={() => { setDemand(0); setDeepwater(0); }}>Reset scenario</button>
        </aside>
      </section>

      <section className="context-strip" aria-label="Other data context">
        <div><span className="eyebrow">SUPPLY</span><strong>{market.balance.supply_mbd.toFixed(1)} mb/d</strong><small>EIA world estimate · {market.balance.month}</small></div>
        <div><span className="eyebrow">OFFSHORE RIGS</span><strong>{market.rigs.international_offshore_rigs}</strong><small>Baker Hughes international · {market.rigs.month}</small></div>
        <div><span className="eyebrow">JODI COVERAGE</span><strong>{market.jodi.reporting_countries} countries</strong><small>Reported crude output · {market.jodi.month}; partial coverage</small></div>
        <div><span className="eyebrow">FIELD MAP</span><strong>{fields.length.toLocaleString()} fields</strong><small>GEM {fieldVintage} · source dated</small></div>
      </section>
      <footer className="sources">Sources: <a href={market.sources.wti} target="_blank" rel="noreferrer">EIA prices</a> · <a href={market.sources.balance} target="_blank" rel="noreferrer">EIA STEO</a> · <a href={market.sources.rigs} target="_blank" rel="noreferrer">Baker Hughes</a> · <a href={market.sources.jodi} target="_blank" rel="noreferrer">JODI</a> · <a href={market.sources.fields} target="_blank" rel="noreferrer">GEM fields</a>. Figures show their source dates; they are not a live price feed.</footer>
    </div>
  </main>;
}
