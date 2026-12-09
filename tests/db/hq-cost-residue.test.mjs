// HQ's unit cost left in old franchise requests (tools/hq-cost-residue.mjs, server/lib/hq-cost-residue.ts; docs/NOTES.md
// "บั๊กชุดแฟรนไชส์ของทีม (2026-12-07)" item 3): a chain whose requests were saved by the shipping code before the fix,
// in the shapes that code left, and a chain saved by the fixed code. The tool finds exactly what the franchisee reads,
// changes nothing, and --fix (only with --yes, one shop) removes those fields, leaving the requests not received yet.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { startTempPostgres } from '../../tools/pg-temp.mjs';
import { migrate } from '../../server/db/migrate.ts';
import { withShop } from '../../server/lib/db.ts';
import { createShop, readFixture } from '../../server/lib/seed.ts';
import { readMain } from '../../server/lib/storage.ts';
import { masksFor } from '../../server/lib/visibility.ts';

let db, ownerPool, dirty, clean;

const line = (code, qty, apQty, cost, extra = {}) => ({ code, name: code, unit: 'ชิ้น', qty, apQty, ...(cost === undefined ? {} : { cost }), ...extra });
const req = (id, no, branchId, status, items, more = {}) => ({ id, no, branchId, date: '2026-12-01', status, items, log: [], note: '', ...more });

// A chain as the old code left it: B002 is a franchisee (10% margin), B001 a company branch.
function oldChain(store) {
  const fr = JSON.parse(store['franchise.v22']);
  fr.branches = fr.branches.map(b => (b.code === 'B002' ? { ...b, kind: 'fr', legal: 'บริษัท บางนา อีวี จำกัด' } : b));
  fr.hqStock = [{ id: 'h1', code: 'EV-140', name: 'สายไฟ', unit: 'ชิ้น', qty: 80, cost: 1250 }, { id: 'h2', code: 'EV-150', name: 'ปลั๊ก', unit: 'ชิ้น', qty: 5 }];
  fr.reqs = [
    // shipped and received, the price never put on (the tab closed after the first save): HQ's cost on the line, no kind
    req('r1', 'REQ-6912-0001', 'B002', 'received', [line('EV-140', 10, 10, 1250)], { costed: true, hqCut: true }),
    // the same, not received yet: the franchisee will receive at this cost
    req('r2', 'REQ-6912-0002', 'B002', 'shipped', [line('EV-140', 5, 5, 1250)], { costed: true, hqCut: true }),
    // priced (kind fr): its shipped line carries the price, the line not shipped kept HQ's cost (before round 27)
    req('r3', 'REQ-6912-0003', 'B002', 'received', [line('EV-140', 10, 10, 1375), line('EV-150', 2, 0, 800)], { costed: true, kind: 'fr', amount: 13750, docNo: 'HQ-SA261200001' }),
    // a company branch receives at HQ's cost: not a finding
    req('r4', 'REQ-6912-0004', 'B001', 'received', [line('EV-140', 4, 4, 1250)], { costed: true, kind: 'own' }),
    // shipped while B002 was a company branch, which became a franchisee later
    req('r5', 'REQ-6912-0005', 'B002', 'received', [line('EV-140', 3, 3, 900)], { costed: true, kind: 'own' }),
    // waiting: no cost at all
    req('r6', 'REQ-6912-0006', 'B002', 'pending', [line('EV-140', 1, 1)]),
  ];
  store['franchise.v22'] = JSON.stringify(fr);
  store['garage.v22::HQ'] = JSON.stringify({ dgHqShip: {
    'REQ-6912-0003': { branchId: 'B002', kind: 'fr', markup: 10, date: '2026-12-01', saleNo: 'HQ-SA261200001', items: [{ code: 'EV-140', qty: 10, hqCost: 1250, price: 1375 }] },
    'REQ-6912-0004': { branchId: 'B001', kind: 'own', markup: 0, date: '2026-12-01', items: [{ code: 'EV-140', qty: 4, hqCost: 1250, price: 1250 }] } } });
}

// A chain shipped by the fixed code (S600's end): the price on the line and the amount, HQ's cost in HQ's own data only.
function newChain(store) {
  const fr = JSON.parse(store['franchise.v22']);
  fr.branches = fr.branches.map(b => (b.code === 'B002' ? { ...b, kind: 'fr' } : b));
  fr.hqStock = [{ id: 'h1', code: 'EV-140', name: 'สายไฟ', unit: 'ชิ้น', qty: 90 }];
  fr.reqs = [req('r1', 'REQ-6910-0001', 'B002', 'shipped', [line('EV-140', 10, 10, 1375)], { costed: true, hqCut: true, docNo: 'HQ-SA261000001', kind: 'fr', amount: 13750 })];
  store['franchise.v22'] = JSON.stringify(fr);
  store['garage.v22::HQ'] = JSON.stringify({ dgHqShip: { 'REQ-6910-0001': { branchId: 'B002', kind: 'fr', markup: 10, date: '2026-10-13', saleNo: 'HQ-SA261000001', items: [{ code: 'EV-140', qty: 10, hqCost: 1250, price: 1375 }] } } });
}

const shopData = change => { const d = readFixture(new URL('../fixtures/franchise-trial.json', import.meta.url)); change(d.store); return d; };
const tool = (...args) => spawnSync(process.execPath, ['tools/hq-cost-residue.mjs', ...args],
  { encoding: 'utf8', env: { ...process.env, MIGRATE_DATABASE_URL: db.url, DATABASE_CA_CERT: '' } });
const reqsOf = async shopId => Object.fromEntries((await ownerPool.query(
  "select key, data::text as data, version from records where shop_id = $1 and branch_id = '' and unit = 'FR.reqs'", [shopId])).rows.map(r => [r.key, { ...JSON.parse(r.data), _v: r.version }]));
const counts = async () => (await ownerPool.query(
  'select (select count(*) from change_log)::int as changes, (select count(*) from write_log)::int as saves, (select coalesce(sum(version), 0) from records)::int as versions')).rows[0];
// what the franchisee's own session reads of its requests (branch B002, a branch head who sees costs)
const franchiseeReads = async shopId => withShop(ownerPool, shopId, 'B002', async c =>
  JSON.parse((await readMain(c, '', 'franchise.v22', {}, masksFor({ owner: true, pay: true, cost: true, self: '', branch: 'B002' }))).json).reqs);

before(async () => {
  db = await startTempPostgres();
  await migrate(db.url);
  ownerPool = new pg.Pool({ connectionString: db.url });
  dirty = await createShop(ownerPool, { code: 'fr-dirty', pkg: 'franchise', data: shopData(oldChain) });
  clean = await createShop(ownerPool, { code: 'fr-clean', pkg: 'franchise', data: shopData(newChain) });
  await createShop(ownerPool, { code: 'biz-x', pkg: 'biz', data: readFixture(new URL('../fixtures/biz-trial.json', import.meta.url)) });
});
after(async () => {
  await ownerPool?.end();
  await db?.stop();
});

describe('ทุนของ HQ ที่ค้างในใบเบิกเก่าของแฟรนไชส์', () => {
  test('ที่ตรวจเจอคือสิ่งที่แฟรนไชซีอ่านได้จริง', async () => {
    const mine = await franchiseeReads(dirty.shopId);
    const by = no => mine.find(r => r.no === no);
    assert.equal(by('REQ-6912-0001').items[0].cost, 1250);
    assert.equal(by('REQ-6912-0002').items[0].cost, 1250);
    assert.equal(by('REQ-6912-0003').items[1].cost, 800);
    assert.equal(by('REQ-6912-0005').items[0].cost, 900);
    assert.equal(by('REQ-6912-0004').items[0].cost, null, "another branch's request: hidden by the server");
    const clean_ = await franchiseeReads(clean.shopId);
    assert.equal(clean_[0].items[0].cost, 1375);
  });

  test('ตรวจทุกร้านแฟรนไชส์: บอกร้าน เลขที่ใบเบิก ช่อง และจำนวน ไม่แสดงตัวเลข ไม่แก้อะไร', async () => {
    const was = await counts(), reqs = await reqsOf(dirty.shopId);
    const r = tool();
    assert.equal(r.status, 3, r.stderr);
    const out = r.stdout;
    assert.match(out, /^fr-dirty +REQ-6912-0001 +สาขา B002 · รับแล้ว +items\[0\]\.cost +— ราคาที่สาขารับไม่ถูกใส่ \(ทุนของ HQ\)$/m);
    assert.match(out, /^fr-dirty +REQ-6912-0002 +สาขา B002 · จัดส่งแล้ว ยังไม่รับ +items\[0\]\.cost /m);
    assert.match(out, /^fr-dirty +REQ-6912-0003 +สาขา B002 · รับแล้ว +items\[1\]\.cost +— บรรทัดที่ไม่ได้จัดส่งยังมีทุนของ HQ$/m);
    assert.match(out, /^fr-dirty +REQ-6912-0005 +สาขา B002 · รับแล้ว +items\[0\]\.cost +— จัดส่งตอนเป็นสาขาของบริษัท \(ทุนของ HQ\)$/m);
    assert.doesNotMatch(out, /REQ-6912-0004|REQ-6912-0006|REQ-6910-0001|biz-x/);
    assert.match(out, /^fr-dirty +รวม 4 ใบเบิก 4 ช่อง$/m);
    assert.match(out, /^fr-dirty +\(ข้อมูล\) สำเนาคลังกลางมีทุน 1 รายการ/m);
    assert.match(out, /^ตรวจร้านแฟรนไชส์ 2 ร้าน · พบทุนของ HQ ที่แฟรนไชซีอ่านได้ 4 ใบเบิก 4 ช่อง ใน 1 ร้าน$/m);
    assert.doesNotMatch(out, /1250|1375|900|800|postgres(ql)?:\/\//);
    assert.deepEqual(await counts(), was, 'read only');
    assert.deepEqual(await reqsOf(dirty.shopId), reqs);

    const one = tool('--shop', 'fr-clean');
    assert.equal(one.status, 0, one.stderr);
    assert.match(one.stdout, /^ตรวจร้านแฟรนไชส์ 1 ร้าน · พบทุนของ HQ ที่แฟรนไชซีอ่านได้ 0 ใบเบิก 0 ช่อง ใน 0 ร้าน$/m);
    assert.equal(tool('--shop', 'biz-x').status, 2, 'not a franchise shop');
  });

  test('--fix ไม่ทำงานถ้าไม่มี --yes หรือไม่ระบุร้าน', async () => {
    const was = await counts();
    for (const args of [['--fix', '--shop', 'fr-dirty'], ['--fix', '--yes'], ['--yes', '--shop', 'fr-dirty']]) {
      const r = tool(...args);
      assert.equal(r.status, 2, args.join(' '));
    }
    assert.deepEqual(await counts(), was);
  });

  test('--fix --yes ลบเฉพาะช่องที่พบ คงใบที่สาขายังไม่รับ และบันทึกเหมือนการบันทึกของ server', async () => {
    const was = await counts(), old = await reqsOf(dirty.shopId);
    const r = tool('--shop', 'fr-dirty', '--fix', '--yes');
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stdout, /^ล้างแล้ว +fr-dirty +REQ-6912-0001 /m);
    assert.match(r.stdout, /^ยังไม่ล้าง fr-dirty +REQ-6912-0002 .*ต้องถามเจ้าของโปรเจกต์\)$/m);
    assert.match(r.stdout, /^fr-dirty: ล้าง 3 ช่องใน 3 ใบเบิก · เหลือ 1 ใบเบิก$/m);
    const now = await reqsOf(dirty.shopId);
    const strip = ({ _v, ...x }) => x;
    assert.deepEqual(strip(now.r1), { ...strip(old.r1), items: [line('EV-140', 10, 10)] });
    assert.deepEqual(strip(now.r3), { ...strip(old.r3), items: [line('EV-140', 10, 10, 1375), line('EV-150', 2, 0)] });
    assert.deepEqual(strip(now.r5), { ...strip(old.r5), items: [line('EV-140', 3, 3)] });
    assert.deepEqual(Object.keys(now.r1), Object.keys(old.r1), 'other fields and their order kept');
    for (const k of ['r1', 'r3', 'r5']) assert.equal(now[k]._v, old[k]._v + 1);
    for (const k of ['r2', 'r4', 'r6']) assert.deepEqual(now[k], old[k]);
    const after_ = await counts();
    assert.equal(after_.changes, was.changes + 3);
    assert.equal(after_.saves, was.saves + 1);
    const log = (await ownerPool.query("select key, op, user_id, before::text as before from change_log where shop_id = $1 and unit = 'FR.reqs' order by key", [dirty.shopId])).rows;
    assert.deepEqual(log.map(l => [l.key, l.op, l.user_id]), [['r1', 'update', null], ['r3', 'update', null], ['r5', 'update', null]]);
    assert.match(log[0].before, /"cost":1250/, 'the value before stays in the change log (staff only)');

    const again = tool('--shop', 'fr-dirty');
    assert.equal(again.status, 3);
    assert.match(again.stdout, /รวม 1 ใบเบิก 1 ช่อง/);
    assert.deepEqual((await franchiseeReads(dirty.shopId)).find(x => x.no === 'REQ-6912-0001').items[0].cost, undefined);
  });
});
