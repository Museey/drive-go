// The server's own record of every change (change_log: who, the value before and after; server/lib/storage.ts
// writeMain), read straight from the database for the shop the page is signed in to. Only for TARGET=new scenarios.
import pg from 'pg';
import type { Page } from '@playwright/test';

let pool: pg.Pool | undefined;
const owner = () => (pool ??= new pg.Pool({ connectionString: process.env.DRIVEGO_OWNER_DB, max: 2 }));
const codeOf = (page: Page) => decodeURIComponent(new URL(page.url()).pathname.split('/')[1]);

export interface Change { unit: string; key: string; op: string; signedIn: boolean; before: any; after: any }

// The changes of one unit (e.g. 'DB.audit'), oldest first. The tests connect as the database's superuser, so the
// query names the shop.
export async function changesOf(page: Page, unit: string): Promise<Change[]> {
  const { rows } = await owner().query(
    `select l.unit, l.key, l.op, l.user_id is not null as "signedIn", l.before, l.after
       from change_log l join shops s on s.id = l.shop_id
      where s.code = $1 and l.unit = $2 order by l.id`, [codeOf(page), unit]);
  return rows;
}

// Part of a scenario's starting data: an employee's rights, written into the shop's data before anyone signs in
// (the page is open at the sign-in form; the app reads the data when someone signs in).
export async function startRights(page: Page, code: string, change: (perms: any) => void): Promise<void> {
  const { rows } = await owner().query(
    `select r.shop_id, r.branch_id, r.key, r.data from records r join shops s on s.id = r.shop_id
      where s.code = $1 and r.unit = 'DB.emp' and r.data->>'code' = $2`, [codeOf(page), code]);
  if (rows.length !== 1) throw new Error(`employee ${code}: ${rows.length} records`);
  const data = rows[0].data;
  data.perms = data.perms || {};
  change(data.perms);
  await owner().query("update records set data = $5::json where shop_id = $1 and branch_id = $2 and unit = 'DB.emp' and key = $3 and $4 = $4",
    [rows[0].shop_id, rows[0].branch_id, rows[0].key, code, JSON.stringify(data)]);
}
