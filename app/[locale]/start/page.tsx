import type { Metadata } from 'next'; import { Suspense } from 'react'; import Link from 'next/link';
import { Err, Field, Ok } from '@/components/ui'; import { RefField } from '@/components/client'; import { startLead } from '@/lib/actions'; import { one } from '@/lib/db'; import { BANDS, canCollect, FUNDS, TIMES } from '@/lib/leads'; import { date, L, tr, type Locale } from '@/lib/i18n';
type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ e?: string; ok?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: tr((await params).locale)('startTitle') }; }
export default async function Start({ params, searchParams }: P) {
  const { locale: l } = await params, sp = await searchParams, t = tr(l), co = await one('select * from agencies where is_pilot'), open = canCollect(co as any);
  const pick = (name: string, label: string, o: readonly (readonly [string, string])[]) => <fieldset className="pick"><legend>{t(label)}</legend>{o.map(([v, k]) => <label key={v}><input type="radio" name={name} value={v} required /><span>{t(k)}</span></label>)}</fieldset>;
  const same = (a: readonly string[]) => a.map(x => [x, x === 'plan' ? 'plan_f' : x] as const);
  return <div className="wrap page start"><h1>{t('startTitle')}</h1>
    {!open ? <p className="notice">{t('startClosed')}</p> : <>
      {sp.ok ? <section className="panel"><Ok>{t('startOk')}</Ok>{co!.whatsapp && <a className="btn gold" href={`https://wa.me/${co!.whatsapp.slice(1)}`} rel="noopener">{t('waNow')}</a>}</section> : <><p className="lead">{t('startLead')}</p>
        <form action={startLead} id="form"><input type="hidden" name="locale" value={l} /><Suspense><RefField /></Suspense><Err e={sp.e} l={l} />
          {pick('goal', 'goal', [['live', 'live_g'], ['invest', 'invest_g']])}{pick('budget', 'budgetQ', same(BANDS))}{pick('timeline', 'timelineQ', same(TIMES))}{pick('funding', 'fundingQ', same(FUNDS))}
          <div className="stack"><Field label={t('name')} name="name" required maxLength={100} autoComplete="name" /><Field label={t('waPhone')} name="phone" type="tel" required autoComplete="tel" placeholder="+20" /><Field label={t('optEmail')} name="email" type="email" autoComplete="email" />
            <label className="field"><span>{t('anything')}</span><textarea name="message" rows={2} maxLength={1000} /></label><div className="hp" aria-hidden="true"><input name="website" tabIndex={-1} autoComplete="off" /></div>
            <label className="check"><input type="checkbox" name="consent" required /><span>{t('startConsent')} <Link href={`/${l}/privacy`}>{t('privacy')}</Link></span></label><button className="btn gold">{t('startSend')}</button></div></form></>}
      <dl className="mini company"><dt>{t('operatedBy')}</dt><dd>{L(co!, 'name', l)} ({t('licence')} <bdi>{co!.licence_no}</bdi>)</dd><dt>{t('adPermit')}</dt><dd><bdi>{co!.campaign_permit_no}</bdi>, {t('validTo')} {date(co!.campaign_permit_expires_on, l)}</dd></dl></>}</div>;
}
