import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import '@fontsource-variable/alexandria'; import '@fontsource/ibm-plex-sans-arabic/400.css'; import '@fontsource/ibm-plex-sans-arabic/600.css';
import 'leaflet/dist/leaflet.css'; import '../globals.css';
import { currentUser } from '@/lib/auth';
import { logout } from '@/lib/actions';
import { STATIC } from '@/lib/static';
import { one } from '@/lib/db';
import { isLocale, L, tr } from '@/lib/i18n';
import { CompareBar, LangLink } from '@/components/client';
export const dynamic = 'force-dynamic';
const demo = process.env.DEMO_MODE !== 'false';
export const metadata: Metadata = { metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'), title: { default: 'Manzil', template: '%s | Manzil' }, robots: demo ? { index: false, follow: false } : undefined };
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: l } = await params; if (!isLocale(l)) notFound();
  const t = tr(l), u = STATIC ? null : await currentUser();
  const co = demo ? null : await one('select name_en,name_ar,licence_no from agencies where is_pilot and licence_no is not null');
  // Real mode hides the property pages until the brokerage has published something.
  const stock = demo || !!(await one("select 1 from listings where status='live' limit 1"));
  const nav = <>{stock && <><Link href={`/${l}/search?purpose=sale`}>{t('buy')}</Link><Link href={`/${l}/search?purpose=rent`}>{t('rent')}</Link><Link href={`/${l}/search?completion=offplan`}>{t('offplanNav')}</Link></>}<Link href={`/${l}/invest`}>{t('invest')}</Link><Link href={`/${l}/trust`}>{t('trust')}</Link>{!STATIC && <Link href={`/${l}/start`}>{t('startNav')}</Link>}</>;
  const acct = <>{u ? <><Link href={`/${l}/dashboard`}>{t('dashboard')}</Link><form action={logout}><input type="hidden" name="locale" value={l} /><button className="link">{t('logout')}</button></form></> : STATIC ? null : <Link href={`/${l}/login`}>{t('login')}</Link>}<Suspense><LangLink to={l === 'en' ? 'ar' : 'en'} label={t('otherLang')} /></Suspense></>;
  return <html lang={l} dir={l === 'ar' ? 'rtl' : 'ltr'}><body>
    {demo && <p className="demo">{t('demo')}{STATIC && ` ${t('staticNote')}`}</p>}
    <header className="top"><div className="wrap"><Link href={`/${l}`} className="brand">{t('brand')}</Link><nav className="wide-nav">{nav}</nav><div className="wide-nav acct">{acct}</div>
      <details className="menu"><summary>{t('menu')}</summary><div>{nav}{acct}</div></details></div></header>
    <main>{children}</main>
    <CompareBar locale={l} label={t('compareOpen')} />
    <footer><div className="wrap">{demo ? <p>{t('footer')}</p> : co && <p>{t('operatedBy')} {L(co, 'name', l)} ({t('licence')} <bdi>{co.licence_no}</bdi>)</p>}{!STATIC && <p><Link href={`/${l}/privacy`}>{t('privacy')}</Link></p>}<p>{t('notAdvice')}</p></div></footer>
  </body></html>;
}
