import { test, expect } from '../support/test';
import { signOut, hqAddsProduct, hqMakesFranchisee, branchAsks, hqShips, sharedRowsSent } from '../support/franchise-flow';

test.use({ dataset: 'franchise-trial' });

// New behaviour (owner 2026-12-07: the franchise suite's bugs fixed first; docs/NOTES.md "บั๊กชุดแฟรนไชส์ของทีม",
// item 1): goods for a franchisee leave HQ only on HQ's sale. HQ's only lot of the product is past its expiry date,
// so the sale asks whether to cut it; HQ answers no. Before the fix the request was shipped all the same, as a
// transfer at the price with the margin: stock cut, no sale, no receivable, no word to the user. Now the request
// still waits, HQ's stock, register of customers and the central stock's copy are as before, nothing was sent to the
// chain's shared data as shipped, and the user is told why. Pressing again and confirming ships it with its sale.
test('S601 ระบบใหม่ (แฟรนไชซี): HQ กดจัดส่งให้แฟรนไชซีแต่ไม่ยืนยันตัดล็อตที่หมดอายุ ใบขายไม่ถูกออก ใบเบิกยังรออนุมัติ สต็อกและข้อมูลกลางไม่เปลี่ยน ระบบบอกเหตุผล กดใหม่แล้วยืนยันจึงจัดส่งพร้อมใบขาย', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  await hqAddsProduct(app, page, 'EV-140', 'สายไฟแรงสูง EV (เมตร)', '1250', '100');

  // The product has an expiry date, and its only lot ran out on 30/09/2569.
  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  await page.getByPlaceholder('พิมพ์คำค้น: รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์').fill('EV-140');
  await page.keyboard.press('Enter');
  await page.getByText('EV-140', { exact: true }).filter({ visible: true }).click();
  await page.getByText('สินค้านี้มีวันหมดอายุ').click();
  await page.getByLabel('อายุสินค้า (เดือน)').fill('24');
  await page.locator('#mStock').getByRole('button', { name: 'บันทึก', exact: true }).last().click();
  await page.getByText('EV-140', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'ดูล็อต / วันหมดอายุ' }).click();
  const lots = page.locator('#mLots');
  await lots.getByRole('button', { name: /^แก้ไขล็อต/ }).click();
  await page.locator('#mLotEdit').getByLabel('วันหมดอายุ').fill('2026-09-30');
  await page.locator('#mLotEdit').getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(lots.getByText('30/09/2569').first()).toBeVisible();
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).last().click();
  await page.locator('#mStock').getByRole('button', { name: 'ปิด', exact: true }).filter({ hasText: 'ปิด' }).click();
  await app.settle();

  await hqMakesFranchisee(app, page, 'B002', 'บริษัท บางนา อีวี จำกัด', '0105556000012');
  await signOut(page);
  await app.login('b002', '1234');
  await branchAsks(page, 'EV-140', 'สายไฟแรงสูง EV (เมตร)', '10', 'REQ-6910-0001');
  await signOut(page);

  await app.login('hq', '1234');
  await app.settle();
  const before = await app.state();
  const sent = sharedRowsSent(page);
  const hqReq = await hqShips(page, 'REQ-6910-0001');
  const expired = page.getByRole('heading', { name: 'มีสินค้าที่หมดอายุแล้ว', exact: true });
  await expect(expired).toBeVisible();
  await page.getByRole('button', { name: 'ยังไม่ตัด', exact: true }).click();
  await expect(page.getByText('ยังไม่ได้จัดส่งใบเบิก REQ-6910-0001 — ส่งให้แฟรนไชซีต้องออกเอกสารขายของ HQ และยังออกไม่ได้', { exact: true })).toBeVisible();
  await expect(hqReq).toContainText('รอ HQ อนุมัติ');
  await expect(hqReq.getByRole('button', { name: 'ตรวจ / อนุมัติ' })).toBeVisible();
  await app.settle();
  const after = await app.state();
  // nothing half-done: the request, the copy of the central stock, HQ's stock, moves, lots, sales, customers, terms
  expect(after.FR.reqs).toEqual(before.FR.reqs);
  expect(after.FR.hqStock).toEqual(before.FR.hqStock);
  for (const k of ['stock', 'moves', 'fifo', 'stockCuts', 'receipts', 'cust', 'dgHqShip', 'dgHqRate']) expect(after.DB[k], `HQ's DB.${k}`).toEqual(before.DB[k]);
  expect(after.FR.reqs[0]).toMatchObject({ status: 'pending', items: [{ code: 'EV-140', apQty: 10 }] });
  expect(after.FR.reqs[0]).not.toHaveProperty('docNo');
  expect(after.FR.reqs[0].items[0]).not.toHaveProperty('cost');
  // and the branches' browsers were never told it was shipped, nor HQ's cost
  expect(sent.filter(r => r.unit === 'FR.reqs' && r.data.status !== 'pending')).toEqual([]);
  expect(JSON.stringify(sent)).not.toContain('1250');

  // HQ presses again and confirms cutting the expired lot: shipped, with its sale.
  await hqShips(page, 'REQ-6910-0001');
  await expect(expired).toBeVisible();
  await page.getByRole('button', { name: 'ยืนยันตัดสต็อก', exact: true }).click();
  await expect(page.getByText('ออกเอกสารขาย HQ-SA261000001 ให้ บริษัท บางนา อีวี จำกัด แล้ว (ขายเชื่อ 30 วัน)', { exact: true })).toBeVisible();
  await expect(hqReq).toContainText('HQ จัดส่งแล้ว — รอสาขายืนยันรับ');
  await app.settle();
  const shipped = await app.state();
  const item = shipped.DB.stock.find((s: any) => s.code === 'EV-140');
  expect(item).toMatchObject({ qty: 90 });
  expect(shipped.DB.stockCuts.map((c: any) => ({ no: c.no, ref: c.ref, total: c.total, cancelled: c.cancelled })))
    .toEqual([{ no: 'HQ-SA261000001', ref: 'REQ-6910-0001', total: 13750, cancelled: false }]);
  expect(shipped.DB.moves.filter((m: any) => m.stockId === item.id && m.type === 'out').map((m: any) => ({ qty: m.qty, refNo: m.refNo })))
    .toEqual([{ qty: -10, refNo: 'HQ-SA261000001' }]);
  expect(shipped.DB.cust.filter((c: any) => c.company === 'บริษัท บางนา อีวี จำกัด')).toHaveLength(1);
  expect(shipped.FR.reqs[0]).toMatchObject({ status: 'shipped', hqCut: true, docNo: 'HQ-SA261000001', kind: 'fr', amount: 13750, items: [{ cost: 1375 }] });
  expect(shipped.FR.hqStock.find((h: any) => h.code === 'EV-140')).toMatchObject({ qty: 90 });
});
