import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SHIPPING_CASE, normalizeShippingCase, REAL_2026_CASE, shippingOutcome, shippingSearch } from './shippingMath.js';
const run = values => shippingOutcome(20.9, { ...DEFAULT_SHIPPING_CASE, reroute: 0, lag: 0, stockBudget: 0, stockRate: 0, response: 5, closure: 50, days: 30, ...values }, 96.41);
test('zero interruption preserves the baseline without drawing stocks', () => {
  const result = run({ closure: 0, stockBudget: 100, stockRate: 5 });
  assert.equal(result.price, 96.41);
  assert.equal(result.cumulativeShortfall, 0);
  assert.equal(result.stocksUsed, 0);
});
test('100% closure exposes all transit; demand changes only by its own assumption', () => {
  const result = run({ closure: 100, days: 7 });
  assert.equal(result.interrupted, 20.9);
  assert.ok(Math.abs(result.cumulativeShortfall - 146.3) < 1e-9);
  assert.equal(result.last.demandReduction, 0);
});
test('complete rerouting with a two-day lag leaves exactly two days of shortfall', () => {
  const result = run({ closure: 50, reroute: 100, lag: 2, days: 7 });
  assert.equal(result.daily[1].rerouted, 0);
  assert.equal(result.daily[2].shortfall, 0);
  assert.equal(result.cumulativeShortfall, 20.9);
});
test('finite inventory exhausts, replacements conserve interrupted deliveries', () => {
  const result = run({ stockBudget: 3, stockRate: 2, days: 3, extraSupply: 5, reroute: 20, demandReduction: 1 });
  assert.equal(result.stocksUsed, 3);
  assert.equal(result.daily[2].stockDraw, 0);
  for (const row of result.daily) {
    assert.ok(Math.abs(row.rerouted + row.additionalSupply + row.stockDraw + row.shortfall - row.interrupted) < 1e-9);
    assert.ok(row.remainingStocks >= 0);
  }
});
test('excess replacement supply cannot create oil; demand relief can soften price independently', () => {
  const result = run({ closure: 10, extraSupply: 5, stockBudget: 100, stockRate: 5, demandReduction: 1 });
  assert.equal(result.last.additionalSupply, 2.09);
  assert.equal(result.stocksUsed, 0);
  assert.equal(result.price, 91.41);
  assert.ok(result.priceLow <= result.price && result.price <= result.priceHigh);
});
test('shared inputs round trip and invalid values are bounded', () => {
  const model = normalizeShippingCase({ route: 'malacca', closure: 100, days: 90, lag: 90 }, ['hormuz', 'malacca']);
  const decoded = Object.fromEntries(new URLSearchParams(shippingSearch(model)));
  assert.deepEqual(normalizeShippingCase(decoded, ['hormuz', 'malacca']), model);
  assert.equal(normalizeShippingCase({ days: Infinity, closure: -10 }).days, DEFAULT_SHIPPING_CASE.days);
  assert.equal(normalizeShippingCase({ route: 'unknown' }, ['malacca']).route, 'malacca');
});

test('the 2026 preset lands near the oil that really went missing', () => {
  const result = shippingOutcome(20.9, REAL_2026_CASE, 68.12);
  assert.ok(Math.abs(result.averageShortfall - 9.6) < 0.5);
});
