import type { Metadata } from 'next';
import Link from 'next/link'; import { notFound } from 'next/navigation';
import { Card } from '@/components/ui'; import { emirates, search } from '@/lib/listings'; import { L, num, tr, type Locale } from '@/lib/i18n';
type P = { params: Promise<{ locale: Locale; emirate: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { locale: l, emirate } = await params, e = (await emirates()).find(x => x.code === emirate); return e ? { title: L(e, 'name', l), alternates: { canonical: `/${l}/area/${emirate}`, languages: { en: `/en/area/${emirate}`, ar: `/ar/area/${emirate}` } } } : {}; }
export default async function Area({ params }: P) {
  const { locale: l, emirate } = await params, t = tr(l), e = (await emirates()).find(x => x.code === emirate); if (!e) notFound();
  const r = await search({ emirate }, 9);
  return <div className="wrap page"><h1>{L(e, 'name', l)}</h1>
    <dl className="figures facts"><div><dt>{t('authority')}</dt><dd><a href={e.authority_url} rel="noopener">{L(e, 'authority', l)}</a></dd></div><div><dt>{t('permitCol')}</dt><dd>{e.permit_name ?? t('notConfirmed')}</dd></div><div><dt>{t('foreignRule')}</dt><dd>{L(e, 'foreign_tenure', l)}</dd></div></dl>
    {!e.legal_reviewed_on && <p className="notice">{t('legalNote')}</p>}
    <div className="head"><h2>{num(r.total, l)} {t('listings')}</h2><Link href={`/${l}/search?emirate=${emirate}`}>{t('seeAll')}</Link></div><div className="grid">{r.rows.map(x => <Card key={x.id} x={x} l={l} />)}</div></div>;
}
