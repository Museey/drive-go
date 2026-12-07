// Helpers of the staff web page's API (app/api/ops): nothing at all while the page is off (no STAFF_DATABASE_URL),
// only a page of the same address may send, nothing is kept by the browser's cache, and a mistake in what staff typed
// comes back as 400 with the tools' own message (the page shows it in Thai where it knows it).
import type pg from 'pg';
import { clientAddress, json, readJson } from './api.ts';
import { type Counts, addChunk, importDetail, takeTally } from './px-import.ts';
import { actorOf } from './staff.ts';
import { type StaffSession, getStaffSession, staffPageOn, staffPool } from './staff.ts';

export type Need = 'signed-in' | 'password-step' | 'none';

function sameOrigin(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  const origin = req.headers.get('origin');
  if (!origin) return false;
  let host: string;
  try { host = new URL(origin).host; } catch { return false; }
  return host === req.headers.get('host') || host === req.headers.get('x-forwarded-host');
}

const noStore = (r: Response) => { r.headers.set('cache-control', 'no-store'); return r; };

export async function staffApi(req: Request, need: Need,
  fn: (o: { db: pg.Pool; s: StaffSession | null; address: string }) => Promise<Response>): Promise<Response> {
  if (!staffPageOn()) return new Response('not found', { status: 404 });
  if (!sameOrigin(req)) return noStore(json({ error: 'origin' }, 403));
  const db = staffPool();
  const s = need === 'none' ? null : await getStaffSession(req, db);
  if (need === 'signed-in' && s?.stage !== 'full') return noStore(json({ error: 'signed-out' }, 401));
  if (need === 'password-step' && s?.stage !== 'password') return noStore(json({ error: 'signed-out' }, 401));
  try {
    return noStore(await fn({ db, s, address: clientAddress(req) }));
  } catch (e) {
    const err = e as Error & { status?: number; code?: string };
    // The tools' checks (plain errors) and the database refusing a duplicate (a shop code taken in between).
    if (err.status === 400 || (err?.constructor === Error && !err.code)) return noStore(json({ error: err.message }, 400));
    if (err.code === '23505') return noStore(json({ error: `exists already (${(err as { constraint?: string }).constraint})` }, 400));
    throw e;
  }
}

// Several statements of one staff action (a change and its line in staff_log; a file and its item's row): all of
// them or none (docs/TEAM-RETURN-2026-12-06.md 4.7: the library's writes were separate statements on the pool).
export async function inTx<T>(db: pg.Pool, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await db.connect();
  try {
    await c.query('begin');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

type Q = Pick<pg.ClientBase, 'query'>;
export const staffLog = (db: Q, s: StaffSession, address: string) => (action: string, detail: object) => db.query(
  'insert into staff_log (login, actor, action, address, detail) values ($1, $2, $3, $4, $5)',
  [s.staff.login, actorOf(s), action, address, JSON.stringify(detail)]);

// One chunk of a CSV import (catalog, library, techspec): what it did is added to the server's own sum for this
// staff member and list (lib/px-import.ts). The sum of an import that was never finished is recorded first.
export async function importChunk(db: pg.Pool, s: StaffSession, address: string, list: string, rows: unknown[],
  run: (db: Q, rows: unknown) => Promise<Counts>): Promise<Response> {
  const r = await run(db, rows);   // one statement: whole or not at all
  const stale = addChunk(`${s.staff.login}:${list}`, rows.length, r);
  if (stale) await staffLog(db, s, address)(`${list}-import`, importDetail('', stale, true));
  return json(r);
}

// The import's line in staff_log, once at the end: the counts are the server's sum, whatever the browser sent
// (`done` is read for the file's name only).
export async function importDone(db: pg.Pool, s: StaffSession, address: string, list: string, done: Record<string, unknown>): Promise<Response> {
  const detail = importDetail(done.file, takeTally(`${s.staff.login}:${list}`));
  await staffLog(db, s, address)(`${list}-import`, detail);
  return json({ ok: true, ...detail });
}

export const body = (req: Request) => readJson<Record<string, unknown>>(req, 64 * 1024);

// A step of signing in: the next step, and the tab's new token when it gives one.
export function stepResponse(r: { ok: boolean; next?: string; token?: string; error?: string }): Response {
  if (!r.ok) return json({ error: r.error }, r.error === 'stage' ? 409 : 400);
  return json(r.token ? { next: r.next, token: r.token } : { next: r.next });
}
