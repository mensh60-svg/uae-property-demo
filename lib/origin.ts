import { headers } from 'next/headers';
/** Public address of the site. Behind a forwarded preview such as Codespaces, the visitor's own host is used. */
export async function origin() {
  const set = process.env.SITE_URL ?? '', h = (await headers()).get('x-forwarded-host');
  return h && /\/\/localhost/.test(set) && /^[\w.-]+\.app\.github\.dev$/.test(h) ? `https://${h}` : set;
}
