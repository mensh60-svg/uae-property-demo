import type { Metadata } from 'next';
import { SearchView, viewOf } from '@/components/SearchView';
import { StaticSearch } from '@/components/StaticPages';
import { communities, developers, emirates, search, type Params } from '@/lib/listings';
import { STATIC } from '@/lib/static';
import { tr, type Locale } from '@/lib/i18n';
type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: tr((await params).locale)('search') }; }
export default async function Search({ params, searchParams }: P) {
  const { locale: l } = await params, p: Params = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]).filter(([, v]) => v));
  const [res, em, com, dev] = await Promise.all([search(p, STATIC || viewOf(p) === 'map' ? 500 : 12), emirates(), communities(), developers()]);
  return STATIC ? <StaticSearch l={l} all={JSON.parse(JSON.stringify(res.rows))} em={JSON.parse(JSON.stringify(em))} com={com} dev={dev} /> : <SearchView {...{ l, p, res, em, com, dev }} />;
}
