import type { Metadata } from 'next'; import { Suspense } from 'react'; import { notFound } from 'next/navigation';
import { Badge, Err, Field, Ok, Select, priceText } from '@/components/ui';
import { Calculator } from '@/components/Calculator'; import { CompareButton, RefField } from '@/components/client';
import { getChecks, getListing } from '@/lib/listings'; import { currentUser } from '@/lib/auth'; import { q } from '@/lib/db';
import { inquire, reportListing, saveAnalysis, toggleFavorite } from '@/lib/actions';
import { BASE, STATIC } from '@/lib/static';
import { Gallery } from '@/components/Gallery'; import { Facade } from '@/components/Facade'; import { origin } from '@/lib/origin';
import { aed, calcKeys, date, dict, L, num, pct, tr, type Locale } from '@/lib/i18n';
type P = { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<{ e?: string; ok?: string }> };
const load = async (raw: string) => { const id = Number(raw); return Number.isInteger(id) && id > 0 && id < 2 ** 31 ? getListing(id) : undefined; };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { locale: l, id } = await params, x = await load(id); return x?.status === 'live' ? { title: L(x, 'title', l), description: L(x, 'description', l).slice(0, 150), alternates: { canonical: `/${l}/property/${id}`, languages: { en: `/en/property/${id}`, ar: `/ar/property/${id}` } } } : {}; }
export default async function Property({ params, searchParams }: P) {
  const { locale: l, id } = await params, sp = await searchParams, t = tr(l), [x, u] = [await load(id), STATIC ? null : await currentUser()];
  // Unpublished listings are visible only to their own agency and to administrators.
  if (!x || (x.status !== 'live' && u?.role !== 'admin' && !(u?.role === 'broker' && u.agency_id === x.agency_id))) notFound();
  const [checks, fav, photos] = await Promise.all([getChecks(x.id), u ? q('select 1 from favorites where user_id=$1 and listing_id=$2', [u.id, x.id]) : [], q("select id from files where listing_id=$1 and kind='photo' order by sort, created_at, id", [x.id])]);
  const facts: [string, React.ReactNode, string?][] = [
    ['type', t(x.type)], ['purpose', t(x.purpose === 'sale' ? 'sale' : 'rent')], ['status', t(x.completion)], ['size', `${num(x.size_sqft, l)} ${t('sqft')}`], ['ppsf', aed(x.price_aed / x.size_sqft, l), 'p-est'],
    ...(x.bedrooms !== null ? [['beds', x.bedrooms === 0 ? t('studio') : num(x.bedrooms, l)] as [string, string]] : []), ...(x.bathrooms !== null ? [['baths', num(x.bathrooms, l)] as [string, string]] : []),
    ['furnishing', t(x.furnished ? 'furnished' : 'unfurnished')], ...(x.handover ? [['handover', date(x.handover, l)] as [string, string]] : []), ...(x.payment_plan ? [['plan', x.payment_plan] as [string, string]] : []),
    ...(x.developer_en ? [['developer', L(x, 'developer', l)] as [string, string]] : []), ...(x.service_charge_aed !== null ? [['serviceCharge', `${aed(x.service_charge_aed, l)} ${t('year')}`] as [string, string]] : []), ...(x.est_annual_rent_aed !== null ? [['estRent', aed(x.est_annual_rent_aed, l), 'p-est'] as [string, string, string]] : []), ['tenure', t(x.tenure)]];
  const slides = photos.length ? photos.map((f, i) => <img key={f.id} src={`/api/files/${f.id}`} alt={i ? '' : L(x, 'title', l)} loading={i ? 'lazy' : 'eager'} />) : [0, 101, 202, 303].slice(0, x.is_demo ? 4 : 1).map(k => <Facade key={k} id={x.id + k} type={x.type} />);
  const link = `${await origin()}${STATIC ? BASE : ''}/${l}/property/${x.id}`, wa = x.whatsapp || x.agency_demo ? `https://wa.me/${(x.whatsapp ?? '').slice(1)}?text=${encodeURIComponent(`${t('waText')}\n${L(x, 'title', l)}\n${priceText(x, l).replace(/[\u2066\u2069]/g, '')}\n${link}`)}` : null;
  const missing = [x.service_charge_aed === null && 'serviceCharge', x.purpose === 'sale' && x.est_annual_rent_aed === null && 'estRent', x.completion === 'offplan' && !x.payment_plan && 'plan', !x.photo && 'photos', !x.permit_no && 'permitNo'].filter(Boolean) as string[];
  const ld = { '@context': 'https://schema.org', '@type': 'RealEstateListing', name: L(x, 'title', l), url: `${process.env.SITE_URL}/${l}/property/${x.id}`, datePosted: x.published_at, offers: { '@type': 'Offer', price: x.price_aed, priceCurrency: 'AED' } };
  const H = <input type="hidden" name="locale" value={l} />, I = <input type="hidden" name="listing" value={x.id} />;
  return <div className="wrap page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
    <div className="prop-head"><div><p className="muted">{L(x, 'community', l)}{l === 'ar' ? '، ' : ', '}{L(x, 'emirate', l)}</p><h1>{L(x, 'title', l)}</h1><span className={`flag still f-${x.completion}`}>{t(x.completion)}</span><p className="price xl">{priceText(x, l)}</p></div>
      <div className="row">{!STATIC && <form action={toggleFavorite}>{H}{I}<button className="btn ghost" aria-pressed={fav.length > 0}>{t(fav.length ? 'saved' : 'save')}</button></form>}<CompareButton id={x.id} label={t('compare')} on={t('remove')} /></div></div>
    <div className="prop"><div>
      <Gallery slides={slides} labels={{ prev: t('prev'), next: t('next'), open: t('gOpen'), close: t('close'), photo: t('gPhoto') }} />{!x.photo && <p className="muted small">{t('illus')}</p>}
      <h2>{t('description')}</h2><p className="prose pre">{L(x, 'description', l)}</p>
      <h2>{t('facts')}</h2><dl className="figures facts">{facts.map(([k, v, c]) => <div key={k}><dt>{t(k)}</dt><dd className={c}>{v}</dd></div>)}</dl>
      {missing.length > 0 && <p className="notice">{t('missing')}: {missing.map(k => t(k)).join(l === 'ar' ? '، ' : ', ')}</p>}
    </div><aside>
      {x.status === 'live' && wa && <div className="wa-box"><a className="btn wa" href={wa} target="_blank" rel="noopener">{t('waProperty')}</a>{!x.whatsapp && <p className="muted small">{t('waDemo')}</p>}</div>}
      <section className="panel"><h2>{t('checks')}</h2><p className="muted small">{t('checksNote')}</p>
        <ul className="checks">{checks.map(c => <li key={c.facet}><b>{t(c.facet)}</b><Badge s={c.effective} l={l} /><small className="muted">{[c.source, c.evidence_ref, c.checked_at && `${t('checkedOn')} ${date(c.checked_at, l)}`, c.expires_on && `${t('validTo')} ${date(c.expires_on, l)}`].filter(Boolean).join(l === 'ar' ? '، ' : ', ')}</small></li>)}</ul>
        <dl className="mini"><dt>{t('permitNo')}</dt><dd dir="ltr">{x.permit_no ?? t('notConfirmed')}</dd><dt>{t('agency')}</dt><dd>{L(x, 'agency', l)} ({t('licence')} <bdi>{x.licence_no}</bdi>)</dd><dt>{t('authority')}</dt><dd><a href={x.authority_url} rel="noopener">{L(x, 'authority', l)}</a></dd><dt>{t('foreignRule')}</dt><dd>{L(x, 'foreign_tenure', l)}</dd></dl></section>
      {x.status === 'live' && <section className="panel" id="contact"><h2>{t('contact')}</h2>{STATIC ? <p className="notice">{t('staticForm')}</p> : sp.ok === 'sent' ? <Ok>{t('sent')}</Ok> : <><Err e={sp.ok ? undefined : sp.e} l={l} /><form action={inquire} className="stack">{H}{I}<Suspense><RefField /></Suspense>
        <Field label={t('name')} name="name" required maxLength={100} defaultValue={u?.name} autoComplete="name" /><Field label={t('email')} name="email" type="email" required defaultValue={u?.email} autoComplete="email" /><Field label={t('phone')} name="phone" type="tel" autoComplete="tel" placeholder="+971" /><Field label={t('viewingAt')} name="viewing" type="datetime-local" />
        <label className="field"><span>{t('message')}</span><textarea name="message" rows={3} maxLength={2000} /></label><label className="check"><input type="checkbox" name="consent" required />{t('consent')}</label><button className="btn">{t('send')}</button></form></>}</section>}
    </aside></div>
    {x.purpose === 'sale' && <section className="calc-wrap"><h2>{t('calcTitle')}</h2><p>{t('calcLead')}</p><Calculator l={l} t={dict(l, calcKeys)} offplan={x.completion === 'offplan'} initial={{ price: x.price_aed, serviceCharge: x.service_charge_aed ?? 0, annualRent: x.est_annual_rent_aed ?? 0, ...(x.completion === 'offplan' ? { downPct: 50 } : {}) }} fromListing={['price', ...(x.service_charge_aed !== null ? ['serviceCharge' as const] : []), ...(x.est_annual_rent_aed !== null ? ['annualRent' as const] : [])]} save={u ? { action: saveAnalysis, label: t('saveAnalysis'), name: t('analysisName') } : undefined} /></section>}
    {x.status === 'live' && !STATIC && <details className="report" id="report" open={!!sp.ok && sp.ok === 'reported'}><summary>{t('report')}</summary>{sp.ok === 'reported' ? <Ok>{t('reported')}</Ok> : <form action={reportListing} className="stack narrow">{H}{I}<Select label={t('reason')} name="reason" value="r_price" options={['r_price', 'r_gone', 'r_fake', 'r_other'].map(k => [k, t(k)])} /><label className="field"><span>{t('details')}</span><textarea name="details" rows={2} maxLength={1000} /></label><button className="btn ghost">{t('sendReport')}</button></form>}</details>}
  </div>;
}
