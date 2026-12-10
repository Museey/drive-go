import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

test.use({ dataset: 'franchise-trial' });

// Replaces S163 in the new system (tests/intentional-changes.json; owner 2026-12-05 rounds 20-21, TEAM-CHANGES.md 5.16
// HQSTOCK v1; owner 2026-12-05 "เขียนเลย"): the central stock is HQ's own stock register (menu 07), so HQ's unit cost
// is the cost of the product in that register (the table at the franchise centre is read-only). A product without
// a cost cannot be shipped. Shipping writes the cost on the request's lines and cuts HQ's stock (stock move, FIFO);
// the branch (a branch of the company) receives each line at that cost — a product new to it too, without being asked.
// A cost typed into the product's form after the product already has its opening quantity: S564.
async function signOut(page: Page) {
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
}

test('S563 ระบบใหม่ (S163 · คลังกลาง = ทะเบียนสินค้าของ HQ): สินค้าในทะเบียน HQ ที่ยังไม่มีทุนจัดส่งไม่ได้ สินค้าที่มีทุนจัดส่งแล้วใบเบิกบันทึกทุนและสต๊อก HQ ลด สาขารับสินค้าใหม่เข้าที่ทุนของ HQ โดยไม่ถูกถามทุน', async ({ app, page }) => {
  test.slow();
  // HQ's register (menu 07): 100 metres of a cable at 1,250.00 a metre, and 50 plugs whose cost is not known yet.
  await app.loginAsOwner();
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  for (const [code, name, cost, qty] of [['EV-140', 'สายไฟแรงสูง EV (เมตร)', '1250', '100'], ['EV-150', 'หัวชาร์จ EV Type 2', '', '50']]) {
    await page.getByRole('tab', { name: '+ เพิ่มสินค้า' }).click();
    await page.getByRole('button', { name: '+ เพิ่มอะไหล่' }).filter({ visible: true }).click();
    await page.getByLabel('รหัสสินค้าของอู่ *').filter({ visible: true }).fill(code);
    await page.getByLabel('ชื่อสินค้า *').filter({ visible: true }).fill(name);
    if (cost) await page.getByRole('spinbutton', { name: 'ราคาซื้อ (ต้นทุน)' }).filter({ visible: true }).fill(cost);
    await page.getByLabel('ปริมาณคงคลัง').filter({ visible: true }).fill(qty);
    await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
    await expect.poll(async () => ((await app.state()) as any).DB.stock.some((s: any) => s.code === code)).toBe(true);
  }
  await app.settle();
  await signOut(page);

  // B001 asks for 10 metres of the cable, and in a second request for 5 plugs.
  await app.login('b001', '1234');
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  const ask = async (code_: string, name_: string, qty_: string, no: string) => {
    await page.getByRole('button', { name: '+ เพิ่มบรรทัดเอง' }).click();
    const line = page.getByRole('table').filter({ hasText: 'จำนวนขอเบิก' }).getByRole('row').nth(1);
    const code = line.getByRole('combobox');
    await code.fill(code_); await code.press('Tab');
    const name = line.getByRole('textbox').first();
    await name.fill(name_); await name.press('Tab');
    const qty = line.getByRole('spinbutton');
    await qty.fill(qty_); await qty.press('Tab');
    await page.getByRole('button', { name: '📨 ส่งใบขอเบิกไป HQ' }).click();
    await expect(page.getByRole('row').filter({ hasText: no })).toContainText('รอ HQ อนุมัติ');
  };
  await ask('EV-140', 'สายไฟแรงสูง EV (เมตร)', '10', 'REQ-6910-0001');
  await ask('EV-150', 'หัวชาร์จ EV Type 2', '5', 'REQ-6910-0002');
  const myReq = page.getByRole('row').filter({ hasText: 'REQ-6910-0001' });
  // the copy of the central stock the branch reads has no cost of HQ's
  expect(((await app.state()) as any).FR.hqStock.find((h: any) => h.code === 'EV-140').cost ?? 0).toBe(0);
  await signOut(page);

  await app.login('hq', '1234');
  await page.getByRole('button', { name: /📦 ใบขอเบิกจากสาขา/ }).click();
  const hqReq = page.getByRole('row').filter({ hasText: 'REQ-6910-0001' });
  const noCost = page.getByRole('row').filter({ hasText: 'REQ-6910-0002' });
  const ship = async (row: typeof hqReq) => {
    await row.getByRole('button', { name: 'ตรวจ / อนุมัติ' }).click();
    await page.getByRole('button', { name: '✔ อนุมัติและจัดส่ง (ตัดคลัง HQ)' }).click();
  };
  // HQ cannot ship the plugs before its register has their cost: nothing is cut, the request waits.
  await ship(noCost);
  // the message is on the screen now (2026-12-07: was toBeAttached, which a message left over in the page also passes)
  await expect(page.getByText('สินค้า 1 รายการยังไม่มีทุนต่อหน่วย (EV-150) — ใส่ทุนที่ทะเบียนสินค้าของ HQ (เมนู 07) ก่อนจัดส่ง', { exact: true })).toBeVisible();
  // the request window stays open on the refused request, its button still there
  await expect(page.getByText('ใบขอเบิก REQ-6910-0002 — B001 · สาขาหลัก รังสิต')).toBeVisible();
  await expect(page.getByRole('button', { name: '✔ อนุมัติและจัดส่ง (ตัดคลัง HQ)' })).toBeVisible();
  await page.getByRole('button', { name: '✕ ปิด' }).click();
  await expect(noCost).toContainText('รอ HQ อนุมัติ');
  await app.settle();
  const refused = (await app.state()) as any;
  expect(refused.DB.stock.find((s: any) => s.code === 'EV-150')).toMatchObject({ qty: 50 });
  expect(refused.FR.reqs.find((r: any) => r.no === 'REQ-6910-0002')).toMatchObject({ status: 'pending' });
  expect(refused.DB.dgHqShip?.['REQ-6910-0002']).toBeUndefined();

  // HQ ships the cable: the line carries HQ's cost and HQ's stock is cut.
  await ship(hqReq);
  await expect(page.getByText('🚚 จัดส่งใบเบิก REQ-6910-0001 แล้ว — รอสาขากดยืนยันรับของเข้าสต๊อก', { exact: true })).toBeVisible();
  await expect(hqReq).toContainText('HQ จัดส่งแล้ว — รอสาขายืนยันรับ');
  await expect(page.getByText('ใบขอเบิก REQ-6910-0001 — B001 · สาขาหลัก รังสิต')).toBeHidden();
  await app.settle();
  const hq = (await app.state()) as any;
  // a branch of the company: an internal transfer, no sale document and no customer for it
  expect(hq.DB.stockCuts ?? []).toEqual([]);
  expect(hq.DB.cust).toEqual([]);
  expect(hq.FR.reqs.find((r: any) => r.no === 'REQ-6910-0001')).not.toHaveProperty('docNo');
  expect(hq.FR.reqs.find((r: any) => r.no === 'REQ-6910-0001')).toMatchObject({ status: 'shipped', costed: true, hqCut: true, kind: 'own',
    items: [{ code: 'EV-140', qty: 10, apQty: 10, cost: 1250 }] });
  const hqItem = hq.DB.stock.find((s: any) => s.code === 'EV-140');
  expect(hqItem).toMatchObject({ qty: 90, cost: 1250 });
  expect(hq.DB.moves.filter((m: any) => m.stockId === hqItem.id).map((m: any) => ({ type: m.type, qty: m.qty, ref: m.ref, refNo: m.refNo })))
    .toEqual([{ type: 'in', qty: 100, ref: expect.any(String), refNo: expect.anything() },
      { type: 'out', qty: -10, ref: 'จัดส่งให้สาขา B001 (ใบเบิกแฟรนไชส์)', refNo: 'REQ-6910-0001' }]);
  expect(hq.DB.fifo.allocs.filter((a: any) => a.stockId === hqItem.id).map((a: any) => ({ qty: a.qty, cost: a.cost, refNo: a.refNo })))
    .toEqual([{ qty: 10, cost: 1250, refNo: 'REQ-6910-0001' }]);
  expect(hq.DB.dgHqShip['REQ-6910-0001']).toMatchObject({ kind: 'own', markup: 0, items: [{ code: 'EV-140', hqCost: 1250, price: 1250, qty: 10 }] });
  expect(hq.FR.hqStock.find((h: any) => h.code === 'EV-140')).toMatchObject({ qty: 90 });
  expect(hq.FR.hqStock.find((h: any) => h.code === 'EV-140')).not.toHaveProperty('cost');
  await signOut(page);

  // B001 receives the new item at HQ's cost: no question about it.
  await app.login('b001', '1234');
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  const before = (await app.state()).DB;
  expect(before.stock.some((s: any) => s.code === 'EV-140')).toBe(false);
  await myReq.getByRole('button', { name: '✔ ยืนยันรับของเข้าสต๊อก' }).click();
  await page.getByRole('button', { name: 'รับของเข้าสต๊อก', exact: true }).click();
  await expect(myReq).toContainText('รับของเข้าสต๊อกแล้ว');
  await expect(page.getByText('ทุนของสินค้าใหม่', { exact: true })).toBeHidden();
  await app.settle();
  const after = (await app.state()).DB;
  const item = after.stock.find((s: any) => s.code === 'EV-140');
  expect(item).toMatchObject({ name: 'สายไฟแรงสูง EV (เมตร)', qty: 10, cost: 1250 });
  expect(after.fifo.lots.filter((l: any) => l.stockId === item.id).map((l: any) => ({ qty: l.qty, left: l.left, cost: l.cost, refNo: l.refNo })))
    .toEqual([{ qty: 10, left: 10, cost: 1250, refNo: 'REQ-6910-0001' }]);
  expect(after.moves.filter((m: any) => m.stockId === item.id).map((m: any) => ({ type: m.type, qty: m.qty, cost: m.cost, refNo: m.refNo })))
    .toEqual([{ type: 'in', qty: 10, cost: 1250, refNo: 'REQ-6910-0001' }]);
  expect(after.stock.some((s: any) => s.code === 'EV-150')).toBe(false);
});
