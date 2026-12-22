import React, { useEffect, useMemo, useState } from 'react';
import { niceTicks } from './forecastMath';
import { longMonth } from './dates';

const WIDTH = 520;
const HEIGHT = 220;
const PLOT = { left: 40, right: 14, top: 14, bottom: 14 };
const money = value => `$${value.toFixed(2)}`;

function RoundChart({ round, guess, revealed }) {
  const { history, future, low, high } = round;
  const values = [...history, ...(revealed ? future : []), low, high, guess];
  const ticks = niceTicks(Math.min(...values), Math.max(...values), 4);
  const total = history.length + future.length - 1;
  const now = history.length - 1;
  const x = index => PLOT.left + index / total * (WIDTH - PLOT.left - PLOT.right);
  const y = value => PLOT.top + (ticks.at(-1) - value) / (ticks.at(-1) - ticks[0]) * (HEIGHT - PLOT.top - PLOT.bottom);
  const start = history.at(-1);
  return <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="game-chart" role="img" aria-label={revealed ? `The price moved from ${money(start)} to ${money(future.at(-1))}` : `Ninety days of prices ending at ${money(start)}`}>
    {ticks.map(tick => <g key={tick}><line x1={PLOT.left} x2={WIDTH - PLOT.right} y1={y(tick)} y2={y(tick)} className="chart-gridline" /><text x={PLOT.left - 7} y={y(tick) + 4} textAnchor="end" className="chart-label">${tick}</text></g>)}
    {revealed && <polygon className="game-range" points={`${x(now)},${y(start)} ${x(total)},${y(high)} ${x(total)},${y(low)}`} />}
    <polyline className="wti-line" points={history.map((value, index) => `${x(index)},${y(value)}`).join(' ')} />
    {revealed && <polyline className="game-future" points={[start, ...future].map((value, index) => `${x(now + index)},${y(value)}`).join(' ')} />}
    <line x1={x(now)} x2={x(now)} y1={PLOT.top} y2={HEIGHT - PLOT.bottom} className="fan-now" />
    <circle cx={x(total)} cy={y(guess)} r="6" className="game-guess" />
  </svg>;
}

function shuffled(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

export default function BeatTheModel() {
  const [rounds, setRounds] = useState(null);
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState({ played: 0, you: 0, model: 0 });

  useEffect(() => {
    let live = true;
    import('./data/game_rounds.json').then(module => { if (live) setRounds(shuffled(module.default)); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const round = rounds?.[index % rounds.length];
  const start = round?.history.at(-1);
  const bounds = useMemo(() => start ? { min: Math.floor(start * 0.6), max: Math.ceil(start * 1.4) } : null, [start]);
  if (!round) return <section className="lab-card"><h2>Can you beat “no change”?</h2><p className="lab-lead">Loading real moments from the past…</p></section>;

  const current = guess ?? Math.round(start);
  const actual = round.future.at(-1);
  const youWon = Math.abs(current - actual) < Math.abs(start - actual);
  const inRange = actual >= round.low && actual <= round.high;
  const reveal = () => {
    setRevealed(true);
    setScore(old => ({ played: old.played + 1, you: old.you + (youWon ? 1 : 0), model: old.model + (inRange ? 1 : 0) }));
  };
  const next = () => { setIndex(old => old + 1); setGuess(null); setRevealed(false); };

  return <section className="lab-card" aria-labelledby="game-title">
    <div className="lab-card-head"><h2 id="game-title">Can you beat “no change”?</h2>{score.played > 0 && <span className="game-score" aria-live="polite">You {score.you}/{score.played} · Model range {score.model}/{score.played}</span>}</div>
    <p className="lab-lead">A real moment from the past, date hidden. Where was oil 20 trading days later?</p>
    <RoundChart round={round} guess={current} revealed={revealed} />
    <label className="lab-slider" htmlFor="game-guess">Your guess <strong>${current}</strong></label>
    <input id="game-guess" type="range" min={bounds.min} max={bounds.max} step="1" value={current} disabled={revealed} onChange={event => setGuess(Number(event.target.value))} />
    {revealed && <p className="game-result" role="status">It was <strong>{longMonth(round.date)}</strong> and oil went from {money(start)} to <strong>{money(actual)}</strong>. {youWon ? 'You beat “no change”.' : 'Saying “no change” was closer, or just as close.'} The model’s range {inRange ? 'held' : 'missed'}: {money(round.low)} – {money(round.high)}.</p>}
    <button type="button" className="story-primary" onClick={revealed ? next : reveal}>{revealed ? 'Next round' : 'Show what happened'}</button>
  </section>;
}
