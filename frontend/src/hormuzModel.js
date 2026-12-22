// Data and geometry behind the Hormuz story. Kept free of React so it can be tested.

export const CLOSURE_DATE = '2026-02-28';

export const PLACES = {
  hormuz: { name: 'Strait of Hormuz', lat: 26.6, lng: 56.3 },
  yanbu: { name: 'Yanbu', lat: 24.1, lng: 38.0 },
  bab: { name: 'Bab el-Mandeb', lat: 12.6, lng: 43.4 },
};

export const STORY_VIEWS = [
  { lat: 18, lng: 52, altitude: 1.9 },
  { lat: 20, lng: 78, altitude: 1.7 },
  { lat: 25, lng: 58, altitude: 0.95 },
  { lat: 24, lng: 60, altitude: 1.3 },
  { lat: 17, lng: 56, altitude: 1.35 },
  { lat: 18, lng: 62, altitude: 2.0 },
];

// One arrow is roughly one million barrels a day. EIA reports that most oil
// leaving Hormuz goes to Asia, led by China, India, Japan and South Korea; the
// exact split between arrows is illustrative.
const DESTINATIONS = [
  [30, 122], [22.5, 69.7], [35, 139.5], [35, 129], [1.3, 103.8],
  [22, 114], [38, 121], [19, 72.8], [34, 135], [36, 126.5],
  [25, 121], [31, 123], [29, 121.5], [17, 82], [33, 131],
  [34.5, 127], [13, 101], [39, 118], [51.9, 4.1], [43.4, 5], [29.3, -94.8],
];

const GULF = { lat: 27.2, lng: 51.5 };

function arc(start, [endLat, endLng], index, style) {
  return {
    startLat: start.lat + (index % 5) * 0.35 - 0.7, startLng: start.lng + (index % 3) * 0.4,
    endLat, endLng, offset: (index * 0.37) % 1.4, ...style,
  };
}

const FLOWING = { color: ['rgba(251,191,36,0.95)', 'rgba(253,230,138,0.75)'], stroke: 0.42, gap: 0.55, time: 2600 };
const STOPPED = { color: ['rgba(251,113,133,0.5)', 'rgba(251,113,133,0.05)'], stroke: 0.18, gap: 0, time: 0 };
const DETOUR = { color: ['rgba(52,211,153,0.95)', 'rgba(110,231,183,0.8)'], stroke: 0.5, gap: 0.5, time: 2400 };

export function storyArcs(flow) {
  const moving = Math.round(flow);
  return DESTINATIONS.map((end, index) => arc(GULF, end, index, index < moving ? FLOWING : STOPPED));
}

// Bab el-Mandeb carried about 4 million barrels a day more than before the war.
export const BYPASS_ARCS = [[13, 101], [22, 114], [19, 72.8], [35, 129]].map((end, index) => arc(PLACES.yanbu, end, index, DETOUR));

export function buildStory(history, hormuz) {
  const flows = Object.fromEntries(hormuz.quarters.map(item => [item.quarter, item.flow_mbd]));
  const prices = history.filter(item => item.date >= '2026-01-01' && item.date <= '2026-12-31');
  const highest = (from, to) => prices.filter(item => item.date >= from && item.date <= to)
    .reduce((best, item) => item.usd_per_barrel > best.usd_per_barrel ? item : best);
  const lastCalm = prices.findLast(item => item.date < CLOSURE_DATE);
  const peak = highest(CLOSURE_DATE, '2026-06-30');
  const rebound = highest('2026-07-01', '2026-12-31');
  const latest = prices.at(-1);
  const normal = flows['2025Q4'];
  const closed = flows['2026Q2'];
  const recent = flows['2026Q3'] ?? closed;
  return {
    prices, lastCalm, peak, rebound, latest, normal, closed,
    scenes: [
      { flow: normal, until: lastCalm.date, flowLabel: '' },
      { flow: normal, until: lastCalm.date, flowLabel: 'Average, October to December 2025' },
      { flow: closed, until: lastCalm.date, closed: true, flowLabel: 'Average, April to June 2026' },
      { flow: closed, until: peak.date, closed: true, flowLabel: 'Average, April to June 2026' },
      { flow: closed, until: '2026-06-30', closed: true, bypass: true, flowLabel: 'Average, April to June 2026' },
      { flow: recent, until: latest.date, bypass: true, flowLabel: 'Average, July to September 2026' },
    ],
  };
}

// A closed route is not the same as lost oil: some of it takes another way out.
// This compares a $5 rule on both counts with the change in quarterly WTI.
export function ruleVersusMarket(hormuz, dollarsPerMbd = 5) {
  const before = hormuz.quarters.find(item => item.quarter === '2025Q4');
  const during = hormuz.quarters.find(item => item.quarter === '2026Q2');
  const flowLost = before.flow_mbd - during.flow_mbd;
  const oilLost = hormuz.lost_production_mbd;
  const actual = during.wti - before.wti;
  return { flowLost, oilLost, fromFlow: flowLost * dollarsPerMbd, fromOil: oilLost * dollarsPerMbd, actual, perMillion: actual / oilLost };
}
