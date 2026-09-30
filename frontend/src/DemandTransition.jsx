import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import snapshot from './data/market_snapshot.json';
import { DEFAULT_EXPLORER, explorerPrice, extraMiningDemand, marketLink, netDemand, readExplorer, writeExplorer } from './explorerModel';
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
    <header className="explorer-hero"><div><p className="eyebrow">PAGE 03 · DEMAND FUTURES</p><h1>Where will oil still be used?</h1><p>Test how road transport, power, aviation, and petrochemicals pull demand in different directions. Compare the total with your optional EV assumption on the mining page.</p></div><span className="explorer-pill">Scenario · not a forecast</span></header>
    <div className="explorer-stat-grid">
      <div className="explorer-stat"><span>EIA demand reference</span><strong>{snapshot.balance.demand_mbd.toFixed(1)} mb/d</strong><small>World · {snapshot.balance.month} estimate</small><a className="evidence-badge" href={snapshot.sources.balance} target="_blank" rel="noreferrer">EIA estimate · {snapshot.balance.month} ↗</a></div>
      <div className="explorer-stat"><span>Net assumed shift</span><strong>{signed(change)} mb/d</strong><small>Sum of five user controls</small><span className="evidence-badge user-assumption">User assumption</span></div>
      <div className="explorer-stat"><span>Arithmetic demand level</span><strong>{futureArithmetic.toFixed(1)} mb/d</strong><small>Reference + assumed shift</small><span className="evidence-badge illustration">Arithmetic</span></div>
      <div className="explorer-stat accent"><span>Combined market case</span><strong>{money(combinedPrice)}</strong><small>Includes {miningDemand.toFixed(1)} mb/d optional EV displacement</small><span className="evidence-badge illustration">Illustrative price</span></div>
    </div>

    <div className="demand-layout">
      <section className="explorer-card demand-controls"><div className="explorer-card-heading"><div><p className="eyebrow">BUILD A CASE</p><h2>Change demand by sector</h2><p>Each slider is a change from the dated EIA world demand reference, measured in million barrels per day. These are assumptions, not sector forecasts.</p></div></div>
        {sectors.map(sector => <SectorControl key={sector.key} sector={sector} value={model.demand[sector.key]} onChange={value => sectorChange(sector.key, value)} />)}
        <div className="demand-controls-foot"><button className="reset-button" type="button" onClick={() => setModel(current => ({ ...current, demand: DEFAULT_EXPLORER.demand }))}>Reset demand assumptions</button><Link to="/seabed-mining">Explore seabed minerals →</Link></div>
      </section>

      <section className="explorer-card demand-results"><p className="eyebrow">DEMAND BRIDGE</p><h2>What offsets what?</h2><p className="control-note">Bars show each assumption's contribution to the net change. Left reduces oil-liquids demand; right increases it.</p>
        <div className="bridge-axis"><span>Less demand</span><span>0</span><span>More demand</span></div>
        <div className="bridge-bars">{sectors.map(sector => {
          const value = model.demand[sector.key];
          const width = `${Math.min(50, Math.abs(value) / 2 * 50)}%`;
          return <div className="bridge-row" key={sector.key}><span>{sector.title}</span><div className="bridge-track"><i className="bridge-mid"/><i className={`bridge-fill ${sector.tone}`} style={{ width, left: value < 0 ? `calc(50% - ${width})` : '50%' }}/></div><strong>{signed(value)}</strong></div>;
        })}</div>
        <div className="bridge-total"><span>Net demand change</span><strong>{signed(change)} mb/d</strong></div>
        <div className="demand-price-comparison"><div><span>Sector effect alone</span><strong>{money(demandOnlyPrice)}</strong></div><div><span>With optional EV assumption</span><strong>{money(combinedPrice)}</strong></div></div>
        <p className="scenario-note">Prices apply the same editable {model.priceResponse} $/barrel per 1 mb/d teaching assumption used elsewhere on the site. Petrochemical feedstocks include natural gas liquids, so this is only a broad oil-market proxy.</p>
        <Link className="explorer-action" to={marketLink(change + miningDemand, 0, model.priceResponse)}>Open combined case in market dashboard →</Link>
      </section>
    </div>

    <div className="explorer-bottom-grid demand-context">
      <section className="explorer-card"><p className="eyebrow">THE TRANSITION</p><h2>Fuel and feedstock move differently</h2><p>EVs and efficiency can reduce road-fuel use. Cleaner electricity replaces oil only where oil is actually burned for power. Aviation can still grow while those uses fall. Petrochemical feedstocks may rise, but recycling and alternative materials can change that path.</p><p>The IEA says petrochemicals are set to become the dominant source of global oil demand growth, while its review of 2025 also recorded slower feedstock growth. Treat that direction as a scenario to test, not a guaranteed outcome.</p><a href="https://www.iea.org/reports/oil-2025/executive-summary" target="_blank" rel="noreferrer">IEA Oil 2025 ↗</a> · <a href="https://www.iea.org/reports/global-energy-review-2026/oil" target="_blank" rel="noreferrer">IEA 2026 review ↗</a></section>
      <section className="explorer-card"><p className="eyebrow">HOW TO READ THE NUMBERS</p><h2>A transparent illustration</h2><p>The {snapshot.balance.month} EIA figure is a dated estimate for world oil consumption. Adding your sector assumptions to it gives an arithmetic comparison, not a forecast for a chosen future year.</p><p>The optional EV displacement from the <Link to="/seabed-mining">seabed mining page</Link> is stored in this browser. It is a user assumption, not a conversion from mineral tonnes. Reset either page to start a new case. Oil price sensitivity is also an editable assumption.</p><a href={snapshot.sources.balance} target="_blank" rel="noreferrer">EIA STEO source ↗</a></section>
    </div>
    <footer className="explorer-sources">Demand reference: <a href={snapshot.sources.balance} target="_blank" rel="noreferrer">EIA STEO, {snapshot.balance.month}</a>. Sector directions: <a href="https://www.iea.org/reports/global-energy-review-2026/oil" target="_blank" rel="noreferrer">IEA Global Energy Review 2026</a>. All slider values and resulting prices are illustrative.</footer>
  </main>;
}
