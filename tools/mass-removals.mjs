// Staff tool (read only): the saves that removed several documents or master records at once, from the change log
// (table change_log), newest first — to tell whether a shop lost data (2026-12-01: a start-up while the server was slow
// saved the empty start-up data over the shop's; the server refuses such a save only above 20 documents, so a shop with
// fewer lost them; frontend/CHANGES.md 185). Prints the shop, when, who and how many rows of each kind; no content.
// Under each save: who saved it (owner/emp/fr), the safety copy made just before (a wipe, restore, import or sample
// data makes one: "…-wipe", "…-restore" = on purpose; "none" = not through those buttons), the audit entries it wrote,
// and how many of the removed rows are there again now.
//
//   node tools/mass-removals.mjs [--days 60] [--shop CODE] [--min 3]
//        --min: at least this many documents and master records removed in one save
//   (MIGRATE_DATABASE_URL or --db: the database owner)
//
// What was removed is still in change_log (its "before"); bring it back from the backup point of the day before
// (menu 10, restore), or ask Claude to put the rows back from the log.
import pg from 'pg';
import { parseArgs } from 'node:util';
import { pgConfig } from '../server/lib/pg-config.ts';

// The documents and master records a shop would lose (server/lib/whole-data.ts KEPT), and the chart of accounts.
const UNITS = ['stock', 'cust', 'vendors', 'purchases', 'quotes', 'receipts', 'emp', 'expenses', 'assets', 'capital', 'claims',
  'invoices', 'issues', 'stockCounts', 'billings', 'stockCuts', 'branches', 'custClaims', 'transfers', 'creditNotes', 'payroll', 'coa']
  .map(u => `DB.${u}`);

const { values: o } = parseArgs({ options: { db: { type: 'string' }, days: { type: 'string' }, shop: { type: 'string' }, min: { type: 'string' } } });
const url = o.db || process.env.MIGRATE_DATABASE_URL;
if (!url) { console.error('give the owner database URL: --db URL or MIGRATE_DATABASE_URL'); process.exit(2); }
const days = Number(o.days ?? 60), min = Number(o.min ?? 3);
if (!(days > 0) || !(min > 0)) { console.error('--days and --min: numbers above 0'); process.exit(2); }
const db = new pg.Pool({ ...pgConfig(url), max: 1 });

try {
  // One save writes all its rows in one transaction: the same time (now()), the same person and data key.
  const { rows } = await db.query(
    `select s.code, s.id as shop_id, c.at, c.user_id, c.branch_id, c.store_key, c.unit, count(*)::int as n
       from change_log c join shops s on s.id = c.shop_id
      where c.op = 'delete' and c.unit = any($1) and c.at > now() - make_interval(days => $2) and ($3::text is null or s.code = $3)
      group by s.code, s.id, c.at, c.user_id, c.branch_id, c.store_key, c.unit`, [UNITS, days, o.shop ?? null]);
  const saves = new Map();
  for (const r of rows) {
    const id = [r.code, r.at.toISOString(), r.user_id, r.branch_id, r.store_key].join(' ');
    const s = saves.get(id) ?? { ...r, total: 0, units: [] };
    s.total += r.n; s.units.push(`${r.unit.slice(3)} ${r.n}`);
    saves.set(id, s);
  }
  const found = [...saves.values()].filter(s => s.total >= min).sort((a, b) => b.at - a.at);
  for (const s of found) {
    const th = s.at.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', hour12: false });
    console.log(`${s.code.padEnd(16)} ${th}  ${s.store_key}${s.branch_id ? ` (${s.branch_id})` : ''}  user ${s.user_id ?? '-'}  removed ${s.total}: ${s.units.sort().join(', ')}`);
    // On purpose or not: who saved, whether a safety copy was made just before (a wipe, restore, import or sample data
    // makes one, KEY.bak.safety-<time>-<kind>), what the audit log says the save did, and how much of it is back now.
    const at = [s.shop_id, s.branch_id, s.at, s.store_key];
    const who = (await db.query('select kind from users where id = $1', [s.user_id])).rows[0]?.kind ?? '-';
    const copy = (await db.query(
      `select key from backups where shop_id = $1 and branch_id = $2 and key like $4 || '.bak.safety-%'
          and created_at between $3::timestamptz - interval '15 minutes' and $3::timestamptz + interval '1 minute' order by created_at`, at)).rows
      .map(r => r.key.replace(/^.*\.bak\.safety-/, ''));
    const audit = (await db.query(
      `select coalesce(after->>'kind', '') || ' ' || coalesce(after->>'act', '') as what from change_log
        where shop_id = $1 and branch_id = $2 and at = $3 and store_key = $4 and unit = 'DB.audit' and op = 'insert'`, at)).rows.map(r => r.what.trim());
    const back = (await db.query(
      `select count(*)::int as n from change_log c join records r
          on r.shop_id = c.shop_id and r.branch_id = c.branch_id and r.unit = c.unit and r.key = c.key
        where c.shop_id = $1 and c.branch_id = $2 and c.at = $3 and c.store_key = $4 and c.op = 'delete' and c.unit = any($5)`, [...at, UNITS])).rows[0].n;
    console.log(`  saved by ${who} · safety copy just before: ${copy.length ? copy.join(', ') : 'none'}` +
      ` · audit: ${audit.length ? audit.join(', ') : 'nothing'} · back now: ${back} of ${s.total}`);
  }
  console.log(`${found.length} save(s) that removed ${min} or more documents or master records in the last ${days} day(s)`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
