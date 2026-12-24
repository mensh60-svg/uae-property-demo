import type { Metadata } from 'next'; import { Calculator } from '@/components/Calculator'; import { currentUser } from '@/lib/auth'; import { one } from '@/lib/db'; import { saveAnalysis } from '@/lib/actions'; import { calcKeys, dict, tr, type Locale } from '@/lib/i18n';
type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ a?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: tr((await params).locale)('calcTitle') }; }
export default async function Invest({ params, searchParams }: P) {
  const { locale: l } = await params, { a } = await searchParams, t = tr(l), u = await currentUser();
  const saved = u && /^\d{1,9}$/.test(a ?? '') ? await one('select name,inputs from analyses where id=$1 and user_id=$2', [a, u.id]) : undefined;
  return <div className="wrap page"><h1>{saved?.name ?? t('calcTitle')}</h1><p className="lead">{t('calcLead')}</p><Calculator l={l} t={dict(l, calcKeys)} initial={saved?.inputs} save={u ? { action: saveAnalysis, label: t('saveAnalysis'), name: t('analysisName') } : undefined} /></div>;
}
