import Link from 'next/link'; import { Badge, Table, priceText } from './ui'; import { CompareButton } from './client'; import type { Row } from '@/lib/db'; import { aed, date, L, num, pct, tr, type Locale } from '@/lib/i18n';
export function CompareView({ l, xs }: { l: Locale; xs: Row[] }) {
  const t = tr(l), no = '—';
  const row = (k: string, f: (x: any) => React.ReactNode) => [t(k), ...xs.map(x => f(x) ?? no)];
  return <div className="wrap page"><h1>{t('compareTitle')}</h1>{!xs.length ? <p className="empty">{t('compareEmpty')} <Link href={`/${l}/search`}>{t('search')}</Link></p> :
    <Table head={['', ...xs.map(x => <Link key={x.id} href={`/${l}/property/${x.id}`}>{L(x, 'title', l)}</Link>)]} rows={[
      [t('priceCol'), ...xs.map(x => priceText(x, l))], row('ppsf', x => aed(x.price_aed / x.size_sqft, l)), row('size', x => `${num(x.size_sqft, l)} ${t('sqft')}`), row('type', x => t(x.type)), row('beds', x => x.bedrooms === null ? null : x.bedrooms === 0 ? t('studio') : num(x.bedrooms, l)), row('status', x => t(x.completion)), row('handover', x => x.handover && date(x.handover, l)), row('plan', x => x.payment_plan), row('serviceCharge', x => x.service_charge_aed !== null ? aed(x.service_charge_aed, l) : null), row('grossYield', x => x.gross_yield ? pct(x.gross_yield, l) : null), row('tenure', x => t(x.tenure)), row('checks', x => <Badge s={x.trust} l={l} />), row('emirate', x => L(x, 'emirate', l)),
      ['', ...xs.map(x => <CompareButton key={x.id} id={x.id} label={t('compare')} on={t('remove')} />)]]} />}</div>;
}
