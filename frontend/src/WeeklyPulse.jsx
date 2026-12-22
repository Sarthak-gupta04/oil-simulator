import React from 'react';
import { shortDate } from './dates';

const signed = value => `${value >= 0 ? '+' : '−'}${Math.abs(value).toLocaleString('en-US')}`;
const signedDecimal = value => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(1)}`;

export default function WeeklyPulse({ weekly, sources }) {
  if (!weekly) return null;
  return <section className="data-panel weekly-panel" aria-label="Weekly United States petroleum indicators">
    <div className="panel-heading"><div><p className="eyebrow">EIA WEEKLY PETROLEUM STATUS REPORT</p><h2>U.S. market pulse</h2></div><span className="small-badge">Week to {shortDate(weekly.week_ending)}</span></div>
    <p className="panel-intro">Three weekly numbers traders watch in the United States.</p>
    <div className="pulse-list">
      <div><span>Commercial crude stocks</span><strong>{weekly.commercial_crude_stocks.value_mmbbl.toFixed(1)} million bbl</strong><small>{signedDecimal(weekly.commercial_crude_stocks.change_mmbbl)} million bbl from prior week</small></div>
      <div><span>Domestic crude production</span><strong>{weekly.domestic_production.value_mbd.toFixed(2)} mb/d</strong><small>{signed(weekly.domestic_production.change_kbd)} thousand b/d from prior week</small></div>
      <div><span>Crude inputs to refineries</span><strong>{weekly.refinery_inputs.value_mbd.toFixed(2)} mb/d</strong><small>{signed(weekly.refinery_inputs.change_kbd)} thousand b/d from prior week</small></div>
    </div>
    <p className="data-source"><a href={sources.weekly_stocks} target="_blank" rel="noreferrer">EIA stocks</a> · <a href={sources.weekly_balance} target="_blank" rel="noreferrer">EIA weekly report</a></p>
  </section>;
}
