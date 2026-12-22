import React, { useState } from 'react';
import { scenarioPrice } from './scenarioMath';

const quote = value => `"${String(value ?? '').replaceAll('"', '""')}"`;

function shareUrl(scenarios, response) {
  const { A, B } = scenarios;
  const params = new URLSearchParams({ v: '1', ad: A.demand, as: A.deepwater, al: A.shippingLoss || 0,
    bd: B.demand, bs: B.deepwater, bl: B.shippingLoss || 0, rate: response });
  return `${window.location.origin}/?${params}`;
}

function buildCsv(scenarios, response, market) {
  const rows = [['section', 'item', 'value', 'unit', 'as_of', 'source'],
    ['observation', 'WTI', market.wti.usd_per_barrel, 'USD/barrel', market.wti.date, market.sources.wti],
    ['observation', 'Brent', market.brent.usd_per_barrel, 'USD/barrel', market.brent.date, market.sources.brent],
    ['assumption', 'price response', response, 'USD/barrel per 1 mb/d', '', 'user setting']];
  for (const [id, scenario] of Object.entries(scenarios)) {
    rows.push([`scenario ${id}`, 'demand change', scenario.demand, 'mb/d', '', 'user setting'],
      [`scenario ${id}`, 'extra supply', scenario.deepwater, 'mb/d', '', 'user setting'],
      [`scenario ${id}`, 'shipping loss', scenario.shippingLoss || 0, 'mb/d', '', 'user setting'],
      [`scenario ${id}`, 'scenario WTI', scenarioPrice(market.wti.usd_per_barrel, scenario, response).toFixed(2), 'USD/barrel', market.wti.date, 'calculated']);
  }
  return rows.map(row => row.map(quote).join(',')).join('\r\n');
}

export default function ScenarioReport({ scenarios, response, market }) {
  const [notice, setNotice] = useState('');
  const link = shareUrl(scenarios, response);
  const csv = `data:text/csv;charset=utf-8,${encodeURIComponent(`\uFEFF${buildCsv(scenarios, response, market)}`)}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setNotice('Link copied.'); }
    catch { setNotice('Your browser blocked copying. Select the link and copy it.'); }
  };
  return <section className="data-panel feature-panel" id="scenario-report" aria-labelledby="report-title">
    <div className="report-row"><div><h2 id="report-title">Share your scenario</h2><p className="panel-intro">The link opens the site with your two scenarios loaded.</p></div>
      <div className="report-actions"><button type="button" onClick={copy}>Copy link</button><a href={csv} download="oil-scenario-report.csv">Download CSV</a></div></div>
    <label className="visually-hidden" htmlFor="share-link">Scenario link</label>
    <input id="share-link" className="feature-input" readOnly value={link} onFocus={event => event.target.select()} />
    <p className="inline-confirmation" role="status">{notice}</p>
  </section>;
}
