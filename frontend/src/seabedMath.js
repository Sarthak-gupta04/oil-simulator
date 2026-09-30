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
