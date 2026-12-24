import pg from 'pg';
pg.types.setTypeParser(1700, Number);            // numeric -> number (all values are below 2^53)
pg.types.setTypeParser(1082, (v: string) => v);  // date -> 'YYYY-MM-DD', no timezone shifts
const g = globalThis as unknown as { pool?: pg.Pool };
export const pool = (g.pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 }));
export type Row = Record<string, any>;
export async function q(text: string, params: unknown[] = []): Promise<Row[]> { return (await pool.query(text, params)).rows; }
export async function one(text: string, params: unknown[] = []): Promise<Row | undefined> { return (await q(text, params))[0]; }
export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try { await c.query('begin'); const r = await fn(c); await c.query('commit'); return r; }
  catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}
export const audit = (userId: number | null, action: string, entity: string, id: string | number, detail?: unknown, c: { query: Function } = pool) =>
  c.query('insert into audit_log(user_id,action,entity,entity_id,detail) values ($1,$2,$3,$4,$5)', [userId, action, entity, String(id), detail ? JSON.stringify(detail) : null]);
