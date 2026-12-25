import { ListingForm } from '@/components/ListingForm'; import { requireUser } from '@/lib/auth'; import { tr, type Locale } from '@/lib/i18n';
export default async function New({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale: l } = await params, u = await requireUser(l, ['broker', 'admin']);
  return <div className="wrap page"><h1>{tr(l)('newListing')}</h1><ListingForm l={l} admin={u.role === 'admin'} /></div>;
}
