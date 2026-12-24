import type { MetadataRoute } from 'next';
export const dynamic = 'force-dynamic';
export default function robots(): MetadataRoute.Robots { return process.env.DEMO_MODE !== 'false' ? { rules: { userAgent: '*', disallow: '/' } } : { rules: { userAgent: '*', allow: '/', disallow: ['/en/dashboard', '/ar/dashboard', '/api/files'] }, sitemap: `${process.env.SITE_URL}/sitemap.xml` }; }
