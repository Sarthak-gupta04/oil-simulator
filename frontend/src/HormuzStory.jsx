import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Play, RotateCcw } from 'lucide-react';
import EarthGlobe from './EarthGlobe';
import { prefersReducedMotion } from './motion';
import { buildStory, BYPASS_ARCS, PLACES, ruleVersusMarket, STORY_VIEWS, storyArcs } from './hormuzModel';
import { averageBetween } from './forecastMath';
import chokepoints from './data/chokepoints.json';
import { longDay } from './dates';

const FIELD_COLORS = ['#34d399', '#fbbf24', '#64748b'];
const money = (value, digits = 2) => `$${value.toFixed(digits)}`;
const fieldRadius = item => item.route ? 0.55 : 0.28;
const fieldAltitude = item => item.route ? 0.02 : 0.006;
const fieldColor = item => item.route ? '#c084fc' : FIELD_COLORS[item[2]];
const pointLat = item => item.route ? item.lat : item[0];
const pointLng = item => item.route ? item.lng : item[1];

function useCountTo(target) {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    const began = performance.now();
    const length = prefersReducedMotion() ? 0 : 1400;
    let frame;
    const tick = now => {
      const share = length ? Math.min(1, (now - began) / length) : 1;
      current.current = from + (target - from) * (1 - (1 - share) ** 3);
      setValue(current.current);
      if (share < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

function StoryPrice({ prices, until, guess }) {
  const width = 300;
  const height = 140;
  const left = 32;
  const top = Math.max(128, (guess ?? 0) + 10);
  const bottom = 50;
  const x = index => left + index / (prices.length - 1) * (width - left - 6);
  const y = value => 8 + (top - value) / (top - bottom) * (height - 16);
  const last = Math.max(0, prices.findLastIndex(item => item.date <= until));
  const line = prices.map((item, index) => `${x(index).toFixed(1)},${y(item.usd_per_barrel).toFixed(1)}`).join(' ');
  const current = prices[last];
  return <figure className="story-price">
    <figcaption><span>WTI crude</span><strong>{money(current.usd_per_barrel)}</strong><small>{longDay(current.date)}</small></figcaption>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`WTI price from January 2026 to ${longDay(current.date)}, now ${money(current.usd_per_barrel)}`}>
      {[60, 80, 100, 120].map(level => <g key={level}><line x1={left} x2={width} y1={y(level)} y2={y(level)} className="chart-gridline" /><text x={left - 6} y={y(level) + 3} textAnchor="end" className="story-tick">${level}</text></g>)}
      <defs><clipPath id="story-reveal"><rect x="0" y="0" height={height} width={width} className="story-reveal" style={{ transform: `scaleX(${x(last) / width})` }} /></clipPath></defs>
      <polyline points={line} className="wti-line" clipPath="url(#story-reveal)" />
      {guess != null && <g><line x1={left} x2={width} y1={y(guess)} y2={y(guess)} className="story-guess-line" /><text x={left + 3} y={y(guess) - 4} className="story-tick guess">Your guess {money(guess, 0)}</text></g>}
      <circle r="5" className="wti-point story-dot" style={{ transform: `translate(${x(last)}px, ${y(current.usd_per_barrel)}px)` }} />
    </svg>
  </figure>;
}

function FlowGauge({ flow, normal, label }) {
  const shown = useCountTo(flow);
  const low = flow < normal * 0.6;
  return <div className="story-flow">
    <span>Oil through Hormuz</span>
    <strong>{shown.toFixed(1)} <small>million barrels a day</small></strong>
    <div className="story-flow-track"><i className={low ? 'low' : ''} style={{ width: `${flow / normal * 100}%` }} /></div>
    <small>{label}</small>
  </div>;
}

function guessVerdict(guess, peak) {
  const gap = guess - peak;
  if (Math.abs(gap) <= 5) return `You were within ${money(Math.abs(gap))}. That is a very good read of the market.`;
  return gap > 0
    ? `You guessed ${money(gap)} too high. A simple rule overshoots as well, as the next step shows.`
    : `You guessed ${money(-gap)} too low. Losing this much oil at once was new for the market.`;
}

export default function HormuzStory({ market, hormuz }) {
  const [step, setStep] = useState(0);
  const [guess, setGuess] = useState(100);
  const [locked, setLocked] = useState(false);
  const [fields, setFields] = useState([]);
  const globe = useRef(null);
  const card = useRef(null);
  const story = useMemo(() => buildStory(market.wti_history, hormuz), [market, hormuz]);
  const rule = useMemo(() => ruleVersusMarket(hormuz), [hormuz]);

  useEffect(() => {
    let live = true;
    import('./data/fields_lite.json').then(module => { if (live) setFields(module.default); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const points = useMemo(() => [...fields, ...chokepoints.routes.map(route => ({ ...route, route: true }))], [fields]);
  const scene = story.scenes[step];
  const arcs = useMemo(() => step === 0 ? [] : [...storyArcs(scene.flow), ...(scene.bypass ? BYPASS_ARCS : [])], [step, scene]);
  const rings = useMemo(() => scene.closed ? [PLACES.hormuz] : [], [scene]);
  const labels = useMemo(() => step === 0 ? [] : scene.bypass ? [PLACES.hormuz, PLACES.yanbu, PLACES.bab] : [PLACES.hormuz], [step, scene]);

  const go = next => {
    setStep(next);
    globe.current?.flyTo(STORY_VIEWS[next], 1800);
    if (next === 0) setLocked(false);
    // Move keyboard and screen-reader users to the new text.
    requestAnimationFrame(() => card.current?.focus({ preventScroll: true }));
  };
  const lockGuess = () => { setLocked(true); go(3); };
  const before = averageBetween(market.wti_history, '2025-10-01', '2025-12-31');

  return <section className="globe-panel story-panel" aria-label="The 2026 Hormuz oil shock, replayed on a globe">
    <EarthGlobe ref={globe} label="Globe showing oil and gas fields and oil shipping routes" startView={STORY_VIEWS[0]} spin={step === 0}
      heightFor={width => Math.round(Math.min(640, Math.max(340, width * 0.58)))}
      pointsData={points} pointLat={pointLat} pointLng={pointLng} pointColor={fieldColor} pointRadius={fieldRadius}
      pointAltitude={fieldAltitude} pointResolution={5} pointsMerge
      arcsData={arcs} arcColor="color" arcStroke="stroke" arcDashLength={0.35} arcDashGap="gap" arcDashInitialGap="offset"
      arcDashAnimateTime="time" arcAltitudeAutoScale={0.32} arcsTransitionDuration={600}
      ringsData={rings} ringColor={() => '#fb7185'} ringMaxRadius={6} ringPropagationSpeed={2.4} ringRepeatPeriod={900}
      labelsData={labels} labelText="name" labelSize={1} labelDotRadius={0.35} labelColor={() => '#f8fafc'} labelResolution={2} labelAltitude={0.03} />

    <div className="story-card" ref={card} tabIndex={-1} aria-live="polite">
      {step > 0 && <p className="story-progress"><span>{step} of 5</span>{[1, 2, 3, 4, 5].map(item => <i key={item} className={item <= step ? 'done' : ''} />)}</p>}

      {step === 0 && <>
        <p className="eyebrow">REPLAY THE 2026 OIL SHOCK</p>
        <h2>What happens when the Gulf’s only sea exit shuts?</h2>
        <p>In February 2026 war closed the Strait of Hormuz, the exit for about a fifth of the world’s oil. Replay it, and test your instinct against the market.</p>
        <button type="button" className="story-primary" onClick={() => go(1)}><Play size={17} /> Start the replay</button>
        <p className="story-hint">Two minutes. Or drag the globe to explore {fields.length ? fields.length.toLocaleString('en-US') : '7,537'} oil and gas fields.</p>
      </>}

      {step === 1 && <>
        <h2>A narrow exit</h2>
        <p>At the end of 2025, <strong>{story.normal.toFixed(1)} million barrels a day</strong> left the Gulf through one strait, mostly for Asia. Oil averaged {money(before)}.</p>
        <p className="story-hint">Each arrow is about one million barrels a day. Arrows show direction, not exact sea lanes.</p>
      </>}

      {step === 2 && <>
        <h2>28 February: the strait shuts</h2>
        <p>War begins and tankers stop. Flow later averages just <strong>{story.closed.toFixed(1)} million barrels a day</strong>. The last price before the war was {money(story.lastCalm.usd_per_barrel)}.</p>
        <label className="story-guess" htmlFor="story-guess">How high did oil go? <strong>{money(guess, 0)}</strong></label>
        <input id="story-guess" type="range" min="60" max="200" step="1" value={guess} disabled={locked} onChange={event => setGuess(Number(event.target.value))} />
        <button type="button" className="story-primary" onClick={lockGuess}>{locked ? 'See the answer' : 'Lock in my guess'}</button>
      </>}

      {step === 3 && <>
        <h2>It peaked at {money(story.peak.usd_per_barrel)}</h2>
        <p>That was {longDay(story.peak.date)}, {Math.round((story.peak.usd_per_barrel / story.lastCalm.usd_per_barrel - 1) * 100)}% above the last price before the war.</p>
        {locked && <p className="story-verdict">{guessVerdict(guess, story.peak.usd_per_barrel)}</p>}
      </>}

      {step === 4 && <>
        <h2>A closed strait is not the same as lost oil</h2>
        <p>Suppose each missing million barrels a day adds $5. The answer depends on what you count as missing:</p>
        <div className="story-bars" role="img" aria-label={`Counting all blocked oil predicts plus ${money(rule.fromFlow, 0)}. Counting only oil that was not produced predicts plus ${money(rule.fromOil, 0)}. The average price really rose ${money(rule.actual, 0)}.`}>
          <div><span>All blocked oil</span><i style={{ width: '100%' }} className="rule" /><strong>+{money(rule.fromFlow, 0)}</strong></div>
          <div><span>Oil truly lost</span><i style={{ width: `${rule.fromOil / rule.fromFlow * 100}%` }} className="rule" /><strong>+{money(rule.fromOil, 0)}</strong></div>
          <div><span>Real price</span><i style={{ width: `${rule.actual / rule.fromFlow * 100}%` }} /><strong>+{money(rule.actual, 0)}</strong></div>
        </div>
        <p>The strait lost {rule.flowLost.toFixed(1)} million barrels a day, but only about {rule.oilLost.toFixed(1)} million truly went missing. Saudi oil took the Red Sea detour (green), countries opened record emergency stocks, and people used less oil, above all in China. The real reaction was about <strong>{money(rule.perMillion)} per million barrels</strong>.</p>
        <p className="story-hint">Real price: April to June average against October to December.</p>
      </>}

      {step === 5 && <>
        <h2>So where does oil go next?</h2>
        <p>A June deal reopened the strait and prices fell. New attacks pushed oil back to {money(story.rebound.usd_per_barrel)} by {longDay(story.rebound.date)}. Then more Middle East oil got out, and by {longDay(story.latest.date)} it was {money(story.latest.usd_per_barrel)}.</p>
        <p>Nobody can name the next price. A tested model can say how wide the range should be.</p>
        <Link className="story-primary" to="/forecast">See the forecast <ArrowRight size={17} /></Link>
      </>}

      {step > 0 && <div className="story-nav">
        <button type="button" onClick={() => go(step - 1)}><ArrowLeft size={15} /> Back</button>
        {step !== 2 && step < 5 && <button type="button" className="next" onClick={() => go(step + 1)}>Next <ArrowRight size={15} /></button>}
        {step === 5 && <button type="button" onClick={() => go(0)}><RotateCcw size={14} /> Start again</button>}
      </div>}
    </div>

    {step > 0 && <aside className="story-readout" aria-label="Oil flow and price at this point in the story">
      <FlowGauge flow={scene.flow} normal={story.normal} label={scene.flowLabel} />
      <StoryPrice prices={story.prices} until={scene.until} guess={locked && step >= 3 ? guess : null} />
      <p className="story-sources">Flows: <a href={hormuz.source} target="_blank" rel="noreferrer">EIA</a> quarterly averages. Lost output: <a href={hormuz.lost_production_source} target="_blank" rel="noreferrer">EIA</a>. Stocks: <a href="https://www.iea.org/news/iea-member-countries-to-carry-out-largest-ever-oil-stock-release-amid-market-disruptions-from-middle-east-conflict/" target="_blank" rel="noreferrer">IEA</a>.</p>
    </aside>}

    <div className="globe-legend"><span><i className="dot green" />Producing field</span><span><i className="dot amber" />Planned field</span><span><i className="dot slate" />Closed or unknown</span><span><i className="dot purple" />Shipping chokepoint</span><Link to="/explore">Open the full map →</Link></div>
  </section>;
}
