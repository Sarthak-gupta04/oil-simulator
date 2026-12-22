import test from 'node:test';
import assert from 'node:assert/strict';
import { readSharedState } from './shareState.js';
import { marketLink } from './explorerModel.js';
import { DEFAULT_RESPONSE, scenarioPrice } from './scenarioMath.js';

const open = search => { globalThis.window = { location: { search } }; return readSharedState(); };

test('a link from another page loads the same scenario', () => {
  const link = marketLink(-1.5, 0.4, 3, 0.2);
  const shared = open(link.slice(1, link.indexOf('#')));
  assert.deepEqual(shared.scenarios.B, { demand: -1.5, deepwater: 0.4, shippingLoss: 0.2 });
  assert.equal(shared.dollarsPerMbd, 3);
});

test('links shared before this version still open', () => {
  const shared = open('?v=1&ad=2&as=1&al=0&bd=0&bs=0&bl=1.5&rate=5&field=abc&storm=ida&step=4&replay=2024-01-05&replayScenario=B');
  assert.equal(shared.scenarios.A.demand, 2);
  assert.equal(shared.dollarsPerMbd, 5);
  assert.equal(shared.stormStep, 4);
});

test('values outside the allowed range are pulled back', () => {
  const shared = open('?v=1&ad=99&bs=-4&rate=400');
  assert.equal(shared.scenarios.A.demand, 7);
  assert.equal(shared.scenarios.B.deepwater, 0);
  assert.equal(shared.dollarsPerMbd, 10);
  assert.equal(open('?x=1'), null);
});

test('missing oil raises the price and extra supply lowers it', () => {
  assert.equal(scenarioPrice(80, { demand: 0, deepwater: 0, shippingLoss: 1 }), 80 + DEFAULT_RESPONSE);
  assert.equal(scenarioPrice(80, { demand: 0, deepwater: 1 }), 80 - DEFAULT_RESPONSE);
  assert.equal(scenarioPrice(5, { demand: -7, deepwater: 2 }, 10), 0);
});
