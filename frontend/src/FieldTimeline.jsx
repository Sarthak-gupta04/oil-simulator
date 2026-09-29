import React, { useMemo, useState } from 'react';
import { activeSupply } from './scenarioMath';

const stageName = { discovery: 'Discovery', fid: 'Investment decision', production_start: 'First production' };

export default function FieldTimeline({ fields, field, vintage, timeline, onTimelineChange, onSelectField, onApplySupply }) {
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState(false);
  const matches = useMemo(() => search.trim().length < 2 ? [] : fields.filter(item => `${item.name} ${item.country}`.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 6), [fields, search]);
  const { target, startYear, rampYears, viewYear } = timeline;
  const active = activeSupply(target, startYear, rampYears, viewYear);
  const update = (key, value) => { onTimelineChange(current => ({ ...current, [key]: value })); setApplied(false); };
  const milestones = ['discovery', 'fid', 'production_start'];

  return <section className="data-panel feature-panel" id="field-timeline" aria-label="Field development timeline">
    <div className="panel-heading"><div><p className="eyebrow">01 · PROJECT TIMELINE</p><h2>From discovery to production</h2></div><span className="small-badge">GEM {vintage}</span></div>
    <p className="panel-intro">Select a map marker or search for a field. These are the years reported in the {vintage} workbook; an “expected” year was a plan at that release, not a verified outcome.</p>
    <label className="feature-label" htmlFor="field-search">Find a field</label>
    <input id="field-search" className="feature-input" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name or country" />
    {matches.length > 0 && <div className="field-results">{matches.map(item => <button key={item.id} type="button" onClick={() => { onSelectField(item.id); setSearch(''); }}>{item.name} <small>{item.country} · {item.id}</small></button>)}</div>}
    <div className="selected-field"><strong>{field.name}</strong><span>{field.country} · {field.fuel_type} · {field.status}</span>{field.wiki_url && <a href={field.wiki_url} target="_blank" rel="noreferrer">Field record ↗</a>}</div>
    <ol className="timeline-steps">{milestones.map(key => <li key={key}><span>{stageName[key]}</span><strong>{field[key] ? field[key].year : 'Not reported'}</strong>{field[key]?.expected && <small>Expected as of {vintage}</small>}</li>)}</ol>
    <div className="timeline-simulator">
      <h3>Explore a hypothetical supply ramp</h3>
      <p>This example is independent of the selected field. GEM does not supply a production target for every marker.</p>
      <label htmlFor="supply-target">Target addition <strong>{target.toFixed(1)} mb/d</strong></label><input id="supply-target" type="range" min="0" max="2" step="0.1" value={target} onChange={event => update('target', Number(event.target.value))} />
      <label htmlFor="supply-start">First production year <strong>{startYear}</strong></label><input id="supply-start" type="range" min="2026" max="2042" step="1" value={startYear} onChange={event => update('startYear', Number(event.target.value))} />
      <label htmlFor="supply-ramp">Years to full output <strong>{rampYears}</strong></label><input id="supply-ramp" type="range" min="1" max="8" step="1" value={rampYears} onChange={event => update('rampYears', Number(event.target.value))} />
      <label htmlFor="view-year">View year <strong>{viewYear}</strong></label><input id="view-year" type="range" min="2026" max="2045" step="1" value={viewYear} onChange={event => update('viewYear', Number(event.target.value))} />
      <div className="feature-result"><div><span>Illustrative output in {viewYear}</span><strong>{active.toFixed(1)} mb/d</strong></div><button type="button" onClick={() => { onApplySupply(active); setApplied(true); }}>Use in scenario B</button></div>
      {applied && <p className="inline-confirmation" role="status">Scenario B now uses {active.toFixed(1)} mb/d of hypothetical extra supply.</p>}
    </div>
    <p className="data-source"><a href="https://globalenergymonitor.org/projects/global-oil-gas-extraction-tracker/" target="_blank" rel="noreferrer">Global Energy Monitor field data</a></p>
  </section>;
}
