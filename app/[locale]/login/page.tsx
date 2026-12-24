import Link from 'next/link'; import { Err, Field } from '@/components/ui'; import { login } from '@/lib/actions'; import { tr, type Locale } from '@/lib/i18n';
export default async function Login({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ e?: string }> }) {
  const { locale: l } = await params, t = tr(l);
  return <div className="wrap page narrow"><h1>{t('login')}</h1><Err e={(await searchParams).e} l={l} /><form action={login} className="stack"><input type="hidden" name="locale" value={l} /><Field label={t('email')} name="email" type="email" required autoComplete="email" /><Field label={t('password')} name="password" type="password" required autoComplete="current-password" /><button className="btn">{t('login')}</button></form><p>{t('noAccount')} <Link href={`/${l}/register`}>{t('register')}</Link></p></div>;
}
