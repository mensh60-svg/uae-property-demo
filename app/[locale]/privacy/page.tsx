import { one } from '@/lib/db'; import { L, tr, type Locale } from '@/lib/i18n';
export default async function Privacy({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale: l } = await params, t = tr(l), co = await one('select * from agencies where is_pilot');
  return <div className="wrap page"><h1>{t('privTitle')}</h1><div className="prose"><p>{t('priv1')}</p><p>{t('priv2')}</p><p>{t('priv3')}</p>{co && <p><b>{L(co, 'name', l)}</b>{co.whatsapp && <><br /><a href={`https://wa.me/${co.whatsapp.slice(1)}`} dir="ltr">{co.whatsapp}</a></>}</p>}</div></div>;
}
