import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { insertCommunities } from './reference.mjs';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
await c.query('create table if not exists schema_migrations (name text primary key, at timestamptz default now())');
for (const f of readdirSync('db').filter(f => f.endsWith('.sql')).sort()) {
  if ((await c.query('select 1 from schema_migrations where name=$1', [f])).rowCount) continue;
  await c.query('begin');
  try {
    await c.query(readFileSync(`db/${f}`, 'utf8'));
    await c.query('insert into schema_migrations(name) values ($1)', [f]);
    await c.query('commit'); console.log('applied', f);
  } catch (e) { await c.query('rollback'); throw e; }
}
if ((await c.query('select 1 from emirates limit 1')).rowCount) await insertCommunities(c); // new places reach old databases
await c.end();
