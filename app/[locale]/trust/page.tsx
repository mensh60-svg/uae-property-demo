import type { Metadata } from 'next'; import { Badge, Table } from '@/components/ui'; import { emirates } from '@/lib/listings'; import { L, num, tr, type Locale } from '@/lib/i18n';
type P = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: tr((await params).locale)('trust') }; }
export default async function Trust({ params }: P) {
  const { locale: l } = await params, t = tr(l), em = await emirates();
  return <div className="wrap page"><h1>{t('trust')}</h1><p className="lead">{t('trustLead')} {t('checksNote')}</p><dl className="legend">{['official', 'documents_reviewed', 'seller_provided', 'pending', 'expired'].map(s => <div key={s}><dt><Badge s={s} l={l} /></dt><dd>{t(`t_${s}`)}</dd></div>)}</dl>
    <h2>{t('rulesBy')}</h2>{em.some(e => !e.legal_reviewed_on) && <p className="notice">{t('legalNote')}</p>}<Table head={[t('emirate'), t('authority'), t('permitCol'), t('foreignRule')]} rows={em.map(e => [L(e, 'name', l), <a key="a" href={e.authority_url} rel="noopener">{L(e, 'authority', l)}</a>, e.permit_name ?? t('notConfirmed'), L(e, 'foreign_tenure', l)])} /></div>;
}
