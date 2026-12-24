import { createHash, randomBytes, scrypt as _s, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { one, q, type Row } from './db';
const scrypt = promisify(_s) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
const COOKIE = 'mz_session', DAYS = 14;
const sha = (t: string) => createHash('sha256').update(t).digest('hex');
export async function hashPassword(p: string) { const s = randomBytes(16); return `${s.toString('hex')}:${(await scrypt(p, s, 64)).toString('hex')}`; }
export async function checkPassword(p: string, stored: string) {
  const [s, h] = stored.split(':'); return timingSafeEqual(await scrypt(p, Buffer.from(s, 'hex'), 64), Buffer.from(h, 'hex'));
}
export async function startSession(userId: number) {
  const token = randomBytes(32).toString('base64url');
  await q(`insert into sessions(token_hash,user_id,expires_at) values ($1,$2,now()+make_interval(days=>$3))`, [sha(token), userId, DAYS]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: (process.env.SITE_URL ?? '').startsWith('https'), path: '/', maxAge: DAYS * 86400 });
}
export async function endSession() {
  const jar = await cookies(), t = jar.get(COOKIE)?.value;
  if (t) await q('delete from sessions where token_hash=$1', [sha(t)]);
  jar.delete(COOKIE);
}
export type User = { id: number; name: string; email: string; role: 'buyer' | 'investor' | 'broker' | 'admin'; agency_id: number | null };
export const currentUser = cache(async (): Promise<User | null> => {
  const t = (await cookies()).get(COOKIE)?.value; if (!t) return null;
  return (await one('select u.id,u.name,u.email,u.role,u.agency_id from sessions s join users u on u.id=s.user_id where s.token_hash=$1 and s.expires_at>now()', [sha(t)]) as User | undefined) ?? null;
});
export async function requireUser(locale: string, roles?: User['role'][]): Promise<User> {
  const u = await currentUser();
  if (!u) redirect(`/${locale}/login`);
  if (roles && !roles.includes(u.role)) redirect(`/${locale}/dashboard`);
  return u;
}
/** True when the key has used up its attempts in the last 15 minutes. */
export async function limited(key: string, max: number) {
  await q("delete from login_attempts where at < now() - interval '1 day'");
  const r = await one("select count(*)::int n from login_attempts where key=$1 and at > now() - interval '15 minutes'", [key]) as Row;
  if (r.n >= max) return true;
  await q('insert into login_attempts(key) values ($1)', [key]); return false;
}
