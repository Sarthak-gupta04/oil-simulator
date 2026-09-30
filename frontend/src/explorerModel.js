const KEY = 'oil-simulator-explorers-v2';
export const DEFAULT_EXPLORER = {
  mining: { permitted: false, projectOutput: 0, chemistry: 'nmc', extraEvDisplacement: 0 },
  demand: { road: -1.2, power: -0.2, aviation: 0.3, petrochemicals: 0.8, recycling: -0.2 },
  priceResponse: 5,
};

export function readExplorer() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    if (!saved || typeof saved !== 'object') return DEFAULT_EXPLORER;
    return {
      mining: { ...DEFAULT_EXPLORER.mining, ...saved.mining },
      demand: { ...DEFAULT_EXPLORER.demand, ...saved.demand },
      priceResponse: Number.isFinite(saved.priceResponse) ? saved.priceResponse : 5,
    };
  } catch {
    return DEFAULT_EXPLORER;
  }
}

export function writeExplorer(value) {
  try { window.localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* Storage is optional. */ }
}

export function netDemand(demand) {
  return Math.round(Object.values(demand).reduce((total, value) => total + Number(value), 0) * 10) / 10;
}

export function extraMiningDemand(mining) {
  return mining.permitted ? -Math.max(0, Number(mining.extraEvDisplacement) || 0) : 0;
}

export function explorerPrice(wti, demandChange, supplyChange, response) {
  return Math.max(0, wti + (demandChange - supplyChange) * response);
}

export function marketLink(demandChange, supplyChange, response) {
  const params = new URLSearchParams({
    v: '1', ad: '0', as: '0', al: '0',
    bd: String(Math.max(-7, Math.min(7, demandChange))),
    bs: String(Math.max(0, Math.min(2, supplyChange))),
    bl: '0', rate: String(response),
  });
  return `/?${params}`;
}
