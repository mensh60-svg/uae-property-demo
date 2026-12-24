import type { MetadataRoute } from 'next'; import { q } from '@/lib/db';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const b = process.env.SITE_URL ?? '', [e, l] = await Promise.all([q('select code from emirates'), q("select id from listings where status='live' order by id limit 20000")]);
  return ['', '/search', '/invest', '/trust', ...e.map(x => `/area/${x.code}`), ...l.map(x => `/property/${x.id}`)].flatMap(p => ['en', 'ar'].map(k => ({ url: `${b}/${k}${p}`, alternates: { languages: { en: `${b}/en${p}`, ar: `${b}/ar${p}` } } })));
}
