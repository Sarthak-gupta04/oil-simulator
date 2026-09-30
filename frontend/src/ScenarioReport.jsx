import React, { useState } from 'react';
import { activeSupply, scenarioPrice } from './scenarioMath';

function shareUrl({ scenarios, dollarsPerMbd, fieldId, routeId, stormId, stormStep, timeline, shipping, replayDate, replayScenarioId, mapLayer }) {
  const params = new URLSearchParams({ v: '1', ad: scenarios.A.demand, as: scenarios.A.deepwater, al: scenarios.A.shippingLoss || 0,
    bd: scenarios.B.demand, bs: scenarios.B.deepwater, bl: scenarios.B.shippingLoss || 0, rate: dollarsPerMbd,
    field: fieldId, route: routeId, storm: stormId, step: stormStep, layer: mapLayer,
    target: timeline.target, start: timeline.startYear, ramp: timeline.rampYears, view: timeline.viewYear,
    delay: shipping.delayedPercent, unavailable: shipping.unavailable,
    replay: replayDate || '', replayScenario: replayScenarioId });
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

const quote = value => `"${String(value ?? '').replaceAll('"', '""')}"`;

function buildCsv(state, market, field, route, storm, stormPoint) {
    const rows = [['section', 'item', 'value', 'unit', 'as_of', 'source']];
    const add = (...cells) => rows.push(cells);
    add('observation', 'WTI', market.wti.usd_per_barrel, 'USD/barrel', market.wti.date, market.sources.wti);
    add('observation', 'Brent', market.brent.usd_per_barrel, 'USD/barrel', market.brent.date, market.sources.brent);
    add('assumption', 'price response', state.dollarsPerMbd, 'USD/barrel per 1 mb/d net demand', '', 'user setting');
    for (const id of ['A', 'B']) {
      const scenario = state.scenarios[id];
      add(`scenario ${id}`, 'demand change', scenario.demand, 'mb/d', '', 'user setting');
      add(`scenario ${id}`, 'extra supply', scenario.deepwater, 'mb/d', '', 'user setting');
      add(`scenario ${id}`, 'shipping loss', scenario.shippingLoss || 0, 'mb/d', '', 'user setting');
      add(`scenario ${id}`, 'illustrative WTI', scenarioPrice(market.wti.usd_per_barrel, scenario, state.dollarsPerMbd).toFixed(2), 'USD/barrel', market.wti.date, 'illustrative calculation');
    }
    add('context', 'selected field', field.name, field.country, market.field_vintage, market.sources.fields);
    add('context', 'map layer', state.mapLayer === 'wells' ? 'Global extraction fields and India recorded wells' : 'Global extraction fields', '', state.mapLayer === 'wells' ? `${market.field_vintage}; 2020` : market.field_vintage, state.mapLayer === 'wells' ? `${market.sources.fields}; https://vedas.sac.gov.in/energymap/view/powergis.jsp` : market.sources.fields);
    add('timeline assumption', 'target addition', state.timeline.target, 'mb/d', '', 'user setting');
    add('timeline assumption', 'first production year', state.timeline.startYear, 'year', '', 'user setting');
    add('timeline assumption', 'ramp length', state.timeline.rampYears, 'years', '', 'user setting');
    add('timeline result', 'active supply', activeSupply(state.timeline.target, state.timeline.startYear, state.timeline.rampYears, state.timeline.viewYear), 'mb/d', state.timeline.viewYear, 'illustrative calculation');
    add('context', 'selected chokepoint', route.name, `${route.flow_mbd} mb/d transit`, '1H 2025', 'https://www.eia.gov/international/content/analysis/special_topics/World_Oil_Transit_Chokepoints/');
    add('shipping assumption', 'share delayed', state.shipping.delayedPercent, 'percent', '', 'user setting');
    add('shipping result', 'transit exposed', (route.flow_mbd * state.shipping.delayedPercent / 100).toFixed(2), 'mb/d', '1H 2025 basis', 'illustrative calculation');
    add('shipping assumption', 'oil unavailable', state.shipping.unavailable, 'mb/d', '', 'user setting');
    add('replay', 'starting date', state.replayDate, '', state.replayDate, market.sources.wti);
    add('replay', 'selected scenario', state.replayScenarioId, '', '', 'user setting');
    add('context', 'selected storm', `${storm.name} ${storm.year}`, stormPoint.time, 'historical track', 'https://www.nhc.noaa.gov/data/');
    return rows.map(row => row.map(quote).join(',')).join('\r\n');
}

export default function ScenarioReport({ state, market, field, route, storm, stormPoint }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const link = shareUrl(state);
  const csvHref = `data:text/csv;charset=utf-8,${encodeURIComponent(`\uFEFF${buildCsv(state, market, field, route, storm, stormPoint)}`)}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setCopyFailed(false); }
    catch { setCopyFailed(true); setCopied(false); }
  };

  return <section className="data-panel feature-panel" id="scenario-report" aria-label="Share and export scenario report">
    <div className="panel-heading"><div><p className="eyebrow">06 · SHARE YOUR WORK</p><h2>Scenario report</h2></div></div>
    <p className="panel-intro">Save both scenarios, timeline and shipping settings, replay date, and selected map views in a link. Download a dated CSV with observations, assumptions, results, and source URLs.</p>
    <div className="report-summary"><div><span>Scenario A</span><strong>${scenarioPrice(market.wti.usd_per_barrel, state.scenarios.A, state.dollarsPerMbd).toFixed(2)}</strong></div><div><span>Scenario B</span><strong>${scenarioPrice(market.wti.usd_per_barrel, state.scenarios.B, state.dollarsPerMbd).toFixed(2)}</strong></div><div><span>WTI observation</span><strong>{market.wti.date}</strong></div></div>
    <div className="report-actions"><button type="button" onClick={copy}>Copy scenario link</button><a href={csvHref} download="oil-scenario-report.csv">Download CSV report</a></div>
    {copied && <p className="inline-confirmation" role="status">Scenario link copied.</p>}
    {copyFailed && <p className="scenario-note" role="status">Clipboard access is unavailable. Select the link below to copy it.</p>}
    <label className="feature-label" htmlFor="share-link">Scenario link</label><input id="share-link" className="feature-input" readOnly value={link} onFocus={event => event.target.select()} />
    <p className="data-source">A shared link restores settings and selections; the observation may update when the market snapshot is refreshed. The CSV records the loaded snapshot's source dates.</p>
  </section>;
}
