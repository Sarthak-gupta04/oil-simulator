// Price change in dollars for each 1 million barrels a day of missing or extra
// oil. The default is rounded from the 2026 Hormuz closure (see SensitivityPanel):
// WTI rose about $36 while about 9.6 million barrels a day were missing.
export const DEFAULT_RESPONSE = 4;
export const RESPONSE_RANGE = { min: 1, max: 10, step: 0.5 };

export function scenarioPrice(observedWti, scenario, dollarsPerMbd = DEFAULT_RESPONSE) {
  return Math.max(0, observedWti + dollarsPerMbd * (scenario.demand + (scenario.shippingLoss || 0) - scenario.deepwater));
}

export function activeSupply(target, startYear, rampYears, viewYear) {
  return Math.round(target * Math.max(0, Math.min(1, (viewYear - startYear + 1) / rampYears)) * 10) / 10;
}
