import { DEFAULT_RESPONSE, RESPONSE_RANGE } from './scenarioMath.js';

export const DEFAULT_SHIPPING_CASE = { route: 'hormuz', closure: 50, days: 60, reroute: 20, lag: 10, extraSupply: 0, stockBudget: 100, stockRate: 2, demandReduction: 0, response: DEFAULT_RESPONSE };

// April to June 2026: about 75% of the normal flow stopped and roughly 40% of
// the blocked oil still reached the market another way.
export const REAL_2026_CASE = { route: 'hormuz', closure: 75, days: 90, reroute: 40, lag: 0, extraSupply: 0, stockBudget: 0, stockRate: 0, demandReduction: 0, response: DEFAULT_RESPONSE };

// Low and high reactions used for the price range.
export const PRICE_SPAN = [2, 6];
const limits = { closure: [0, 100, 5], days: [1, 90, 1], reroute: [0, 100, 5], lag: [0, 90, 1], extraSupply: [0, 5, 0.1], stockBudget: [0, 200, 1], stockRate: [0, 5, 0.1], demandReduction: [0, 5, 0.1], response: [RESPONSE_RANGE.min, RESPONSE_RANGE.max, RESPONSE_RANGE.step] };

export function normalizeShippingCase(input = {}, routeIds = ['hormuz']) {
  const value = { ...DEFAULT_SHIPPING_CASE, route: routeIds.includes(input.route) ? input.route : routeIds.includes('hormuz') ? 'hormuz' : routeIds[0] };
  for (const [key, [min, max, step]] of Object.entries(limits)) {
    const raw = input[key];
    const number = raw !== null && raw !== undefined && raw !== '' ? Number(raw) : NaN;
    value[key] = Number.isFinite(number) ? Number((Math.round(Math.max(min, Math.min(max, number)) / step) * step).toFixed(2)) : DEFAULT_SHIPPING_CASE[key];
  }
  return value;
}

// One independent route. Quantities are petroleum liquids, not crude production.
// Alternative deliveries begin after lag complete days. Stocks cover only a
// positive gap after the independent demand reduction, and cannot exceed budget.
export function shippingOutcome(flow, input, wti) {
  const model = normalizeShippingCase(input, [input?.route || 'hormuz']);
  const safeFlow = Number.isFinite(flow) ? Math.max(0, flow) : 0;
  const baseline = Number.isFinite(wti) ? Math.max(0, wti) : 0;
  const interrupted = safeFlow * model.closure / 100;
  let remainingStocks = model.stockBudget;
  const daily = Array.from({ length: model.days }, (_, index) => {
    const day = index + 1;
    const rerouted = day > model.lag ? interrupted * model.reroute / 100 : 0;
    const additionalSupply = Math.min(model.extraSupply, Math.max(0, interrupted - rerouted));
    const beforeStocks = interrupted - rerouted - additionalSupply;
    const stockDraw = Math.min(model.stockRate, remainingStocks, Math.max(0, beforeStocks - model.demandReduction));
    remainingStocks = Math.max(0, remainingStocks - stockDraw);
    const shortfall = Math.max(0, beforeStocks - stockDraw);
    const netGap = shortfall - model.demandReduction;
    const endpoints = PRICE_SPAN.map(rate => Math.max(0, baseline + netGap * rate));
    return { day, interrupted, rerouted, additionalSupply, stockDraw, shortfall, demandReduction: model.demandReduction, netGap, remainingStocks, price: Math.max(0, baseline + netGap * model.response), priceLow: Math.min(...endpoints), priceHigh: Math.max(...endpoints) };
  });
  const total = key => daily.reduce((sum, row) => sum + row[key], 0);
  const mean = key => total(key) / model.days;
  const meanGap = mean('netGap');
  const endpoints = PRICE_SPAN.map(rate => Math.max(0, baseline + meanGap * rate));
  return { model, daily, interrupted, last: daily.at(-1), averageShortfall: mean('shortfall'), averageGap: meanGap, cumulativeShortfall: total('shortfall'), cumulativeUnmet: daily.reduce((sum, row) => sum + Math.max(0, row.netGap), 0), stocksUsed: total('stockDraw'), averageRerouted: mean('rerouted'), averageExtraSupply: mean('additionalSupply'), averageStockDraw: mean('stockDraw'), price: Math.max(0, baseline + meanGap * model.response), priceLow: Math.min(...endpoints), priceHigh: Math.max(...endpoints) };
}

export function shippingSearch(model) {
  return `?${new URLSearchParams({ sc: '1', ...model })}`;
}

export function shippingCsv(route, period, source, wti, model, result) {
  const quote = value => `"${String(value).replace(/"/g, '""')}"`;
  const rows = [['Shipping disruption scenario'], ['Route', route.name], ['Transit baseline period', period], ['Transit baseline mb/d', route.flow_mbd], ['Transit source', source], ['WTI baseline date', wti.date], ['WTI baseline USD/barrel', wti.usd_per_barrel], ['Model scope', 'One route; user-set replacement deliveries and demand reduction; baseline is the first half of 2025 for both flow and price'], ...Object.entries(model).map(([key, value]) => [`Assumption: ${key}`, value]), ['day', 'interrupted_mbd', 'rerouted_mbd', 'additional_supply_mbd', 'stock_draw_mbd', 'delivery_shortfall_mbd', 'demand_reduction_mbd', 'net_gap_mbd', 'remaining_stocks_million_bbl', 'price_usd', 'price_low_usd', 'price_high_usd'], ...result.daily.map(row => [row.day, row.interrupted, row.rerouted, row.additionalSupply, row.stockDraw, row.shortfall, row.demandReduction, row.netGap, row.remainingStocks, row.price, row.priceLow, row.priceHigh].map(value => Number(value.toFixed(6))))];
  return rows.map(row => row.map(quote).join(',')).join('\r\n');
}
