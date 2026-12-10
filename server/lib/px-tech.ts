// The technical specifications of "P2 ห้องข้อมูลเทคนิค" › ProX Data (db/migrations/0015_px_tech.sql, team work
// 2026-12-06 round 30): one list of car models for every ProX / Franchise shop, kept by DriveGo's staff. The staff web
// page imports a CSV file (app/api/ops/techspec); a shop reads the whole list at once (app/api/techspec) and searches
// it on its own screen, as it did with the twelve built-in models (frontend/js/94-dg-ux.js PXTECH).
import type pg from 'pg';

type Db = Pick<pg.ClientBase, 'query'>;

export interface TechRow { model: string; ref: string; grams: string; oil: string; batt: string; cf: string; note: string; addedAt: string; active?: boolean }

const SIZES = [10, 20, 50];
export const MAX_SHOP_ROWS = 5000;   // what one shop's screen is sent
const like = (s: string) => `%${s.toLowerCase().replace(/[\\%_]/g, m => `\\${m}`)}%`;
const text = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const COLS = 'model, ref, grams, oil, batt, cf, note, added_at, active';
const rowOf = (r: Record<string, unknown>, all?: boolean): TechRow => ({
  model: String(r.model), ref: String(r.ref), grams: String(r.grams), oil: String(r.oil), batt: String(r.batt), cf: String(r.cf), note: String(r.note),
  addedAt: new Date(r.added_at as string).toISOString(), ...all ? { active: r.active === true } : {},
});

// Every model the shops see, in the order they were first imported (the order of the file).
export async function shopTech(db: Db): Promise<{ rows: TechRow[] }> {
  const { rows } = await db.query(`select ${COLS} from px_tech where active order by id limit ${MAX_SHOP_ROWS}`);
  return { rows: rows.map(r => rowOf(r)) };
}

// One page for the staff page, hidden rows included.
export async function searchTech(db: Db, o: { q?: string; page?: number; size?: number }) {
  const size = SIZES.includes(Number(o.size)) ? Number(o.size) : 10;
  const where: string[] = [];
  const args: unknown[] = [];
  for (const word of String(o.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 6)) {
    args.push(like(word)); where.push(`lower(model || ' ' || ref || ' ' || oil || ' ' || batt || ' ' || cf || ' ' || note) like $${args.length}`);
  }
  const cond = where.length ? `where ${where.join(' and ')}` : '';
  const total = Number((await db.query<{ n: string }>(`select count(*) as n from px_tech ${cond}`, args)).rows[0].n);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(o.page) || 1)));
  const { rows } = await db.query(`select ${COLS} from px_tech ${cond} order by id limit ${size} offset ${(page - 1) * size}`, args);
  const all = Number((await db.query<{ n: string }>('select count(*) as n from px_tech where active')).rows[0].n);
  return { total, page, pages, size, all, rows: rows.map(r => rowOf(r, true)) };
}

// Adds or updates a chunk of rows by model (letter case ignored): [model, ref, grams, oil, batt, cf, note]. A model
// that is there already keeps its place and its added_at (it is not "new" again) and is shown again if it was hidden.
// Rows without a model are counted as skipped; a model repeated in the chunk: the last one wins.
export async function importTech(db: Db, rows: unknown): Promise<{ added: number; updated: number; same: number; skipped: number }> {
  if (!Array.isArray(rows) || rows.length > 2000) throw Object.assign(new Error('rows: an array of at most 2000'), { status: 400 });
  const byModel = new Map<string, string[]>();
  let skipped = 0;
  for (const r of rows) {
    const a = Array.isArray(r) ? r : [];
    const row = [text(a[0], 200), text(a[1], 60), text(a[2], 60), text(a[3], 120), text(a[4], 120), text(a[5], 120), text(a[6], 500)];
    if (!row[0]) { skipped++; continue; }
    byModel.set(row[0].toLowerCase(), row);
  }
  const list = [...byModel.values()];
  if (!list.length) return { added: 0, updated: 0, same: 0, skipped };
  const col = (i: number) => list.map(r => r[i]);
  // "with ordinality … order by": the rows get their ids in the file's order.
  const res = await db.query<{ inserted: boolean }>(
    `insert into px_tech (model, ref, grams, oil, batt, cf, note)
     select m, r, g, o, b, c, n from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[]) with ordinality as t(m, r, g, o, b, c, n, i) order by i
     on conflict (lower(model)) do update
       set model = excluded.model, ref = excluded.ref, grams = excluded.grams, oil = excluded.oil, batt = excluded.batt, cf = excluded.cf, note = excluded.note,
           active = true, updated_at = now()
       where (px_tech.model, px_tech.ref, px_tech.grams, px_tech.oil, px_tech.batt, px_tech.cf, px_tech.note, px_tech.active)
             is distinct from (excluded.model, excluded.ref, excluded.grams, excluded.oil, excluded.batt, excluded.cf, excluded.note, true)
     returning (xmax = 0) as inserted`, [col(0), col(1), col(2), col(3), col(4), col(5), col(6)]);
  const added = res.rows.filter(r => r.inserted).length;
  return { added, updated: res.rows.length - added, same: list.length - res.rows.length, skipped: skipped + (rows.length - skipped - list.length) };
}

// Shows or hides one model for the shops.
export async function setTechActive(db: Db, model: unknown, active: unknown): Promise<{ changed: number }> {
  const r = await db.query('update px_tech set active = $2, updated_at = now() where lower(model) = lower($1) and active <> $2', [text(model, 200), active === true]);
  return { changed: r.rowCount ?? 0 };
}
