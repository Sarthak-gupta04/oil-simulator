export function scenarioPrice(observedWti, scenario, dollarsPerMbd = 5) {
  return Math.max(0, observedWti + dollarsPerMbd * (scenario.demand + (scenario.shippingLoss || 0) - scenario.deepwater));
}

export function activeSupply(target, startYear, rampYears, viewYear) {
  return Math.round(target * Math.max(0, Math.min(1, (viewYear - startYear + 1) / rampYears)) * 10) / 10;
}
