import test from 'node:test';
import assert from 'node:assert/strict';
import { extraMiningDemand } from './explorerModel.js';

test('optional EV displacement remains independent of battery chemistry', () => {
  assert.equal(extraMiningDemand({ permitted: true, chemistry: 'nmc', extraEvDisplacement: 0.4 }), -0.4);
  assert.equal(extraMiningDemand({ permitted: true, chemistry: 'lfp', extraEvDisplacement: 0.4 }), -0.4);
  assert.equal(extraMiningDemand({ permitted: false, chemistry: 'nmc', extraEvDisplacement: 0.4 }), 0);
});
