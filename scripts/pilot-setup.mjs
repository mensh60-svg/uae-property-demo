// Prepares an EMPTY database for real use: no demo listings, no demo accounts.
// Usage: ADMIN_EMAIL=.. ADMIN_NAME=.. ADMIN_PASSWORD=.. npm run pilot:setup
import { randomBytes, scryptSync } from 'node:crypto';
import pg from 'pg';
import { insertCommunities, insertEmirates } from './reference.mjs';
const { ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD, DATABASE_URL } = process.env;
const c = new pg.Client({ connectionString: DATABASE_URL }); await c.connect();
if ((await c.query("select 1 from users where role='admin' limit 1")).rowCount) { console.log('already set up'); await c.end(); process.exit(0); }
if ((await c.query('select 1 from listings limit 1')).rowCount) throw new Error('This database holds listings. Use a new, empty one.');
if (!ADMIN_EMAIL?.includes('@') || !ADMIN_NAME || (ADMIN_PASSWORD ?? '').length < 12) throw new Error('Set ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD (12+ characters).');
const s = randomBytes(16), h = `${s.toString('hex')}:${scryptSync(ADMIN_PASSWORD, s, 64).toString('hex')}`;
await c.query('begin'); await insertEmirates(c); await insertCommunities(c);
await c.query("insert into users(email,name,password_hash,role,consent_at) values ($1,$2,$3,'admin',now())", [ADMIN_EMAIL.toLowerCase(), ADMIN_NAME, h]);
await c.query('commit'); await c.end(); console.log('ready: sign in and add the brokerage under Company');
