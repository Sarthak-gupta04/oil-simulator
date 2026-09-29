import React from 'react';
import snapshot from './data/market_snapshot.json';

export default function Presentation() {
  return <main className="explain-page">
    <p className="eyebrow">METHOD & SOURCES</p><h1>How the simulator works</h1>
    <p className="lead">Explore dated market observations, compare two hypothetical scenarios, and inspect weekly U.S. supply indicators. A scenario is a learning tool, not a prediction.</p>
    <div className="explain-grid">
      <section className="explain-card"><h2>Observed prices</h2><p>WTI and Brent spot prices come from the U.S. Energy Information Administration. The history chart shows up to five years of daily observations, with their dates. The current bundled WTI observation is {snapshot.wti.date}.</p><a href={snapshot.sources.wti} target="_blank" rel="noreferrer">EIA WTI source</a></section>
      <section className="explain-card"><h2>Supply and demand</h2><p>The latest historical world supply and consumption estimates come from EIA's Short Term Energy Outlook ({snapshot.balance.month}). Forecast months are excluded from the observed baseline.</p><a href={snapshot.sources.balance} target="_blank" rel="noreferrer">EIA STEO workbook</a></section>
      <section className="explain-card"><h2>Illustrative scenario</h2><p>We assume each 1 million barrels/day increase in demand raises the displayed WTI scenario by $5/barrel; each 1 million barrels/day of extra supply lowers it by $5/barrel. This coefficient is an explicit assumption. It was not estimated from data, so no predictive accuracy claim is made.</p></section>
      <section className="explain-card"><h2>Rig activity and JODI</h2><p>Baker Hughes reports {snapshot.rigs.international_offshore_rigs} international offshore rigs for {snapshot.rigs.month}. Its geographic coverage is incomplete. JODI's latest crude output figure covers {snapshot.jodi.reporting_countries} reporting countries; it is not a global total.</p><a href={snapshot.sources.jodi} target="_blank" rel="noreferrer">JODI downloads</a></section>
      <section className="explain-card wide"><h2>Weekly U.S. market pulse</h2><p>The pulse shows commercial crude stocks, domestic production, and crude inputs to refineries for the week ending {snapshot.weekly.week_ending}. These describe the United States, not the world. The week-to-week changes are observations and are not used to calculate the hypothetical scenario prices.</p><a href={snapshot.sources.weekly_stocks} target="_blank" rel="noreferrer">EIA weekly stocks</a> · <a href={snapshot.sources.weekly_balance} target="_blank" rel="noreferrer">EIA balance sheet</a></section>
      <section className="explain-card wide"><h2>About the field map</h2><p>Map markers are oil and gas extraction fields from Global Energy Monitor's {snapshot.field_vintage} release. They are not individual active drilling rigs. Marker color reflects the original reported project status. The source file does not establish water depth or production capacity for these points, so the map makes neither claim.</p><a href={snapshot.sources.fields} target="_blank" rel="noreferrer">GEM tracker</a></section>
    </div>
  </main>;
}
