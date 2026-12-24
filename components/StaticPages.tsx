'use client';
import { useEffect, useState } from 'react';
import { SearchView, viewOf } from './SearchView'; import { CompareView } from './CompareView';
import type { Params } from '@/lib/constants'; import type { Row } from '@/lib/db'; import type { Locale } from '@/lib/i18n';
/** The address is read after mount, so the exported page and the first render always match. */
function useParams(): Params { const [p, set] = useState<Params>({}); useEffect(() => { set(Object.fromEntries([...new URLSearchParams(location.search)].filter(([, v]) => v))); }, []); return p; }
/** Browser copy of buildWhere() in lib/listings.ts; tests/static.py checks that both give the same counts. */
export function filter(all: Row[], p: Params): Row[] {
  const has = (k: string) => !!p[k] && Number.isFinite(Number(p[k])) && Number(p[k]) >= 0, n = (k: string) => Number(p[k]), q = p.q?.trim().toLowerCase();
  const min = (k: string, v: number | null) => !has(k) || (v !== null && v >= n(k)), max = (k: string, v: number | null) => !has(k) || (v !== null && v <= n(k));
  const eq = (k: string, v: unknown) => !p[k] || String(v) === p[k];
  const r = all.filter(x => (!q || ['title', 'community', 'emirate'].some(k => [x[`${k}_en`], x[`${k}_ar`]].some(v => v.toLowerCase().includes(q))))
    && eq('emirate', x.emirate) && eq('community', x.community_slug) && eq('type', x.type) && eq('purpose', x.purpose) && eq('completion', x.completion) && eq('tenure', x.tenure) && eq('developer', x.developer_id)
    && min('min', x.price_aed) && max('max', x.price_aed) && min('beds', x.bedrooms) && min('baths', x.bathrooms) && min('minSize', x.size_sqft) && max('maxSize', x.size_sqft)
    && (!has('minYield') || (x.gross_yield !== null && x.gross_yield * 100 >= n('minYield'))) && (!p.furnished || x.furnished === (p.furnished === '1')) && (p.plan !== '1' || !!x.payment_plan)
    && (!p.handover || (!!x.handover && x.handover <= `${p.handover}-12-31`)) && (p.verified !== '1' || ['documents_reviewed', 'official'].includes(x.trust)));
  const by: Record<string, (a: Row, b: Row) => number> = { price_asc: (a, b) => a.price_aed - b.price_aed, price_desc: (a, b) => b.price_aed - a.price_aed, yield: (a, b) => (b.gross_yield ?? -1) - (a.gross_yield ?? -1), ppsf: (a, b) => a.price_aed / a.size_sqft - b.price_aed / b.size_sqft };
  return by[p.sort ?? ''] ? [...r].sort(by[p.sort!]) : r;
}
export function StaticSearch({ l, all, em, com, dev }: { l: Locale; all: Row[]; em: Row[]; com: Row[]; dev: Row[] }) {
  const p = useParams(), r = filter(all, p), size = viewOf(p) === 'map' ? 500 : 12, page = Math.max(1, parseInt(p.page ?? '1') || 1);
  return <SearchView key={JSON.stringify(p)} l={l} p={p} em={em} com={com} dev={dev} res={{ rows: r.slice((page - 1) * size, page * size), total: r.length, page, pages: Math.max(1, Math.ceil(r.length / size)) }} />;
}
export function StaticCompare({ l, all }: { l: Locale; all: Row[] }) {
  const ids = (useParams().ids ?? '').split(',').map(Number).slice(0, 4);
  return <CompareView l={l} xs={ids.map(i => all.find(x => x.id === i)).filter((x): x is Row => !!x)} />;
}
