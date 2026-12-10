// Staff tool (read only unless --fix --yes): franchise requests whose stored data still carries HQ's unit cost where the
// franchisee reads it — left by the shipping code before 2026-12-07 (docs/NOTES.md "บั๊กชุดแฟรนไชส์ของทีม (2026-12-07)"
// item 3; the rules are in server/lib/hq-cost-residue.ts). One line per request: shop, request number, branch, status,
// fields, why. Prints no amounts, nothing personal.
//
//   node tools/hq-cost-residue.mjs [--shop CODE]
//   node tools/hq-cost-residue.mjs --shop CODE --fix --yes     removes those fields (only when the owner said so)
//   (MIGRATE_DATABASE_URL or --db: the database owner)
//
// Exit: 0 nothing found · 3 found (or, with --fix, some left for the owner to decide) · 1 error · 2 wrong use
// --fix leaves the shipped lines of requests the branch has not received yet: the branch receives at that cost, so
// removing it changes the cost of its stock (an accounting question for the owner, CLAUDE.md rule 4).
import pg from 'pg';
import { parseArgs } from 'node:util';
import { pgConfig } from '../server/lib/pg-config.ts';
import { fixResidue, scanResidue } from '../server/lib/hq-cost-residue.ts';

const WHY = {
  'no-price': 'ราคาที่สาขารับไม่ถูกใส่ (ทุนของ HQ)',
  'company-branch': 'จัดส่งตอนเป็นสาขาของบริษัท (ทุนของ HQ)',
  'not-shipped-line': 'บรรทัดที่ไม่ได้จัดส่งยังมีทุนของ HQ',
  'hq-cost': 'ตรงกับทุนของ HQ ในบันทึกการจัดส่ง',
};
const STATUS = { pending: 'รออนุมัติ', shipped: 'จัดส่งแล้ว ยังไม่รับ', received: 'รับแล้ว', rejected: 'ปฏิเสธ' };

let o;
try {
  ({ values: o } = parseArgs({ options: { db: { type: 'string' }, shop: { type: 'string' }, fix: { type: 'boolean' }, yes: { type: 'boolean' } } }));
} catch (e) { console.error(e.message); process.exit(2); }
if (o.fix && !o.yes) { console.error('--fix แก้ข้อมูลของร้าน: ต้องใส่ --fix --yes และทำเมื่อเจ้าของโปรเจกต์สั่งล้างแล้วเท่านั้น (ดูผลด้วยคำสั่งที่ไม่มี --fix ก่อน)'); process.exit(2); }
if (o.yes && !o.fix) { console.error('--yes ใช้คู่กับ --fix เท่านั้น'); process.exit(2); }
if (o.fix && !o.shop) { console.error('--fix ทำทีละร้าน: ใส่ --shop รหัสร้าน'); process.exit(2); }
const url = o.db || process.env.MIGRATE_DATABASE_URL;
if (!url) { console.error('give the owner database URL: --db URL or MIGRATE_DATABASE_URL'); process.exit(2); }
const db = new pg.Pool({ ...pgConfig(url), max: 1 });

const line = (code, f, fields = f.fields) =>
  `${code.padEnd(16)} ${f.no}  สาขา ${f.branch} · ${STATUS[f.status] ?? f.status}  ${fields.join(', ')}  — ${f.why.map(w => WHY[w]).join(' · ')}`;

try {
  const shops = await scanResidue(db, { shop: o.shop });
  if (o.shop && !shops.length) { console.error(`ไม่พบร้านแฟรนไชส์รหัส ${o.shop}`); process.exitCode = 2; }
  else if (!o.fix) {
    let reqs = 0, fields = 0, found = 0;
    for (const s of shops) {
      for (const f of s.findings) console.log(line(s.code, f));
      if (s.findings.length) {
        found++; reqs += s.findings.length; const n = s.findings.reduce((a, f) => a + f.fields.length, 0); fields += n;
        console.log(`${s.code.padEnd(16)} รวม ${s.findings.length} ใบเบิก ${n} ช่อง`);
      }
      if (s.hqStockCosts) console.log(`${s.code.padEnd(16)} (ข้อมูล) สำเนาคลังกลางมีทุน ${s.hqStockCosts} รายการ — server ไม่ส่งให้บัญชีสาขาอยู่แล้ว ไม่นับ`);
    }
    console.log(`ตรวจร้านแฟรนไชส์ ${shops.length} ร้าน · พบทุนของ HQ ที่แฟรนไชซีอ่านได้ ${reqs} ใบเบิก ${fields} ช่อง ใน ${found} ร้าน`);
    if (reqs) process.exitCode = 3;
  } else {
    const s = shops[0];
    const { fixed, left } = await fixResidue(db, s.shopId);
    for (const f of fixed) console.log(`ล้างแล้ว  ${line(s.code, f, f.fixable)}`);
    for (const f of left) console.log(`ยังไม่ล้าง ${line(s.code, f, f.fields.filter(x => !f.fixable.includes(x)))}  (สาขายังไม่รับของ: รับที่ทุนนี้ ต้องถามเจ้าของโปรเจกต์)`);
    console.log(`${s.code}: ล้าง ${fixed.reduce((a, f) => a + f.fixable.length, 0)} ช่องใน ${fixed.length} ใบเบิก · เหลือ ${left.length} ใบเบิก`);
    if (left.length) process.exitCode = 3;
  }
} catch (e) {
  console.error(e.message.replace(url, '…'));
  process.exitCode = 1;
} finally {
  await db.end();
}
