import { search } from '@/lib/listings';
/** Public read API, same filters as the website. The future mobile app uses this. */
export async function GET(req: Request) {
  const r = await search(Object.fromEntries(new URL(req.url).searchParams), 24);
  return Response.json({ total: r.total, page: r.page, pages: r.pages, demo: process.env.DEMO_MODE !== 'false', items: r.rows.map(x => ({ id: x.id, title: { en: x.title_en, ar: x.title_ar }, purpose: x.purpose, completion: x.completion, type: x.type, price_aed: x.price_aed, size_sqft: x.size_sqft, bedrooms: x.bedrooms, bathrooms: x.bathrooms, emirate: x.emirate, community: x.community_slug, gross_yield_estimate: x.gross_yield, trust: x.trust, sponsored: x.sponsored, permit_no: x.permit_no })) });
}
