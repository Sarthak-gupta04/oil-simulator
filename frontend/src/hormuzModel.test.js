import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildStory, ruleVersusMarket, storyArcs } from './hormuzModel.js';

const read = name => JSON.parse(readFileSync(new URL(`./data/${name}.json`, import.meta.url)));
const history = read('market_snapshot').wti_history;
const hormuz = {
  lost_production_mbd: 9.6,
  quarters: [['2025Q4', 21.6, 59.62], ['2026Q1', 15, 72.74], ['2026Q2', 5.1, 95.65], ['2026Q3', 9.1, 87.12]].map(([quarter, flow_mbd, wti]) => ({ quarter, flow_mbd, wti })),
};

test('the story finds the last calm price and the peak in the real data', () => {
  const story = buildStory(history, hormuz);
  assert.equal(story.lastCalm.date, '2026-02-27');
  assert.equal(story.peak.date, '2026-04-07');
  assert.equal(story.peak.usd_per_barrel, 114.58);
  assert.ok(story.rebound.date > '2026-09-30' && story.rebound.usd_per_barrel < story.peak.usd_per_barrel);
  assert.equal(story.scenes.length, 6);
});

test('the number of moving arrows follows the flow', () => {
  const moving = flow => storyArcs(flow).filter(item => item.time > 0).length;
  assert.equal(moving(21), 21);
  assert.equal(moving(5.1), 5);
});

test('lost production explains the price better than blocked flow', () => {
  const rule = ruleVersusMarket(hormuz);
  assert.ok(Math.abs(rule.flowLost - 16.5) < 1e-9);
  assert.ok(Math.abs(rule.fromOil - rule.actual) < Math.abs(rule.fromFlow - rule.actual));
  assert.ok(rule.perMillion > 3 && rule.perMillion < 5);
});
