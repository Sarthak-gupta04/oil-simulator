import test from 'node:test';
import assert from 'node:assert/strict';
import { containedMetals, USGS_2025_MINE_PRODUCTION_KT } from './seabedMath.js';

test('wet nodule tonnes are dried before applying quoted dry grades', () => {
  const metals = containedMetals(3);
  assert.ok(Math.abs(metals.nickel - 30.24) < 0.001);
  assert.ok(Math.abs(metals.cobalt - 3.024) < 0.001);
  assert.ok(Math.abs(metals.copper - 24.624) < 0.001);
  assert.ok(Math.abs(metals.manganese - 672.84) < 0.001);
  assert.ok(Math.abs(metals.nickel / USGS_2025_MINE_PRODUCTION_KT.nickel * 100 - 0.77538) < 0.0001);
  assert.ok(Math.abs(metals.cobalt / USGS_2025_MINE_PRODUCTION_KT.cobalt * 100 - 0.97548) < 0.0001);
});

test('zero and invalid proposed output yield no contained metal', () => {
  assert.equal(containedMetals(0).nickel, 0);
  assert.equal(containedMetals(-2).cobalt, 0);
  assert.equal(containedMetals('invalid').manganese, 0);
});
