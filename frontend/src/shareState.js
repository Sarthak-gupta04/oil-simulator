const limit = (value, minimum, maximum, fallback) => {
  const number = Number(value);
  return value !== null && Number.isFinite(number) ? Math.max(minimum, Math.min(maximum, number)) : fallback;
};

export const DEFAULT_TIMELINE = { target: 0.6, startYear: 2030, rampYears: 4, viewYear: 2032 };
export const DEFAULT_SHIPPING = { delayedPercent: 10, unavailable: 0 };

export function readSharedState() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('v') !== '1') return null;
  return {
    scenarios: {
      A: { demand: limit(params.get('ad'), -7, 7, 1), deepwater: limit(params.get('as'), 0, 2, 0), shippingLoss: limit(params.get('al'), 0, 2, 0) },
      B: { demand: limit(params.get('bd'), -7, 7, 0), deepwater: limit(params.get('bs'), 0, 2, 1), shippingLoss: limit(params.get('bl'), 0, 2, 0) }
    },
    dollarsPerMbd: limit(params.get('rate'), 2, 10, 5),
    fieldId: params.get('field'), routeId: params.get('route'), stormId: params.get('storm'),
    mapLayer: params.get('layer') === 'wells' ? 'wells' : 'fields',
    stormStep: Math.floor(limit(params.get('step'), 0, 999, 0)),
    timeline: { target: limit(params.get('target'), 0, 2, DEFAULT_TIMELINE.target), startYear: limit(params.get('start'), 2026, 2042, DEFAULT_TIMELINE.startYear), rampYears: limit(params.get('ramp'), 1, 8, DEFAULT_TIMELINE.rampYears), viewYear: limit(params.get('view'), 2026, 2045, DEFAULT_TIMELINE.viewYear) },
    shipping: { delayedPercent: limit(params.get('delay'), 0, 25, DEFAULT_SHIPPING.delayedPercent), unavailable: limit(params.get('unavailable'), 0, 2, 0) },
    replayDate: /^\d{4}-\d{2}-\d{2}$/.test(params.get('replay') || '') ? params.get('replay') : null,
    replayScenarioId: params.get('replayScenario') === 'B' ? 'B' : 'A'
  };
}
