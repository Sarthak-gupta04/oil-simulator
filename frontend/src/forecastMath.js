// Read probabilities and ranges from a forecast horizon, which stores matching
// arrays: `levels` (0.01 ... 0.99) and `prices` (the price at each level).

export function priceAt(horizon, level) {
  const { levels, prices } = horizon;
  if (level <= levels[0]) return prices[0];
  if (level >= levels.at(-1)) return prices.at(-1);
  const upper = levels.findIndex(item => item >= level);
  const share = (level - levels[upper - 1]) / (levels[upper] - levels[upper - 1]);
  return prices[upper - 1] + share * (prices[upper] - prices[upper - 1]);
}

// Chance that the price ends below `price`. Outside the 1%-99% range the model
// has too little evidence for an exact number, so the result is capped there.
export function chanceBelow(horizon, price) {
  const { levels, prices } = horizon;
  if (price <= prices[0]) return levels[0];
  if (price >= prices.at(-1)) return levels.at(-1);
  const upper = prices.findIndex(item => item >= price);
  const share = (price - prices[upper - 1]) / (prices[upper] - prices[upper - 1] || 1);
  return levels[upper - 1] + share * (levels[upper] - levels[upper - 1]);
}

// Share of the forecast that falls in each `size`-dollar step.
export function priceBuckets(horizon, low, high, size) {
  const buckets = [];
  for (let from = low; from < high; from += size) {
    const chance = chanceBelow(horizon, from + size) - chanceBelow(horizon, from);
    buckets.push({ from, to: from + size, chance: Math.max(0, chance) });
  }
  return buckets;
}

export function formatChance(chance) {
  if (chance <= 0.01) return 'under 1%';
  if (chance >= 0.99) return 'over 99%';
  return `${Math.round(chance * 100)}%`;
}

export function rangeFor(horizon, share = 0.8) {
  const tail = (1 - share) / 2;
  return { low: priceAt(horizon, tail), high: priceAt(horizon, 1 - tail) };
}

// Round axis limits outwards and return evenly spaced, readable ticks.
export function niceTicks(minimum, maximum, count = 5) {
  const rough = (maximum - minimum) / Math.max(1, count - 1) || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map(item => item * power).find(item => item >= rough);
  const start = Math.floor(minimum / step) * step;
  const ticks = [];
  for (let value = start; value < maximum + step; value += step) ticks.push(Number(value.toFixed(6)));
  return ticks;
}

export function averageBetween(history, from, to) {
  const values = history.filter(item => item.date >= from && item.date <= to).map(item => item.usd_per_barrel);
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}
