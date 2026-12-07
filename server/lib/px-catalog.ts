// The ProX central catalogue (db/migrations/0013_px_catalog.sql, team work 2026-12-04): one list of product codes and
// names for every shop, kept by DriveGo's staff. Shops search it a page at a time (app/api/catalog) and copy what they
// pick into their own stock register; the staff web page imports a CSV file in chunks (app/api/ops/catalog).
// No prices and no quantities are kept here (the owner's decision).
import type pg from 'pg';

type Db = Pick<pg.ClientBase, 'query'>;

export interface CatalogRow { code: string; name: string; oem: string; brand: string; cat: string; unit: string; addedAt: string; active?: boolean }
export interface CatalogQuery { q?: string; cat?: string; page?: number; size?: number; since?: string; onlyNew?: boolean; all?: boolean }

const SIZES = [10, 20, 50];

// The central lists (catalogue, library, technical specifications) are for ProX and Franchise shops: a BaziX shop
// has no such menu and gets 403 from their routes. Inside the shop's transaction.
export async function proxShop(db: Db): Promise<boolean> {
  const pkg = (await db.query<{ package: string }>('select package from shops where id = app_shop()')).rows[0]?.package;
  return pkg === 'prox' || pkg === 'franchise';
}

// How many items there are, the newest and the categories: the same for every search, so not counted again on every
// keystroke (docs/TEAM-RETURN-2026-12-06.md 4.9: four statements per search, each reading the whole table). Kept
// HEAD_MS in this process; an import or hiding a code here forgets it at once.
export const HEAD_MS = 60_000;
let head: { at: number; all: number; latest: string; cats: string[] } | null = null;
export const forgetCatalogHead = () => { head = null; };
async function catalogHead(db: Db, now = Date.now()) {
  if (head && now - head.at < HEAD_MS) return head;
  const h = (await db.query<{ n: string; latest: Date | null }>('select count(*) as n, max(added_at) as latest from px_catalog where active')).rows[0];
  const cats = (await db.query<{ cat: string }>(`select distinct cat from px_catalog where active and cat <> '' order by cat limit 500`)).rows.map(r => r.cat);
  return head = { at: now, all: Number(h.n), latest: h.latest ? new Date(h.latest).toISOString() : '', cats };
}
// LIKE's own wildcards in what was typed are searched for as themselves.
const like = (s: string) => `%${s.toLowerCase().replace(/[\\%_]/g, m => `\\${m}`)}%`;
const day = (s: unknown) => { const d = new Date(String(s ?? '')); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };

// One page of the catalogue. `since` is when this user last opened the catalogue: newCount is what was added after it
// (everything, the first time). `all` (the staff page) includes hidden rows.
export async function searchCatalog(db: Db, o: CatalogQuery) {
  const size = SIZES.includes(Number(o.size)) ? Number(o.size) : 10;
  const since = day(o.since);
  const where: string[] = [];
  const args: unknown[] = [];
  if (!o.all) where.push('active');
  for (const word of String(o.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 6)) { args.push(like(word)); where.push(`search like $${args.length}`); }
  if (o.cat) { args.push(String(o.cat)); where.push(`cat = $${args.length}`); }
  if (o.onlyNew && since) { args.push(since); where.push(`added_at > $${args.length}`); }
  const cond = where.length ? `where ${where.join(' and ')}` : '';
  const total = Number((await db.query<{ n: string }>(`select count(*) as n from px_catalog ${cond}`, args)).rows[0].n);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(o.page) || 1)));
  const { rows } = await db.query(
    `select code, name, oem, brand, cat, unit, added_at, active from px_catalog ${cond}
     order by lower(code) limit ${size} offset ${(page - 1) * size}`, args);
  const h = await catalogHead(db);
  // What was added since the user last looked: by the index on added_at (everything, the first time).
  const fresh = since === null ? h.all
    : Number((await db.query<{ n: string }>('select count(*) as n from px_catalog where added_at > $1::timestamptz and active', [since])).rows[0].n);
  return {
    total, page, pages, size, cats: h.cats,
    all: h.all, newCount: fresh, latest: h.latest,
    rows: rows.map(r => ({ code: r.code, name: r.name, oem: r.oem, brand: r.brand, cat: r.cat, unit: r.unit,
      addedAt: new Date(r.added_at).toISOString(), ...o.all ? { active: r.active } : {} })) as CatalogRow[],
  };
}

const text = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// Adds or updates a chunk of rows by code (letter case ignored): [code, name, oem, brand, cat, unit]. A code that is
// there already keeps its added_at (it is not "new" again) and is shown again if it was hidden. Rows without a code
// or a name are counted as skipped; a code repeated in the chunk: the last one wins.
export async function importCatalog(db: Db, rows: unknown): Promise<{ added: number; updated: number; same: number; skipped: number }> {
  if (!Array.isArray(rows) || rows.length > 5000) throw Object.assign(new Error('rows: an array of at most 5000'), { status: 400 });
  const byCode = new Map<string, string[]>();
  let skipped = 0;
  for (const r of rows) {
    const a = Array.isArray(r) ? r : [];
    const row = [text(a[0], 60), text(a[1], 300), text(a[2], 120), text(a[3], 120), text(a[4], 120), text(a[5], 40)];
    if (!row[0] || !row[1]) { skipped++; continue; }
    byCode.set(row[0].toLowerCase(), row);
  }
  const list = [...byCode.values()];
  if (!list.length) return { added: 0, updated: 0, same: 0, skipped };
  const col = (i: number) => list.map(r => r[i]);
  forgetCatalogHead();
  const res = await db.query<{ inserted: boolean }>(
    `insert into px_catalog (code, name, oem, brand, cat, unit)
     select * from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[])
     on conflict (lower(code)) do update
       set name = excluded.name, oem = excluded.oem, brand = excluded.brand, cat = excluded.cat, unit = excluded.unit,
           active = true, updated_at = now()
       where (px_catalog.name, px_catalog.oem, px_catalog.brand, px_catalog.cat, px_catalog.unit, px_catalog.active)
             is distinct from (excluded.name, excluded.oem, excluded.brand, excluded.cat, excluded.unit, true)
     returning (xmax = 0) as inserted`, [col(0), col(1), col(2), col(3), col(4), col(5)]);
  const added = res.rows.filter(r => r.inserted).length;
  const updated = res.rows.length - added;
  return { added, updated, same: list.length - res.rows.length, skipped: skipped + (rows.length - skipped - list.length) };
}

// Shows or hides one code for the shops.
export async function setCatalogActive(db: Db, code: unknown, active: unknown): Promise<{ changed: number }> {
  forgetCatalogHead();
  const r = await db.query('update px_catalog set active = $2, updated_at = now() where lower(code) = lower($1) and active <> $2', [text(code, 60), active === true]);
  return { changed: r.rowCount ?? 0 };
}
