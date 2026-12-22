import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_RESPONSE, RESPONSE_RANGE } from './scenarioMath.js';

const read = name => JSON.parse(readFileSync(new URL(`./data/${name}.json`, import.meta.url)));
const market = read('market_snapshot');
const forecast = read('forecast');

test('the forecast was built from the prices shown on the site', () => {
  assert.equal(forecast.data_through, market.wti.date);
  assert.equal(forecast.price, market.wti.usd_per_barrel);
});

test('forecast ranges are ordered and widen with time', () => {
  const widths = Object.values(forecast.horizons).map(({ prices }) => {
    assert.ok(prices.every((price, index) => index === 0 || price >= prices[index - 1]));
    return prices.at(-1) - prices[0];
  });
  assert.ok(widths[0] < widths[1] && widths[1] < widths[2]);
});

test('every model is scored on the test years, including the ones that failed', () => {
  for (const rows of Object.values(forecast.test.ranges)) assert.equal(rows.length, 8);
  assert.deepEqual(forecast.test.points.map(row => row.model).sort(), ['boosting', 'forest', 'lstm', 'no_change', 'ridge']);
  assert.ok(forecast.test.ranges['20'].some(row => row.model === forecast.model));
});

test('the default price response stays close to the 2026 closure', () => {
  const price = name => forecast.hormuz.quarters.find(item => item.quarter === name).wti;
  const measured = (price('2026Q2') - price('2025Q4')) / forecast.hormuz.lost_production_mbd;
  assert.ok(Math.abs(measured - DEFAULT_RESPONSE) <= RESPONSE_RANGE.step);
});

test('the light field file matches the full one', () => {
  assert.equal(read('fields_lite').length, read('globe_fields').length);
});
