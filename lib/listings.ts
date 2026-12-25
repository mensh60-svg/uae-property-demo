import { q, one, type Row } from './db';
import { TENURES, TYPES, type Params } from './constants';
export { TENURES, TYPES, type Params };
export const PAGE = 12;
const FROM = `from listings l join communities c on c.id=l.community_id join emirates e on e.code=c.emirate join agencies a on a.id=l.agency_id
  left join developers d on d.id=l.developer_id left join listing_trust t on t.listing_id=l.id`;
const COLS = `l.*, c.name_en community_en, c.name_ar community_ar, c.slug community_slug, c.lat, c.lng, c.emirate, e.name_en emirate_en, e.name_ar emirate_ar,
  a.name_en agency_en, a.name_ar agency_ar, a.licence_no, d.name_en developer_en, d.name_ar developer_ar, coalesce(t.status,'pending') trust,
  (select f.id from files f where f.listing_id=l.id and f.kind='photo' order by f.sort, f.created_at, f.id limit 1) photo,
  case when l.purpose='sale' and l.est_annual_rent_aed is not null then l.est_annual_rent_aed/l.price_aed end gross_yield`;
export function buildWhere(p: Params): { sql: string; args: unknown[] } {
  const w = ["l.status='live'"], args: unknown[] = [];
  const add = (sql: string, v: unknown) => { args.push(v); w.push(sql.replaceAll('?', `$${args.length}`)); };
  const num = (k: string, sql: string) => { const n = Number(p[k]); if (p[k] && Number.isFinite(n) && n >= 0 && n < 1e12) add(sql, n); };
  if (p.q?.trim()) add(`(l.title_en ilike ? or l.title_ar ilike ? or c.name_en ilike ? or c.name_ar ilike ? or e.name_en ilike ? or e.name_ar ilike ?)`, `%${p.q.trim().slice(0, 80).replace(/[\\%_]/g, '\\$&')}%`);
  if (p.emirate) add('c.emirate=?', p.emirate);
  if (p.community) add('c.slug=?', p.community);
  if (p.type && (TYPES as readonly string[]).includes(p.type)) add('l.type=?', p.type);
  if (p.purpose === 'sale' || p.purpose === 'rent') add('l.purpose=?', p.purpose);
  if (p.completion === 'ready' || p.completion === 'offplan') add('l.completion=?', p.completion);
  if (p.tenure && (TENURES as readonly string[]).includes(p.tenure)) add('l.tenure=?', p.tenure);
  num('min', 'l.price_aed>=?'); num('max', 'l.price_aed<=?'); num('beds', 'l.bedrooms>=?'); num('baths', 'l.bathrooms>=?');
  num('minSize', 'l.size_sqft>=?'); num('maxSize', 'l.size_sqft<=?');
  if (/^\d{1,6}$/.test(p.developer ?? '')) add('l.developer_id=?', p.developer);
  num('minYield', "l.purpose='sale' and l.est_annual_rent_aed/l.price_aed*100>=?");
  if (p.furnished === '1') w.push('l.furnished'); if (p.furnished === '0') w.push('not l.furnished');
  if (p.plan === '1') w.push('l.payment_plan is not null');
  if (/^20\d\d$/.test(p.handover ?? '')) add('l.handover<=make_date(?::int,12,31)', p.handover);
  if (p.verified === '1') w.push("t.status in ('documents_reviewed','official')");
  return { sql: w.join(' and '), args };
}
const SORT: Record<string, string> = { new: 'l.published_at desc', price_asc: 'l.price_aed', price_desc: 'l.price_aed desc', yield: 'gross_yield desc nulls last', ppsf: 'l.price_aed/l.size_sqft' };
export async function search(p: Params, limit = PAGE) {
  const { sql, args } = buildWhere(p), page = Math.min(500, Math.max(1, parseInt(p.page ?? '1') || 1));
  const total = (await one(`select count(*)::int n ${FROM} where ${sql}`, args))!.n as number;
  // Paid placement never changes the order; it only adds a label.
  const rows = await q(`select ${COLS} ${FROM} where ${sql} order by ${SORT[p.sort ?? ''] ?? SORT.new}, l.id limit ${limit} offset ${(page - 1) * limit}`, args);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}
export const byIds = (ids: number[]) => q(`select ${COLS} ${FROM} where l.id = any($1) and l.status='live' order by array_position($1, l.id)`, [ids]);
export const getListing = (id: number): Promise<Row | undefined> => one(`select ${COLS}, e.authority_en, e.authority_ar, e.authority_url, e.permit_name, e.foreign_tenure_en, e.foreign_tenure_ar, a.whatsapp, a.is_demo agency_demo ${FROM} where l.id=$1`, [id]);
/** Everything an agency (or, with null, the administrator) can manage, whatever its status. */
export async function manageList(agency: number | null, tab: string, find: string) {
  const like = `%${find.trim().replace(/[\\%_]/g, '\\$&')}%`, w = "($1::int is null or l.agency_id=$1) and (l.title_en ilike $2 or l.title_ar ilike $2 or l.property_ref ilike $2 or c.name_en ilike $2 or c.name_ar ilike $2)";
  const [rows, n] = await Promise.all([q(`select ${COLS}, (select count(*)::int from leads x where x.listing_id=l.id) leads ${FROM} where ${w} and ($3='all' or l.status::text=$3) order by l.id desc limit 200`, [agency, like, tab]), q(`select l.status::text s, count(*)::int n ${FROM} where ${w} group by 1`, [agency, like])]);
  return { rows, counts: Object.fromEntries(n.map(x => [x.s, x.n])) as Record<string, number> };
}
export const getChecks = (id: number) => q("select v.*, case when expires_on < current_date then 'expired' else status::text end effective from verifications v where listing_id=$1 order by facet", [id]);
export const emirates = () => q("select e.*, (select count(*)::int from listings l join communities c on c.id=l.community_id where c.emirate=e.code and l.status='live') n from emirates e order by n desc, name_en");
export const communities = () => q('select id,slug,emirate,name_en,name_ar from communities order by name_en');
export const developers = () => q('select id,name_en,name_ar from developers order by name_en');
