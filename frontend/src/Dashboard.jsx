import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import snapshot from './data/market_snapshot.json';
import fields from './data/globe_fields.json';
import ScenarioLab from './ScenarioLab';
import { scenarioPrice } from './scenarioMath';
import PriceHistory from './PriceHistory';
import WeeklyPulse from './WeeklyPulse';

const Globe = lazy(() => import('react-globe.gl'));
const API = import.meta.env.VITE_API_URL || 'https://oil-simulator.onrender.com';
const money = value => `$${Number(value).toFixed(2)}`;
const DEFAULT_SCENARIOS = { A: { demand: 1, deepwater: 0 }, B: { demand: 0, deepwater: 1 } };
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
  const [scenarios, setScenarios] = useState(DEFAULT_SCENARIOS);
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
        <MarketCard title="Scenario A" value={money(scenarioPrice(market.wti.usd_per_barrel, scenarios.A))} detail="Illustrative · edit below" className="scenario-card" />
        <MarketCard title="Scenario B" value={money(scenarioPrice(market.wti.usd_per_barrel, scenarios.B))} detail="Illustrative · edit below" className="scenario-card" />
      </section>

      <section className="lower-grid">
        <div className="map-spacer" aria-hidden="true" />
        <ScenarioLab scenarios={scenarios} observedWti={market.wti.usd_per_barrel} onChange={updateScenario} onReset={resetScenarios} />
      </section>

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
      <footer className="sources">Sources: <a href={market.sources.wti} target="_blank" rel="noreferrer">EIA prices</a> · <a href={market.sources.balance} target="_blank" rel="noreferrer">EIA STEO</a> · <a href={market.sources.rigs} target="_blank" rel="noreferrer">Baker Hughes</a> · <a href={market.sources.jodi} target="_blank" rel="noreferrer">JODI</a> · <a href={market.sources.fields} target="_blank" rel="noreferrer">GEM fields</a>. Figures show their source dates; they are not a live price feed.</footer>
    </div>
  </main>;
}
