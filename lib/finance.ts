/** Pure investment maths. No I/O, no hidden defaults: every input is visible to the user. */
export type Inputs = {
  price: number; downPct: number; ratePct: number; years: number; buyCostPct: number;
  annualRent: number; occupancyPct: number; serviceCharge: number; maintenance: number;
  mgmtPct: number; insurance: number; otherCosts: number;
  appreciationPct: number; rentGrowthPct: number; costGrowthPct: number; holdYears: number; sellCostPct: number;
};
export const DEFAULTS: Inputs = {
  price: 1500000, downPct: 40, ratePct: 4.5, years: 25, buyCostPct: 6,
  annualRent: 95000, occupancyPct: 92, serviceCharge: 15000, maintenance: 5000, mgmtPct: 5, insurance: 1000, otherCosts: 0,
  appreciationPct: 2, rentGrowthPct: 2, costGrowthPct: 2, holdYears: 7, sellCostPct: 2,
};
/** Allowed ranges. Out-of-range or non-numeric input is clamped so results are always finite. */
export const LIMITS: Record<keyof Inputs, [number, number]> = {
  price: [1, 1e10], downPct: [0, 100], ratePct: [0, 30], years: [1, 25], buyCostPct: [0, 20],
  annualRent: [0, 1e9], occupancyPct: [0, 100], serviceCharge: [0, 1e8], maintenance: [0, 1e8], mgmtPct: [0, 50],
  insurance: [0, 1e8], otherCosts: [0, 1e8], appreciationPct: [-20, 20], rentGrowthPct: [-20, 20], costGrowthPct: [-20, 20],
  holdYears: [1, 30], sellCostPct: [0, 20],
};
export function clean(raw: Partial<Record<keyof Inputs, unknown>>): Inputs {
  const out = {} as Inputs;
  for (const k of Object.keys(DEFAULTS) as (keyof Inputs)[]) {
    const n = raw[k] === '' || raw[k] == null ? NaN : Number(raw[k]);
    const v = Number.isFinite(n) ? n : DEFAULTS[k];
    out[k] = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v));
  }
  out.years = Math.round(out.years); out.holdYears = Math.round(out.holdYears);
  return out;
}
export function monthlyPayment(loan: number, ratePct: number, years: number): number {
  const n = years * 12, r = ratePct / 1200;
  if (loan <= 0) return 0;
  return r === 0 ? loan / n : (loan * r) / (1 - (1 + r) ** -n);
}
export function balanceAfter(loan: number, ratePct: number, years: number, months: number): number {
  if (months >= years * 12) return 0;
  const r = ratePct / 1200, p = monthlyPayment(loan, ratePct, years);
  return r === 0 ? loan - p * months : loan * (1 + r) ** months - (p * ((1 + r) ** months - 1)) / r;
}
/** Bisection IRR. Returns null when the cash flows never change sign. */
export function irr(flows: number[]): number | null {
  const npv = (r: number) => flows.reduce((s, f, i) => s + f / (1 + r) ** i, 0);
  let lo = -0.99, hi = 10;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (npv(lo) * npv(m) <= 0) hi = m; else lo = m; }
  return (lo + hi) / 2;
}
export type Year = { year: number; rent: number; opex: number; noi: number; debt: number; cash: number; value: number; balance: number; netIfSold: number };
export type Result = {
  loan: number; downPayment: number; buyCosts: number; initial: number;
  effectiveRent: number; opex: number; noi: number; monthly: number; debtService: number; cashFlow: number;
  grossYield: number; netYield: number; cashOnCash: number; breakEvenOccupancy: number | null;
  paybackYears: number | null; breakEvenSaleYear: number | null; totalReturn: number; irr: number | null; schedule: Year[];
};
export function analyse(i: Inputs): Result {
  const downPayment = i.price * i.downPct / 100, loan = i.price - downPayment, buyCosts = i.price * i.buyCostPct / 100;
  const initial = downPayment + buyCosts, monthly = monthlyPayment(loan, i.ratePct, i.years);
  const fixed = i.serviceCharge + i.maintenance + i.insurance + i.otherCosts;
  const at = (y: number): Year => {
    const rent = i.annualRent * i.occupancyPct / 100 * (1 + i.rentGrowthPct / 100) ** (y - 1);
    const opex = fixed * (1 + i.costGrowthPct / 100) ** (y - 1) + rent * i.mgmtPct / 100;
    const debt = y <= i.years ? monthly * 12 : 0, value = i.price * (1 + i.appreciationPct / 100) ** y;
    const balance = balanceAfter(loan, i.ratePct, i.years, y * 12);
    return { year: y, rent, opex, noi: rent - opex, debt, cash: rent - opex - debt, value, balance, netIfSold: value * (1 - i.sellCostPct / 100) - balance };
  };
  const first = at(1), schedule = Array.from({ length: i.holdYears }, (_, k) => at(k + 1));
  // Payback from rent alone, ignoring any sale. Interpolated inside the year it happens.
  let paybackYears: number | null = null, cum = -initial;
  for (let y = 1; y <= 60 && paybackYears === null; y++) { const c = at(y).cash; if (cum + c >= 0) paybackYears = y - 1 + (c > 0 ? -cum / c : 0); cum += c; }
  // First year in which rent received plus a sale returns all the cash put in.
  let breakEvenSaleYear: number | null = null, got = 0;
  for (let y = 1; y <= 30 && breakEvenSaleYear === null; y++) { const r = at(y); got += r.cash; if (got + r.netIfSold >= initial) breakEvenSaleYear = y; }
  const last = schedule[schedule.length - 1], cashSum = schedule.reduce((s, r) => s + r.cash, 0);
  const flows = [-initial, ...schedule.map((r, k) => r.cash + (k === schedule.length - 1 ? r.netIfSold : 0))];
  const perUnit = i.annualRent * (1 - i.mgmtPct / 100);
  return {
    loan, downPayment, buyCosts, initial, effectiveRent: first.rent, opex: first.opex, noi: first.noi, monthly,
    debtService: monthly * 12, cashFlow: first.cash,
    grossYield: i.annualRent / i.price, netYield: first.noi / (i.price + buyCosts), cashOnCash: initial ? first.cash / initial : 0,
    breakEvenOccupancy: perUnit > 0 ? (fixed + monthly * 12) / perUnit : null,
    paybackYears, breakEvenSaleYear, totalReturn: initial ? (cashSum + last.netIfSold - initial) / initial : 0,
    irr: initial > 0 ? irr(flows) : null, schedule,
  };
}
/** Three cases with stated, symmetric shocks so nobody has to guess what "cautious" means. */
export const SHOCKS = { cautious: { rent: -10, occupancy: -8, appreciation: -3, rate: 1 }, base: { rent: 0, occupancy: 0, appreciation: 0, rate: 0 }, optimistic: { rent: 10, occupancy: 4, appreciation: 2, rate: -0.5 } } as const;
export function scenario(i: Inputs, k: keyof typeof SHOCKS): Result {
  const s = SHOCKS[k];
  return analyse(clean({ ...i, annualRent: i.annualRent * (1 + s.rent / 100), occupancyPct: i.occupancyPct + s.occupancy, appreciationPct: i.appreciationPct + s.appreciation, ratePct: i.ratePct + s.rate }));
}
/** CBUAE Circular 31/2013, Article 3 — https://rulebook.centralbank.ae/node/2856 */
export function maxLtv(p: { price: number; national: boolean; firstHome: boolean; offplan: boolean }): number {
  if (p.offplan) return 50;
  if (!p.firstHome) return p.national ? 65 : 60;
  // The rulebook says "less or equal" for nationals and "less than" for expatriates at AED 5m.
  return p.national ? (p.price <= 5e6 ? 85 : 75) : (p.price < 5e6 ? 80 : 70);
}
