// HQ's unit cost left in the chain's shared data by the shipping code before 2026-12-07 (docs/NOTES.md "บั๊กชุดแฟรนไชส์
// ของทีม (2026-12-07)", item 3; tools/hq-cost-residue.mjs, docs/STAFF-TOOLS.md). Read by the staff tool, never by the app.
//
// What the old code wrote, from the fix (commit 3019070) and the wrappers it replaced:
//   59-stock-fifo.js   writes HQ's unit cost on the request's lines (items[].cost, flag costed) before the base frHqShip
//                      (04.js) saves the shipped request to franchise.v22 — HQ's cost reached the server first
//   HQKIND (94-dg-ux)  then, in a separate later save, turned a franchisee's line costs into the price it pays
//                      (cost × (1 + margin)), set kind 'fr' and the amount, and dropped the cost of lines not shipped
// A franchisee's request is left with HQ's cost when that second save never happened (the tab closed, an error the old
// wrapper swallowed, a request shipped before the margin existed: kind missing), when it was shipped while the branch was
// still a company branch (kind 'own': company branches receive at HQ's cost, the branch became a franchisee later), or
// on lines not shipped saved before round 27 (apQty 0). A branch session reads every field of its OWN requests
// (server/lib/visibility.ts masks items[].cost and amount of the other branches' only), so these are what a franchisee
// can read. FR.hqStock's cost is hidden from every branch session by the server (masksFor), so it is counted, not a finding.
import type pg from 'pg';
import { withShop } from './db.ts';
import { vkey, writeMain, type Versions } from './storage.ts';

type Rec = Record<string, unknown>;
const isObj = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown) => { const x = parseFloat(String(v)); return Number.isNaN(x) ? 0 : x; };
const code = (v: unknown) => String(v ?? '').trim().toUpperCase();
const round2 = (x: number) => Math.round(x * 100) / 100;

export type Why = 'no-price' | 'company-branch' | 'not-shipped-line' | 'hq-cost';
export interface Finding {
  key: string;          // the request's row (FR.reqs)
  no: string; branch: string; status: string;
  fields: string[];     // 'items[0].cost', 'amount'
  why: Why[];
  // fields --fix may remove: not the shipped lines of a request the branch has not received yet (it receives at that
  // cost: removing it changes the cost of its stock, an accounting question for the owner)
  fixable: string[];
}

// The findings of one chain. reqs: FR.reqs rows (key = row key); branches: FR.branches; ship: HQ's DB.dgHqShip
// (request no -> { items: [{ code, qty, hqCost, price }] }), null when HQ has none.
export function residueOf(reqs: { key: string; data: Rec }[], branches: Rec[], ship: Rec | null): Finding[] {
  const fr = new Set(branches.filter(b => isObj(b) && b.kind === 'fr').map(b => String(b.id)));
  const out: Finding[] = [];
  for (const { key, data: r } of reqs) {
    if (!isObj(r) || !fr.has(String(r.branchId))) continue;
    const rec = ship && isObj(ship[String(r.no)]) ? ship[String(r.no)] as Rec : null;
    const lines = (Array.isArray(rec?.items) ? rec!.items as Rec[] : []).filter(isObj);
    const hqLine = (c: unknown) => lines.find(x => code(x.code) === code(c));
    const priced = r.kind === 'fr', status = String(r.status ?? '');
    const fields: string[] = [], why = new Set<Why>(), fixable: string[] = [];
    (Array.isArray(r.items) ? r.items : []).forEach((i: unknown, n: number) => {
      if (!isObj(i) || !(num(i.cost) > 0)) return;
      let w: Why | null = null;
      if (!priced) w = r.kind === 'own' ? 'company-branch' : 'no-price';
      else if (!(num(i.apQty) > 0)) w = 'not-shipped-line';
      else { const h = hqLine(i.code); if (h && num(h.hqCost) > 0 && num(h.hqCost) !== num(h.price) && num(i.cost) === num(h.hqCost)) w = 'hq-cost'; }
      if (!w) return;
      const f = `items[${n}].cost`;
      fields.push(f); why.add(w);
      if (status !== 'shipped' || !(num(i.apQty) > 0)) fixable.push(f);
    });
    // amount: written only with the price (kind 'fr'); on any other request, or equal to HQ's cost of the shipment, it is HQ's
    if (r.amount != null && num(r.amount) > 0) {
      const atCost = lines.length ? round2(lines.reduce((a, x) => a + num(x.qty) * num(x.hqCost), 0)) : null;
      const atPrice = lines.length ? round2(lines.reduce((a, x) => a + num(x.qty) * num(x.price), 0)) : null;
      if (!priced || (atCost !== null && atCost !== atPrice && round2(num(r.amount)) === atCost)) {
        fields.push('amount'); if (!priced) why.add(r.kind === 'own' ? 'company-branch' : 'no-price'); else why.add('hq-cost');
        if (status !== 'shipped') fixable.push('amount');
      }
    }
    if (fields.length) out.push({ key, no: String(r.no ?? key), branch: String(r.branchId), status, fields, why: [...why], fixable });
  }
  return out;
}

// The request without the given fields (items[n].cost, amount), its other fields and their order as they were.
export function without(r: Rec, fields: string[]): Rec {
  const copy = JSON.parse(JSON.stringify(r)) as Rec;
  for (const f of fields) {
    const m = /^items\[(\d+)\]\.cost$/.exec(f);
    if (m) { const i = (copy.items as Rec[])[Number(m[1])]; if (isObj(i)) delete i.cost; }
    else if (f === 'amount') delete copy.amount;
  }
  return copy;
}

export interface ShopResidue { code: string; shopId: string; findings: Finding[]; hqStockCosts: number }

const rowsOf = async (c: pg.ClientBase, shopId: string, branch: string, unit: string) =>
  (await c.query<{ key: string; data: string; version: number }>(
    'select key, data::text as data, version from records where shop_id = $1 and branch_id = $2 and unit = $3 order by pos', [shopId, branch, unit])).rows;

async function readShop(c: pg.ClientBase, shopId: string) {
  const reqs = await rowsOf(c, shopId, '', 'FR.reqs');
  const branches = (await rowsOf(c, shopId, '', 'FR.branches')).map(r => JSON.parse(r.data) as Rec);
  const hqStockCosts = (await rowsOf(c, shopId, '', 'FR.hqStock')).filter(r => { const d = JSON.parse(r.data); return isObj(d) && d.cost != null && d.cost !== ''; }).length;
  const ship = (await rowsOf(c, shopId, 'HQ', 'DB.dgHqShip'))[0];
  const findings = residueOf(reqs.map(r => ({ key: r.key, data: JSON.parse(r.data) as Rec })), branches, ship ? JSON.parse(ship.data) as Rec : null);
  return { reqs, findings, hqStockCosts };
}

// Run as the database owner (the staff tools): shops are listed directly, each one's rows read within it and by its id
// (Row-Level Security applies to an owner that is not a superuser; a superuser skips it, so every query names the shop).
export async function scanResidue(db: pg.Pool, { shop }: { shop?: string } = {}): Promise<ShopResidue[]> {
  const shops = (await db.query<{ id: string; code: string }>(
    "select id, code from shops where package = 'franchise' and ($1::text is null or code = $1) order by code", [shop ?? null])).rows;
  const out: ShopResidue[] = [];
  for (const s of shops) {
    const r = await withShop(db, s.id, '*', c => readShop(c, s.id));
    out.push({ code: s.code, shopId: s.id, findings: r.findings, hqStockCosts: r.hqStockCosts });
  }
  return out;
}

// Removes the fixable fields of one shop's requests in one save of franchise.v22, as the server writes a save: each row's
// version goes up, change_log keeps the row before and after (user: none), and the shop's open devices hear of it
// (write_log). Returns what was removed and the requests left for the owner to decide.
export async function fixResidue(db: pg.Pool, shopId: string): Promise<{ fixed: Finding[]; left: Finding[] }> {
  return withShop(db, shopId, '*', async c => {
    const { reqs, findings } = await readShop(c, shopId);
    const fixed = findings.filter(f => f.fixable.length), left = findings.filter(f => f.fixable.length < f.fields.length);
    if (!fixed.length) return { fixed, left };
    const base: Versions = {}, upsert: { unit: string; key: string; data: string }[] = [];
    for (const f of fixed) {
      const row = reqs.find(r => r.key === f.key)!;
      base[vkey('FR.reqs', f.key)] = row.version;
      upsert.push({ unit: 'FR.reqs', key: f.key, data: JSON.stringify(without(JSON.parse(row.data) as Rec, f.fixable)) });
    }
    const w = await writeMain(c, '', 'franchise.v22', base, { upsert, remove: [], order: {} }, null);
    if (!w.ok) throw new Error(`changed while fixing: ${w.conflicts.join(', ')}`);
    return { fixed, left };
  });
}
