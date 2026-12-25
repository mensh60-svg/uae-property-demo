import Link from 'next/link';
import { Card, Field, Select, Table, Badge, priceText } from './ui';
import { MapView, type Pin } from './client';
import { FilterBox } from './Gallery';
import { TENURES, TYPES, type Params } from '@/lib/constants';
import { BASE } from '@/lib/static';
import type { Row } from '@/lib/db';
import { L, num, pct, tr, type Locale } from '@/lib/i18n';
export type Results = { rows: Row[]; total: number; page: number; pages: number };
export const viewOf = (p: Params) => (['list', 'map'].includes(p.view ?? '') ? p.view! : 'grid');
export function SearchView({ l, p, res, em, com, dev }: { l: Locale; p: Params; res: Results; em: Row[]; com: Row[]; dev: Row[] }) {
  const t = tr(l), view = viewOf(p);
  const href = (o: Params) => `/${l}/search?${new URLSearchParams(Object.entries({ ...p, page: undefined, ...o }).filter(([, v]) => v) as unknown as [string, string][])}`;
  const any: [string, string] = ['', t('any')], opt = (a: readonly string[]) => [any, ...a.map(x => [x, t(x)] as [string, string])];
  const more = ['baths', 'minSize', 'maxSize', 'furnished', 'developer', 'handover', 'minYield', 'tenure', 'plan'].some(k => p[k]);
  const pins: Pin[] = view === 'map' ? Object.values(res.rows.reduce((m, x) => { (m[x.community_slug] ??= { lat: x.lat, lng: x.lng, n: 0, title: L(x, 'community', l), href: BASE + href({ view: 'grid', community: x.community_slug }) }).n++; return m; }, {} as Record<string, Pin>)) : [];
  return <div className="wrap page search">
    <FilterBox label={t('filters')}><form className="filters" action={`${BASE}/${l}/search`}>
      <input type="hidden" name="view" value={view} />
      <Field label={t('where')} name="q" defaultValue={p.q} />
      <Select label={t('purpose')} name="purpose" value={p.purpose} options={opt(['sale', 'rent'])} />
      <Select label={t('emirate')} name="emirate" value={p.emirate} options={[['', t('anyEmirate')], ...em.map(e => [e.code, L(e, 'name', l)] as [string, string])]} />
      <Select label={t('community')} name="community" value={p.community} options={[any, ...com.map(c => [c.slug, L(c, 'name', l)] as [string, string])]} />
      <Select label={t('type')} name="type" value={p.type} options={opt(TYPES)} />
      <Select label={t('status')} name="completion" value={p.completion} options={opt(['ready', 'offplan'])} />
      <div className="pair"><Field label={t('minPrice')} name="min" type="number" min={0} defaultValue={p.min} /><Field label={t('maxPrice')} name="max" type="number" min={0} defaultValue={p.max} /></div>
      <Select label={t('beds')} name="beds" value={p.beds} options={[any, ...[1, 2, 3, 4, 5].map(n => [String(n), `${num(n, l)}+`] as [string, string])]} />
      <label className="check"><input type="checkbox" name="verified" value="1" defaultChecked={p.verified === '1'} />{t('onlyChecked')}</label>
      <details open={more}><summary>{t('moreFilters')}</summary>
        <Select label={t('baths')} name="baths" value={p.baths} options={[any, ...[1, 2, 3, 4].map(n => [String(n), `${num(n, l)}+`] as [string, string])]} />
        <div className="pair"><Field label={t('minSize')} name="minSize" type="number" min={0} defaultValue={p.minSize} /><Field label={t('maxSize')} name="maxSize" type="number" min={0} defaultValue={p.maxSize} /></div>
        <Select label={t('furnishing')} name="furnished" value={p.furnished} options={[any, ['1', t('furnished')], ['0', t('unfurnished')]]} />
        <Select label={t('developer')} name="developer" value={p.developer} options={[any, ...dev.map(d => [String(d.id), L(d, 'name', l)] as [string, string])]} />
        <Select label={t('handoverBy')} name="handover" value={p.handover} options={[any, ...[2027, 2028, 2029, 2030].map(y => [String(y), String(y)] as [string, string])]} />
        <Field label={t('minYield')} name="minYield" type="number" min={0} step="0.1" defaultValue={p.minYield} />
        <Select label={t('tenure')} name="tenure" value={p.tenure} options={opt(TENURES)} />
        <label className="check"><input type="checkbox" name="plan" value="1" defaultChecked={p.plan === '1'} />{t('hasPlan')}</label></details>
      <Select label={t('sort')} name="sort" value={p.sort} options={['new', 'price_asc', 'price_desc', 'yield', 'ppsf'].map(s => [s, t(`s_${s}`)])} />
      <button className="btn">{t('apply')}</button><Link href={`/${l}/search`}>{t('clear')}</Link>
    </form></FilterBox>
    <section><div className="head"><h1>{num(res.total, l)} {t('results')}</h1><div className="tabs">{['grid', 'list', 'map'].map(v => <Link key={v} href={href({ view: v })} aria-current={v === view ? 'true' : undefined}>{t(v)}</Link>)}</div></div>
      {!res.total ? <p className="empty">{t('none')}</p>
        : view === 'map' ? <><MapView pins={pins} label={t('map')} /><p className="muted small">{t('mapNote')}</p></>
        : view === 'list' ? <Table head={[t('listingCol'), t('priceCol'), t('size'), t('grossYield'), t('checks')]} rows={res.rows.map(x => [<Link key="a" href={`/${l}/property/${x.id}`}>{L(x, 'title', l)}</Link>, priceText(x, l), `${num(x.size_sqft, l)} ${t('sqft')}`, x.gross_yield ? pct(x.gross_yield, l) : '', <Badge key="b" s={x.trust} l={l} />])} />
        : <div className="grid">{res.rows.map(x => <Card key={x.id} x={x} l={l} />)}</div>}
      {view !== 'map' && res.pages > 1 && <nav className="pager">{res.page > 1 && <Link href={href({ page: String(res.page - 1) })}>{t('prev')}</Link>}<span>{t('page')} {num(res.page, l)} / {num(res.pages, l)}</span>{res.page < res.pages && <Link href={href({ page: String(res.page + 1) })}>{t('next')}</Link>}</nav>}
    </section></div>;
}
