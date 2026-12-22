import test from 'node:test';
import assert from 'node:assert/strict';
import { averageBetween, chanceBelow, formatChance, niceTicks, priceAt, priceBuckets, rangeFor } from './forecastMath.js';

const horizon = { levels: [0.01, 0.1, 0.5, 0.9, 0.99], prices: [50, 60, 80, 100, 120] };

test('a price and its chance are the inverse of each other', () => {
  for (const price of [55, 60, 72, 80, 95, 110]) {
    assert.ok(Math.abs(priceAt(horizon, chanceBelow(horizon, price)) - price) < 1e-9);
  }
});

test('chances are capped where the model has too little evidence', () => {
  assert.equal(chanceBelow(horizon, 1), 0.01);
  assert.equal(chanceBelow(horizon, 500), 0.99);
  assert.equal(formatChance(0.01), 'under 1%');
  assert.equal(formatChance(0.99), 'over 99%');
});

test('the 80% range uses the 10% and 90% levels', () => {
  const range = rangeFor(horizon, 0.8);
  assert.ok(Math.abs(range.low - 60) < 1e-9 && Math.abs(range.high - 100) < 1e-9);
});

test('odds buckets add up to the covered probability', () => {
  const total = priceBuckets(horizon, 50, 120, 5).reduce((sum, item) => sum + item.chance, 0);
  assert.ok(Math.abs(total - 0.98) < 1e-9);
});

test('axis ticks surround the data', () => {
  const ticks = niceTicks(61.2, 138.4);
  assert.ok(ticks[0] <= 61.2 && ticks.at(-1) >= 138.4);
});

test('averages use only the requested dates', () => {
  const history = [['2025-01-01', 10], ['2025-01-02', 20], ['2025-02-01', 90]].map(([date, usd_per_barrel]) => ({ date, usd_per_barrel }));
  assert.equal(averageBetween(history, '2025-01-01', '2025-01-31'), 15);
  assert.equal(averageBetween(history, '2024-01-01', '2024-01-31'), null);
});
