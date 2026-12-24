import test from 'node:test'; import assert from 'node:assert/strict';
import { analyse, balanceAfter, clean, DEFAULTS, irr, maxLtv, monthlyPayment, scenario } from '../lib/finance.ts';
import { publicationBlockers } from '../lib/rules.ts';
const near = (a: number, b: number, e = 0.01) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);
test('mortgage payment matches the standard annuity formula', () => { near(monthlyPayment(1_000_000, 4.5, 25), 5558.32); near(monthlyPayment(120000, 0, 10), 1000); assert.equal(monthlyPayment(0, 5, 25), 0); });
test('loan balance falls to zero and matches month-by-month amortisation', () => {
  let b = 900000; const p = monthlyPayment(b, 4.5, 25); for (let m = 0; m < 84; m++) b = b * (1 + .045 / 12) - p;
  near(balanceAfter(900000, 4.5, 25, 84), b); assert.equal(balanceAfter(900000, 4.5, 25, 300), 0); });
test('hand-worked cash purchase', () => {
  const r = analyse({ ...DEFAULTS, price: 1e6, downPct: 100, buyCostPct: 5, annualRent: 80000, occupancyPct: 100, serviceCharge: 10000, maintenance: 0, insurance: 0, otherCosts: 0, mgmtPct: 5 });
  near(r.initial, 1050000); near(r.noi, 66000); near(r.cashFlow, 66000); near(r.grossYield, .08, 1e-9); near(r.netYield, 66000 / 1050000, 1e-9); near(r.breakEvenOccupancy!, 10000 / 76000, 1e-9); });
test('irr of a known series, and null when cash never turns', () => { near(irr([-1000, 0, 1210])!, .1, 1e-6); assert.equal(irr([-1, -1]), null); });
test('payback is null when rent never repays the cash', () => assert.equal(analyse({ ...DEFAULTS, annualRent: 0 }).paybackYears, null));
test('flat payback', () => near(analyse({ ...DEFAULTS, price: 1e6, downPct: 100, buyCostPct: 0, annualRent: 100000, occupancyPct: 100, serviceCharge: 0, maintenance: 0, insurance: 0, mgmtPct: 0, rentGrowthPct: 0, costGrowthPct: 0 }).paybackYears!, 10));
test('scenarios are ordered', () => { const [a, b, c] = (['cautious', 'base', 'optimistic'] as const).map(k => scenario(DEFAULTS, k).irr!); assert.ok(a < b && b < c); });
test('hostile input never yields NaN', () => { for (const v of ['abc', '', null, -5, 1e99, Infinity]) { const r = analyse(clean({ price: v, years: v, occupancyPct: v, holdYears: v } as any)); assert.ok(Number.isFinite(r.initial) && Number.isFinite(r.totalReturn)); } });
test('central bank LTV caps', () => {
  const f = (price: number, national: boolean, firstHome: boolean, offplan = false) => maxLtv({ price, national, firstHome, offplan });
  assert.deepEqual([f(4e6, true, true), f(6e6, true, true), f(4e6, false, true), f(6e6, false, true), f(4e6, true, false), f(4e6, false, false), f(4e6, true, true, true)], [85, 75, 80, 70, 65, 60, 50]);
  assert.deepEqual([f(5e6, true, true), f(5e6, false, true)], [85, 70]); });
test('publication rules differ by emirate', () => {
  const dubai = { code: 'dubai', permit_name: 'Trakheesi', permit_required: true, escrow_required_offplan: true, max_brokers_per_property: null };
  const ad = { ...dubai, code: 'abu-dhabi', max_brokers_per_property: 3 }, shj = { code: 'sharjah', permit_name: null, permit_required: false, escrow_required_offplan: false, max_brokers_per_property: null };
  const c = { permit_no: 'x', permit_expires_on: '2027-06-01', escrow_ref: null, completion: 'ready', otherAgenciesOnProperty: 3, duplicateInAgency: false }, t = '2026-12-24';
  assert.deepEqual(publicationBlockers(dubai, c, t), []); assert.deepEqual(publicationBlockers(ad, c, t), ['broker_cap']);
  assert.deepEqual(publicationBlockers(dubai, { ...c, completion: 'offplan' }, t), ['escrow_missing']);
  assert.deepEqual(publicationBlockers(dubai, { ...c, permit_no: null }, t), ['permit_missing']); assert.deepEqual(publicationBlockers(dubai, { ...c, permit_expires_on: '2026-12-01' }, t), ['permit_expired']);
  assert.deepEqual(publicationBlockers(shj, { ...c, permit_no: null, permit_expires_on: null }, t), []); });
import { canCollect, grade, phone } from '../lib/leads.ts';
test('phone numbers', () => { const c: [string, string | null][] = [['01012345678', '+201012345678'], ['٠١٠١٢٣٤٥٦٧٨', '+201012345678'], ['+20 101 234 5678', '+201012345678'], ['00971501234567', '+971501234567'], ['0501234567', '+971501234567'], ['201012345678', '+201012345678'], ['12345', null], ['', null], ['0123', null]]; for (const [a, b] of c) assert.equal(phone(a), b, a); });
test('grades', () => { assert.equal(grade({ budget_band: 'over_3m', timeline: 'now', funding: 'cash' }), 'A'); assert.equal(grade({ budget_band: '750k_1500k', timeline: '6_months', funding: 'unsure' }), 'B'); assert.equal(grade({ budget_band: 'under_750k', timeline: 'exploring', funding: 'cash' }), 'C'); });
test('no form without a licence and a current permit', () => { const a = { licence_no: '1', campaign_permit_no: '2', campaign_permit_expires_on: '2026-12-24' }; assert.ok(canCollect(a, '2026-12-24')); assert.ok(!canCollect(a, '2026-12-25')); assert.ok(!canCollect({ ...a, licence_no: null }, '2026-12-24')); assert.ok(!canCollect({ ...a, campaign_permit_no: null }, '2026-12-24')); assert.ok(!canCollect(undefined)); });
