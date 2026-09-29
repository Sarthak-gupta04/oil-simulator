export function scenarioPrice(observedWti, scenario) {
  return Math.max(0, observedWti + 5 * (scenario.demand - scenario.deepwater));
}
