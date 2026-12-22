import React from 'react';
import { Link } from 'react-router-dom';
import snapshot from './data/market_snapshot.json';
import forecast from './data/forecast.json';
import { DEFAULT_RESPONSE } from './scenarioMath';
import { REPOSITORY } from './SiteFooter';
import { longDate } from './dates';

const out = { target: '_blank', rel: 'noreferrer' };
const DATA = [
  ['WTI and Brent prices', 'Daily, 5 years shown', longDate(snapshot.wti.date), 'EIA', snapshot.sources.wti],
  ['Prices used to train the models', `Daily since ${forecast.data_from.slice(0, 4)}`, longDate(forecast.data_through), 'EIA', snapshot.sources.wti],
  ['Oil through Hormuz', 'Quarterly averages', forecast.hormuz.quarters.at(-1).quarter.replace('Q', ' Q'), 'EIA', forecast.hormuz.source],
  ['Shipping chokepoints', 'Average flow', 'First half of 2025', 'EIA', 'https://www.eia.gov/international/content/analysis/special_topics/World_Oil_Transit_Chokepoints/'],
  ['World oil supply and use', 'Monthly estimate', snapshot.balance.month, 'EIA', snapshot.sources.balance],
  ['United States weekly numbers', 'Stocks, output, refineries', longDate(snapshot.weekly.week_ending), 'EIA', snapshot.sources.weekly_stocks],
  ['Oil and gas fields', '7,537 mapped sites', snapshot.field_vintage, 'Global Energy Monitor', snapshot.sources.fields],
  ['India wells', '18,949 wells', '2020', 'VEDAS', 'https://vedas.sac.gov.in/energymap/view/powergis.jsp'],
  ['Hurricanes', 'Five recorded tracks', 'Historical', 'NOAA', 'https://www.nhc.noaa.gov/data/'],
  ['Deep-sea regions', 'Exploration contracts', 'September 2026', 'International Seabed Authority', 'https://isa.org.jm/exploration-contracts/'],
];

export default function Presentation() {
  return <main className="explain-page">
    <p className="eyebrow">HOW IT WORKS</p><h1>What is real, and what is a guess</h1>
    <p className="lead">This site shows how oil prices react when supply breaks. Prices, flows and field locations are real data. Scenarios are simple maths on top, and the forecast is a tested model.</p>
    <p><a className="story-primary" href={REPOSITORY} {...out}>Read the code on GitHub</a></p>
    <div className="explain-grid">
      <section className="explain-card"><h2>The simulator</h2><p>It takes the latest WTI price and adds a fixed amount for each million barrels a day of missing oil. The default is ${DEFAULT_RESPONSE}, which is close to what happened when the Strait of Hormuz closed in 2026. You can change it from $1 to $10.</p><p>Real markets do not follow a straight line, so read the result as a rough size, not a prediction.</p></section>
      <section className="explain-card"><h2>The forecast</h2><p>Eight models compete to say how far the price could move. They range from a plain average to an LSTM neural network. Each is tested on years it never saw, and the one that did best on 2005–2015 is used.</p><p>Models that try to name an exact price are tested too, and their scores are shown even when they fail. <Link to="/forecast">See the results</Link>.</p></section>
      <section className="explain-card"><h2>The Hormuz story</h2><p>Flows are quarterly averages, so the exact daily flow during the closure is not shown. Each arrow stands for about one million barrels a day and shows the direction of trade, not a ship’s route.</p><p>Lost production is averaged from EIA’s April, May and June 2026 estimates. EIA warns that ship tracking near Hormuz has been unreliable since the war began.</p></section>
      <section className="explain-card"><h2>Shipping routes</h2><p>For each day, the page takes the blocked oil and subtracts detours, extra production and emergency stocks. What is left is the missing oil.</p><p>It starts from flows and prices in the first half of 2025, before the crisis. Starting from today’s price would count the closure twice.</p></section>
      <section className="explain-card"><h2>Deep sea</h2><p>Seabed mining produces metals, not oil. The page shows a planned project, using the metal content its owner reports. Region markers show the middle of an area, not its borders.</p></section>
      <section className="explain-card"><h2>Fields and storms</h2><p>Markers are oil and gas fields, not drilling rigs. “Expected” years are company plans at the time of the data release. The storm tool counts fields within 250 km of the storm, which does not mean they were damaged.</p></section>
      <section className="explain-card wide"><h2>Where the data comes from</h2><div className="table-scroll"><table className="lab-table"><thead><tr><th scope="col">Data</th><th scope="col">What</th><th scope="col">Up to</th><th scope="col">Source</th></tr></thead>
        <tbody>{DATA.map(([name, what, until, source, link]) => <tr key={name}><th scope="row">{name}</th><td>{what}</td><td>{until}</td><td><a href={link} {...out}>{source}</a></td></tr>)}</tbody></table></div>
        <p>Data is refreshed in batches by a script, not live. Each number on the site shows its own date.</p></section>
    </div>
  </main>;
}
