import { one } from '@/lib/db'; import { currentUser } from '@/lib/auth'; import { load } from '@/lib/files';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, no = new Response('Not found', { status: 404 }); if (!/^[0-9a-f-]{36}$/.test(id)) return no;
  const f = await one('select f.*, l.agency_id, l.status from files f join listings l on l.id=f.listing_id where f.id::text=$1', [id]); if (!f) return no;
  const isPublic = f.kind === 'photo' && f.status === 'live';
  if (!isPublic) { const u = await currentUser(); if (!u || (u.role !== 'admin' && !(u.role === 'broker' && u.agency_id === f.agency_id))) return no; } // 404, so ids cannot be probed
  try { return new Response(new Uint8Array(await load(id)), { headers: { 'Content-Type': f.mime, 'Cache-Control': isPublic ? 'public, max-age=3600' : 'private, no-store', 'Content-Security-Policy': "default-src 'none'; sandbox" } }); } catch { return no; }
}
