import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, CloudLightning, Fuel, Ship, Waves } from 'lucide-react';
import snapshot from './data/market_snapshot.json';
import forecast from './data/forecast.json';
import HormuzStory from './HormuzStory';
import FanChart from './FanChart';
import ScenarioLab from './ScenarioLab';
import SensitivityPanel from './SensitivityPanel';
import PriceHistory from './PriceHistory';
import WeeklyPulse from './WeeklyPulse';
import ScenarioReport from './ScenarioReport';
import { DEFAULT_RESPONSE } from './scenarioMath';
import { rangeFor } from './forecastMath';
import { CLOSURE_DATE } from './hormuzModel';
import { readSharedState } from './shareState';
import { shortDate } from './dates';

const DEFAULT_SCENARIOS = { A: { demand: 1, deepwater: 0, shippingLoss: 0 }, B: { demand: 0, deepwater: 1, shippingLoss: 0 } };
const TOOLS = [
  ['/shipping', Ship, 'Close a shipping route', 'Shut any of seven chokepoints and count the missing barrels.'],
  ['/explore', CloudLightning, 'Follow a hurricane', 'Watch five Gulf storms cross thousands of oil fields.'],
  ['/demand', Fuel, 'Change how the world uses oil', 'Move cars, planes, power and plastics up or down.'],
  ['/seabed-mining', Waves, 'Dive to the deep sea', 'See where oil ends and seabed minerals begin.'],
];
const EVENTS = [...forecast.recent_shocks, { date: CLOSURE_DATE, label: 'Strait of Hormuz closes' }].sort((a, b) => a.date.localeCompare(b.date));
const money = (value, digits = 2) => `$${value.toFixed(digits)}`;

function monthChange(history) {
  const latest = history.at(-1);
  const cutoff = new Date(Date.parse(latest.date) - 30 * 86400000).toISOString().slice(0, 10);
  const earlier = history.findLast(item => item.date <= cutoff);
  return earlier ? latest.usd_per_barrel - earlier.usd_per_barrel : null;
}

function PriceCard({ title, latest, history }) {
  const change = monthChange(history);
  return <article className="market-card"><span className="eyebrow">{title}</span><strong>{money(latest.usd_per_barrel)}</strong>
    <small>{change != null && <b className={change >= 0 ? 'rise' : 'fall'}>{change >= 0 ? '▲' : '▼'} {money(Math.abs(change))} </b>}in 30 days · {shortDate(latest.date)}</small></article>;
}

export default function Dashboard() {
  const shared = useMemo(readSharedState, []);
  const { hash } = useLocation();
  const [scenarios, setScenarios] = useState(shared?.scenarios || DEFAULT_SCENARIOS);
  const [response, setResponse] = useState(shared?.dollarsPerMbd || DEFAULT_RESPONSE);
  const wti = snapshot.wti.usd_per_barrel;
  const month = rangeFor(forecast.horizons['20']);
  const quarters = forecast.hormuz.quarters;
  const normalFlow = quarters[0].flow_mbd;
  const latestFlow = quarters.at(-1);
  const history = useMemo(() => snapshot.wti_history.filter(item => item.date <= forecast.data_through), []);

  useEffect(() => {
    if (shared || hash === '#simulator') document.getElementById('simulator')?.scrollIntoView();
  }, [shared, hash]);

  const updateScenario = (id, key, value) => setScenarios(current => ({ ...current, [id]: { ...current[id], [key]: value } }));
  const reset = () => { setScenarios(DEFAULT_SCENARIOS); setResponse(DEFAULT_RESPONSE); };

  return <main className="dashboard"><div className="dashboard-content">
    <header className="page-intro"><div><h1>What really moves the price of oil?</h1><p>Replay the 2026 oil shock, see a tested forecast, then run your own scenario.</p></div></header>

    <section className="market-grid" aria-label="Oil market now">
      <PriceCard title="WTI crude" latest={snapshot.wti} history={snapshot.wti_history} />
      <PriceCard title="Brent crude" latest={snapshot.brent} history={snapshot.brent_history} />
      <Link to="/forecast" className="market-card scenario-card"><span className="eyebrow">Next month, 80% range</span><strong>{money(month.low, 0)} – {money(month.high, 0)}</strong><small>From the tested model <ArrowRight size={13} aria-hidden="true" /></small></Link>
      <article className="market-card"><span className="eyebrow">Oil through Hormuz</span><strong>{latestFlow.flow_mbd.toFixed(1)} mb/d</strong><small><b className="fall">▼ {Math.round((1 - latestFlow.flow_mbd / normalFlow) * 100)}%</b> since late 2025 · {latestFlow.quarter.replace('Q', ' Q')}</small></article>
    </section>

    <HormuzStory market={snapshot} hormuz={forecast.hormuz} />

    <section className="lab-card lab-hero home-forecast" aria-labelledby="home-forecast-title">
      <div className="lab-hero-copy"><p className="eyebrow">MACHINE LEARNING FORECAST</p><h2 id="home-forecast-title">Where could it go next?</h2>
        <p>{Object.keys(forecast.validation.average_skill_pct).length} models, from simple averages to an LSTM neural network, competed on decades of prices. The winner gives a range, and shows how often it was right.</p>
        <Link className="story-primary" to="/forecast">Open the forecast <ArrowRight size={17} /></Link></div>
      <FanChart history={history} fan={forecast.fan} days={60} past={90} />
    </section>

    <div id="simulator" className="anchor-target">
      <ScenarioLab scenarios={scenarios} observedWti={wti} dollarsPerMbd={response} onChange={updateScenario} onReset={reset} />
      <SensitivityPanel dollarsPerMbd={response} onRateChange={setResponse} events={forecast.supply_events} hormuz={forecast.hormuz} />
    </div>

    <section className="insights-grid" aria-label="Market history and weekly indicators">
      <PriceHistory wtiHistory={snapshot.wti_history} brentHistory={snapshot.brent_history} sources={snapshot.sources} shocks={EVENTS} />
      <WeeklyPulse weekly={snapshot.weekly} sources={snapshot.sources} />
    </section>

    <nav className="tool-cards" aria-label="More to explore">{TOOLS.map(([to, Icon, title, text]) =>
      <Link key={to} to={to}><Icon size={22} aria-hidden="true" /><strong>{title}</strong><span>{text}</span></Link>)}</nav>

    <ScenarioReport scenarios={scenarios} response={response} market={snapshot} />
    <footer className="sources">Sources: <a href={snapshot.sources.wti} target="_blank" rel="noreferrer">EIA prices</a> · <a href={forecast.hormuz.source} target="_blank" rel="noreferrer">EIA chokepoint flows</a> · <a href={snapshot.sources.fields} target="_blank" rel="noreferrer">Global Energy Monitor fields</a>. Prices are updated in batches, not live; each number shows its date.</footer>
  </div></main>;
}
