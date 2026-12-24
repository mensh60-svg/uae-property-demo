'use client';
import { useMemo, useState } from 'react';
import { analyse, clean, DEFAULTS, LIMITS, maxLtv, scenario, type Inputs } from '@/lib/finance';
import { aed, num, pct, type Locale } from '@/lib/i18n';
const GROUPS: [string, (keyof Inputs)[]][] = [
  ['purchase', ['price', 'downPct', 'ratePct', 'years', 'buyCostPct']],
  ['income', ['annualRent', 'occupancyPct', 'serviceCharge', 'maintenance', 'mgmtPct', 'insurance', 'otherCosts']],
  ['outlook', ['appreciationPct', 'rentGrowthPct', 'costGrowthPct', 'holdYears', 'sellCostPct']],
];
export function Calculator({ l, t, initial, fromListing = [], offplan = false, save }: { l: Locale; t: Record<string, string>; initial?: Partial<Inputs>; fromListing?: (keyof Inputs)[]; offplan?: boolean; save?: { action: (f: FormData) => Promise<void>; label: string; name: string } }) {
  const start = { ...DEFAULTS, ...initial };
  const [raw, setRaw] = useState<Record<keyof Inputs, string>>(() => Object.fromEntries(Object.entries(start).map(([k, v]) => [k, String(v)])) as any);
  const [national, setNational] = useState(false), [first, setFirst] = useState(false), [off, setOff] = useState(offplan);
  const i = useMemo(() => clean(raw), [raw]), r = useMemo(() => analyse(i), [i]);
  const cases = useMemo(() => (['cautious', 'base', 'optimistic'] as const).map(k => [k, scenario(i, k)] as const), [i]);
  const cap = maxLtv({ price: i.price, national, firstHome: first, offplan: off }), over = 100 - i.downPct > cap + 1e-9;
  const src = (k: keyof Inputs) => fromListing.includes(k) && Number(raw[k]) === start[k] ? 'listed' : 'assumed';
  const yrs = (n: number | null, none: string) => n === null ? none : `${num(n, l, 1)} ${t.yrs}`;
  const out: [string, string, boolean?][] = [
    ['o_initial', aed(r.initial, l)], ['o_monthly', aed(r.monthly, l)], ['o_effectiveRent', aed(r.effectiveRent, l)], ['o_opex', aed(r.opex, l)], ['o_noi', aed(r.noi, l)], ['o_debt', aed(r.debtService, l)],
    ['grossYield', pct(r.grossYield, l)], ['o_netYield', pct(r.netYield, l)], ['o_coc', pct(r.cashOnCash, l)], ['o_breakOcc', r.breakEvenOccupancy === null ? t.na : pct(r.breakEvenOccupancy, l)],
    ['o_payback', yrs(r.paybackYears, t.never)], ['o_breakSale', r.breakEvenSaleYear === null ? t.never30 : `${t.yearN} ${num(r.breakEvenSaleYear, l)}`], ['o_total', pct(r.totalReturn, l)], ['o_irr', r.irr === null ? t.na : pct(r.irr, l)],
  ];
  let cum = 0; const back = r.schedule.map(y => { cum += y.cash; return { y: y.year, v: cum + y.netIfSold }; });
  const hi = Math.max(r.initial, ...back.map(b => b.v), 1) * 1.08, lo = Math.min(0, ...back.map(b => b.v)), Y = (v: number) => 200 - ((v - lo) / (hi - lo)) * 180, bw = 560 / back.length;
  return <div className="calc">
    <div className="calc-in">
      {GROUPS.map(([g, keys]) => <fieldset key={g}><legend>{t[g]}</legend>{keys.map(k => <label key={k} className="field">
        <span>{t[`f_${k}`]}</span><input inputMode="decimal" dir="ltr" value={raw[k]} aria-describedby={`src-${k}`} onChange={e => setRaw({ ...raw, [k]: e.target.value.replace(/[^\d.\-]/g, '') })} onBlur={() => setRaw({ ...raw, [k]: String(i[k]) })} />
        <small id={`src-${k}`} className={src(k) === 'listed' ? 'p-rec' : 'p-asm'}>{t[src(k)]}{Number(raw[k]) !== i[k] && ` (${LIMITS[k].map(n => num(n, l)).join('–')})`}</small></label>)}
        {g === 'purchase' && <div className="lend">
          <label className="field"><span>{t.buyer}</span><select value={national ? 'n' : 'e'} onChange={e => setNational(e.target.value === 'n')}><option value="e">{t.expat}</option><option value="n">{t.national}</option></select></label>
          <label className="field"><span>{t.useCol}</span><select value={first ? '1' : '2'} onChange={e => setFirst(e.target.value === '1')}><option value="2">{t.secondHome}</option><option value="1">{t.firstHome}</option></select></label>
          <label className="field"><span>{t.status}</span><select value={off ? 'o' : 'r'} onChange={e => setOff(e.target.value === 'o')}><option value="r">{t.ready}</option><option value="o">{t.offplan}</option></select></label>
          <p className={over ? 'alert' : 'ok'} role="status">{over ? t.ltvOver : t.ltvOk} {num(cap, l)}%. {t.ltvNote}</p></div>}
      </fieldset>)}
    </div>
    <div className="calc-out">
      <div className={`headline ${r.cashFlow < 0 ? 'neg' : ''}`} aria-live="polite"><span>{t.o_cashFlow}</span><strong>{aed(r.cashFlow, l)}</strong></div>
      <p className="p-est small">{t.estimated}</p>
      <dl className="figures">{out.map(([k, v]) => <div key={k}><dt>{t[k]}</dt><dd>{v}</dd></div>)}</dl>
      <h3>{t.scenarios}</h3>
      <div className="scroll" tabIndex={0}><table><thead><tr><th scope="col" /><th scope="col">{t.cautious}</th><th scope="col">{t.base}</th><th scope="col">{t.optimistic}</th></tr></thead><tbody>
        {([['o_cashFlow', (x: any) => aed(x.cashFlow, l)], ['o_netYield', (x: any) => pct(x.netYield, l)], ['o_total', (x: any) => pct(x.totalReturn, l)], ['o_irr', (x: any) => x.irr === null ? t.na : pct(x.irr, l)]] as const).map(([k, f]) => <tr key={k}><th scope="row">{t[k]}</th>{cases.map(([c, x]) => <td key={c}>{f(x)}</td>)}</tr>)}
      </tbody></table></div><p className="muted small">{t.scenNote}</p>
      <h3>{t.equityChart}</h3>
      <svg viewBox="0 0 640 230" className="chart" role="img" aria-label={`${t.equityChart}. ${back.map(b => `${t.yearN} ${b.y}: ${aed(b.v, l)}`).join('; ')}`} direction="ltr">
        {back.map((b, k) => <g key={b.y}><rect x={70 + k * bw + bw * .15} y={Math.min(Y(b.v), Y(0))} width={bw * .7} height={Math.max(1, Math.abs(Y(b.v) - Y(0)))} fill="#2b4a68"><title>{`${b.y}: ${aed(b.v, l)}`}</title></rect>{(back.length <= 12 || k % 5 === 4) && <text x={70 + k * bw + bw / 2} y="220" textAnchor="middle">{num(b.y, l)}</text>}</g>)}
        <line x1="70" x2="632" y1={Y(r.initial)} y2={Y(r.initial)} stroke="#a8833f" strokeWidth="2.5" /><text x="64" y={Y(r.initial) + 4} textAnchor="end">{num(r.initial / 1000, l)}k</text><line x1="70" x2="632" y1={Y(0)} y2={Y(0)} stroke="#8a97a3" /><text x="64" y={Y(0) + 4} textAnchor="end">0</text>
      </svg><p className="muted small">{t.equityNote}</p>
      <p className="notice">{t.notAdvice}</p>
      <div className="row noprint"><button type="button" className="btn ghost" onClick={() => print()}>{t.print}</button></div>
      {save && <form action={save.action} className="row noprint"><input type="hidden" name="locale" value={l} /><input type="hidden" name="inputs" value={JSON.stringify(i)} /><label className="field"><span>{save.name}</span><input name="name" required maxLength={80} /></label><button className="btn">{save.label}</button></form>}
    </div>
  </div>;
}
