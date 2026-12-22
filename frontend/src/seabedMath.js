// NORI-D 2025 pre-feasibility mineral-resource averages, quoted as dry grades.
// These describe contained metals in nodules, not recovered production.
export const NORI_D_RESOURCE = {
  moistureFraction: 0.28,
  dryGrades: { nickel: 0.014, cobalt: 0.0014, copper: 0.0114, manganese: 0.3115 },
  source: 'https://metals.co/wp-content/uploads/2025/08/0225054-TRS-PFS-for-NORI-Area-D_31-July-2025_FOR-FILING.pdf',
  effectiveDate: '2025-06-30',
};

export const USGS_2025_MINE_PRODUCTION_KT = {
  nickel: 3900,
  cobalt: 310,
  nickelSource: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-nickel.pdf',
  cobaltSource: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-cobalt.pdf',
};

export function containedMetals(wetMillionTonnes) {
  const wet = Math.max(0, Number(wetMillionTonnes) || 0);
  const dryThousandTonnes = wet * 1000 * (1 - NORI_D_RESOURCE.moistureFraction);
  return Object.fromEntries(Object.entries(NORI_D_RESOURCE.dryGrades).map(([metal, grade]) => [metal, dryThousandTonnes * grade]));
}

export const DEEPEST = 6000;

const DEPTH_FACTS = [
  { from: 0, title: 'Sunlit water', text: 'Oil platforms and mining ships float side by side up here. What they reach for is very different.', source: 'https://oceanservice.noaa.gov/facts/light_travel.html' },
  { from: 200, title: 'The light fades', text: 'Below 200 metres there is too little light for plants to grow.', source: 'https://oceanservice.noaa.gov/facts/light_travel.html' },
  { from: 1000, title: 'Total darkness', text: 'No sunlight gets past 1,000 metres. Oil companies still work far below this.', source: 'https://oceanservice.noaa.gov/facts/light_travel.html' },
  { from: 2400, title: 'Perdido oil platform', text: 'It floats over 2,450 metres of water. Its wells then drill on, deep into the rock where the oil is trapped.', source: 'https://www.shell.com/energy-and-innovation/deep-water.html' },
  { from: 2850, title: 'Stones, the deepest oil project', text: 'This field in the Gulf lies under 2,900 metres of water. Oil production has not gone deeper than this.', source: 'https://www.offshore-mag.com/subsea/article/16754767/shell-takes-ultra-deepwater-to-record-depths-with-stones' },
  { from: 3000, title: 'Below the last oil project', text: 'Oil forms where thick mud full of dead plankton is buried and heated, mostly near continents. The open ocean floor has too little of it.' },
  { from: 4000, title: 'Seabed mining begins', text: 'Potato-sized nodules rich in nickel, cobalt, copper and manganese lie loose on the mud. In 2022 a test lifted them 4.3 kilometres to a ship.', source: 'https://allseas.com/news/first-nodules-surface-after-4-kilometre-journey' },
  { from: 4500, title: 'The nodule plains', text: 'Nodule fields stretch across flat plains 4,000 to 6,000 metres down. Collectors take only the top layer and never drill.', source: 'https://isa.org.jm/exploration-contracts/polymetallic-nodules' },
];

export function factAt(depth) {
  const index = DEPTH_FACTS.findLastIndex(item => item.from <= depth);
  const next = DEPTH_FACTS[index + 1]?.from ?? null;
  const show = value => value.toLocaleString('en-US');
  return { ...DEPTH_FACTS[index], next, range: `${show(DEPTH_FACTS[index].from)} to ${show(next ?? DEEPEST)} m` };
}
