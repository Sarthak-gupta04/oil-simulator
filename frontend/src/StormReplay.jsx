import React, { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';

function distanceKm(a, b) {
  const radians = degrees => degrees * Math.PI / 180;
  const deltaLat = radians(b.lat - a.lat);
  const deltaLng = radians(b.lng - a.lng);
  const term = Math.sin(deltaLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(deltaLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(term)));
}

export default function StormReplay({ data, stormId, step, fields, onSelectStorm, onStep }) {
  const storm = data.storms.find(item => item.id === stormId) || data.storms[0];
  const activeStep = Math.min(step, storm.points.length - 1);
  const point = storm.points[activeStep];
  const [playing, setPlaying] = useState(false);
  const atEnd = activeStep >= storm.points.length - 1;
  useEffect(() => {
    if (!playing) return undefined;
    if (atEnd) { setPlaying(false); return undefined; }
    const timer = setTimeout(() => onStep(activeStep + 1), 280);
    return () => clearTimeout(timer);
  }, [playing, atEnd, activeStep, onStep]);
  const toggle = () => { if (!playing && atEnd) onStep(0); setPlaying(current => !current); };
  const nearby = fields.filter(field => field.lat >= 15 && field.lat <= 34 && field.lng >= -99 && field.lng <= -80 && distanceKm(field, point) <= 250);

  return <section className="data-panel feature-panel" id="storm-replay" aria-label="Historical Gulf storm replay">
    <div className="panel-heading"><div><p className="eyebrow">STORMS</p><h2>Follow a Gulf storm</h2></div><span className="small-badge">NOAA HURDAT2</span></div>
    <p className="panel-intro">Press play and watch the storm cross the oil fields of the Gulf.</p>
    <label className="feature-label" htmlFor="storm-select">Historical storm</label>
    <select id="storm-select" className="feature-input" value={storm.id} onChange={event => { setPlaying(false); onSelectStorm(event.target.value); }}>{data.storms.map(item => <option key={item.id} value={item.id}>{item.name} · {item.year}</option>)}</select>
    <label className="feature-label" htmlFor="storm-step">Track position <strong>{activeStep + 1} / {storm.points.length}</strong></label>
    <button type="button" className="story-primary storm-play" onClick={toggle}>{playing ? <Pause size={16} /> : <Play size={16} />} {playing ? 'Pause' : 'Play the storm'}</button>
    <input id="storm-step" type="range" min="0" max={storm.points.length - 1} value={activeStep} onChange={event => { setPlaying(false); onStep(Number(event.target.value)); }} />
    <div className="storm-facts"><div><span>Recorded position</span><strong>{point.time}</strong></div><div><span>Maximum sustained wind</span><strong>{point.wind_kt} kt</strong></div><div><span>Fields within 250 km</span><strong>{nearby.length}</strong></div></div>
    <p className="data-source">Track from <a href={data.source} target="_blank" rel="noreferrer">NOAA HURDAT2</a> ({data.source_file}). The field count is by distance only, not reported damage.</p>
  </section>;
}
