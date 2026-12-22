import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import snapshot from './data/market_snapshot.json';
import { DEFAULT_EXPLORER, explorerPrice, extraMiningDemand, marketLink, netDemand, readExplorer, writeExplorer } from './explorerModel';
import { longMonth, shortDate } from './dates';
import './explorers.css';

const sectors = [
  { key: 'road', title: 'Road fuels', description: 'EVs, efficiency, biofuels, and travel', min: -2, max: 2, tone: 'cyan' },
  { key: 'power', title: 'Oil-fired electricity', description: 'Hydro, wind, solar, nuclear, and gas displacement', min: -0.6, max: 0.6, tone: 'blue' },
  { key: 'aviation', title: 'Aviation fuels', description: 'Flight activity and fuel efficiency', min: -1, max: 1, tone: 'violet' },
  { key: 'petrochemicals', title: 'Petrochemical feedstocks', description: 'Plastics and chemical production', min: -2, max: 2, tone: 'amber' },
  { key: 'recycling', title: 'Materials efficiency', description: 'Recycling and lower demand for virgin feedstock', min: -1, max: 0, tone: 'green' },
];
const signed = value => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}`;
const money = value => `$${value.toFixed(2)}`;

function SectorControl({ sector, value, onChange }) {
  return <div className="sector-control"><div className="sector-control-head"><div><label htmlFor={`sector-${sector.key}`}>{sector.title}</label><small>{sector.description}</small></div><strong className={value < 0 ? 'negative' : value > 0 ? 'positive' : ''}>{signed(value)} mb/d</strong></div><input id={`sector-${sector.key}`} type="range" min={sector.min} max={sector.max} step="0.1" value={value} onChange={event => onChange(Number(event.target.value))} /></div>;
}

export default function DemandTransition() {
  const [model, setModel] = useState(readExplorer);
  useEffect(() => writeExplorer(model), [model]);
  const change = netDemand(model.demand);
  const miningDemand = extraMiningDemand(model.mining);
  const demandOnlyPrice = explorerPrice(snapshot.wti.usd_per_barrel, change, 0, model.priceResponse);
  const combinedPrice = explorerPrice(snapshot.wti.usd_per_barrel, change + miningDemand, 0, model.priceResponse);
  const sectorChange = (key, value) => setModel(current => ({ ...current, demand: { ...current.demand, [key]: value } }));
  const futureArithmetic = snapshot.balance.demand_mbd + change;

  return <main className="explorer-page demand-page">
    <header className="explorer-hero"><div><p className="eyebrow">DEMAND</p><h1>Where will oil still be used?</h1><p>Electric cars push oil use down while planes and plastics push it up. Set each one and see who wins.</p></div></header>
    <div className="explorer-stat-grid">
      <div className="explorer-stat"><span>The world uses now</span><strong>{snapshot.balance.demand_mbd.toFixed(1)} mb/d</strong><small><a href={snapshot.sources.balance} target="_blank" rel="noreferrer">EIA estimate</a>, {longMonth(`${snapshot.balance.month}-01`)}</small></div>
      <div className="explorer-stat"><span>Your change</span><strong>{signed(change)} mb/d</strong><small>All five sliders together</small></div>
      <div className="explorer-stat"><span>New total</span><strong>{futureArithmetic.toFixed(1)} mb/d</strong><small>Now plus your change</small></div>
      <div className="explorer-stat accent"><span>Simulated WTI</span><strong>{money(combinedPrice)}</strong><small>From {money(snapshot.wti.usd_per_barrel)} on {shortDate(snapshot.wti.date)}</small></div>
    </div>

    <div className="demand-layout">
      <section className="explorer-card demand-controls"><div className="explorer-card-heading"><div><p className="eyebrow">YOUR FUTURE</p><h2>Change demand by sector</h2><p>In million barrels a day (mb/d).</p></div></div>
        {sectors.map(sector => <SectorControl key={sector.key} sector={sector} value={model.demand[sector.key]} onChange={value => sectorChange(sector.key, value)} />)}
        <div className="demand-controls-foot"><button className="reset-button" type="button" onClick={() => setModel(current => ({ ...current, demand: DEFAULT_EXPLORER.demand }))}>Reset</button><Link to="/seabed-mining">Explore the deep sea →</Link></div>
      </section>

      <section className="explorer-card demand-results"><p className="eyebrow">RESULT</p><h2>What offsets what?</h2>
        <div className="bridge-axis"><span>Less demand</span><span>0</span><span>More demand</span></div>
        <div className="bridge-bars">{sectors.map(sector => {
          const value = model.demand[sector.key];
          const width = `${Math.min(50, Math.abs(value) / 2 * 50)}%`;
          return <div className="bridge-row" key={sector.key}><span>{sector.title}</span><div className="bridge-track"><i className="bridge-mid"/><i className={`bridge-fill ${sector.tone}`} style={{ width, left: value < 0 ? `calc(50% - ${width})` : '50%' }}/></div><strong>{signed(value)}</strong></div>;
        })}</div>
        <div className="bridge-total"><span>Net demand change</span><strong>{signed(change)} mb/d</strong></div>
        <div className="demand-price-comparison"><div><span>These sliders alone</span><strong>{money(demandOnlyPrice)}</strong></div><div><span>Plus your deep-sea page choice</span><strong>{money(combinedPrice)}</strong></div></div>
        <p className="scenario-note">Each million barrels a day moves the price by ${model.priceResponse}, the same setting as the rest of the site.</p>
        <Link className="explorer-action" to={marketLink(change + miningDemand, 0, model.priceResponse)}>Open this in the simulator →</Link>
      </section>
    </div>

    <div className="explorer-bottom-grid demand-context">
      <section className="explorer-card"><p className="eyebrow">THE TRANSITION</p><h2>Not all oil is burned as fuel</h2><p>Electric cars cut road fuel. Clean power replaces oil only where oil is burned for electricity. Planes have few alternatives yet, and oil is also the raw material for plastics.</p><p>The IEA expects petrochemicals to become the main source of oil demand growth, although that growth slowed in 2025.</p><a href="https://www.iea.org/reports/oil-2025/executive-summary" target="_blank" rel="noreferrer">IEA Oil 2025 ↗</a> · <a href="https://www.iea.org/reports/global-energy-review-2026/oil" target="_blank" rel="noreferrer">IEA 2026 review ↗</a></section>
      <section className="explorer-card"><p className="eyebrow">HOW IT IS CALCULATED</p><h2>Simple on purpose</h2><p>The page adds your five changes to EIA’s estimate of world oil use, then moves the latest WTI price by ${model.priceResponse} for each million barrels a day.</p><p>Real sectors affect each other and take years to change. The starting values are examples, not a forecast.</p></section>
    </div>
    <footer className="explorer-sources">Demand reference: <a href={snapshot.sources.balance} target="_blank" rel="noreferrer">EIA STEO, {longMonth(`${snapshot.balance.month}-01`)}</a>. Sector directions: <a href="https://www.iea.org/reports/global-energy-review-2026/oil" target="_blank" rel="noreferrer">IEA Global Energy Review 2026</a>.</footer>
  </main>;
}
