import { CompareView } from '@/components/CompareView'; import { StaticCompare } from '@/components/StaticPages'; import { byIds, search } from '@/lib/listings'; import { STATIC } from '@/lib/static'; import type { Locale } from '@/lib/i18n';
export default async function Compare({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ids?: string }> }) {
  const { locale: l } = await params;
  if (STATIC) return <StaticCompare l={l} all={JSON.parse(JSON.stringify((await search({}, 500)).rows))} />;
  const ids = String((await searchParams).ids ?? '').split(',').map(Number).filter(n => Number.isInteger(n) && n > 0 && n < 2 ** 31).slice(0, 4);
  return <CompareView l={l} xs={ids.length ? await byIds(ids) : []} />;
}
