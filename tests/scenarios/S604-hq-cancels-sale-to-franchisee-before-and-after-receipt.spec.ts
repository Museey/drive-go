import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';
import { signOut, hqAddsProduct, hqMakesFranchisee, branchAsks, hqShips } from '../support/franchise-flow';

test.use({ dataset: 'franchise-trial' });

// New behaviour (owner 2026-12-07: the team's franchise suite is accepted; docs/NOTES.md "บั๊กชุดแฟรนไชส์ของทีม",
// item 6; TEAM-CHANGES.md 5.20 item 4, SELLCANCEL): cancelling the sale HQ issued for a franchisee's request.
// Before the branch has received the goods: the sale is cancelled, the stock is back in HQ's register, nothing is
// owed, and the request waits for HQ again (no sale, no price, nothing for the branch to receive). HQ ships it again
// on a new sale; once the branch has received, cancelling that sale is refused with the reason and nothing changes.
async function openSale(page: Page, no: string) {
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: 'สถานะการกระจายสินค้า' }).click();
  await page.getByRole('link', { name: no, exact: true }).click();
  await expect(page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true })).toBeVisible();
}

test('S604 ระบบใหม่ (แฟรนไชซี): HQ ยกเลิกใบขายที่ออกให้แฟรนไชซี ก่อนสาขารับของ = คืนสต็อก ไม่มีลูกหนี้ ใบเบิกกลับเป็นรออนุมัติ · หลังสาขารับของแล้ว = ยกเลิกไม่ได้ ระบบบอกเหตุผล ไม่มีอะไรเปลี่ยน', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  await hqAddsProduct(app, page, 'EV-140', 'สายไฟแรงสูง EV (เมตร)', '1250', '100');
  await hqMakesFranchisee(app, page, 'B002', 'บริษัท บางนา อีวี จำกัด', '0105556000012');
  await signOut(page);
  await app.login('b002', '1234');
  await branchAsks(page, 'EV-140', 'สายไฟแรงสูง EV (เมตร)', '10', 'REQ-6910-0001');
  await signOut(page);

  await app.login('hq', '1234');
  const hqReq = await hqShips(page, 'REQ-6910-0001');
  await expect(hqReq).toContainText('HQ จัดส่งแล้ว — รอสาขายืนยันรับ');
  await app.settle();

  // The branch has not received yet: HQ cancels the sale.
  await openSale(page, 'HQ-SA261000001');
  await page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true }).click();
  await page.getByText('ระบุเหตุผลที่ยกเลิก').locator('xpath=following-sibling::input[1]').fill('ส่งผิดสาขา');
  await page.getByRole('button', { name: 'ยกเลิกและคืนสต๊อก' }).click();
  await expect(page.getByText('ยกเลิกใบตัดสต็อก HQ-SA261000001 แล้ว · คืนสต๊อก 1 รายการ', { exact: true })).toBeVisible();
  await app.settle();
  const back = await app.state();
  const item = back.DB.stock.find((s: any) => s.code === 'EV-140');
  expect(item).toMatchObject({ qty: 100 });
  expect(back.DB.moves.filter((m: any) => m.stockId === item.id && m.refNo === 'HQ-SA261000001').map((m: any) => ({ type: m.type, qty: m.qty })))
    .toEqual([{ type: 'out', qty: -10 }, { type: 'in', qty: 10 }]);
  expect(back.DB.stockCuts.map((c: any) => ({ no: c.no, cancelled: c.cancelled, why: c.cancelReason }))).toEqual([{ no: 'HQ-SA261000001', cancelled: true, why: 'ส่งผิดสาขา' }]);
  const req = back.FR.reqs.find((r: any) => r.no === 'REQ-6910-0001');
  expect(req).toMatchObject({ status: 'pending', items: [{ code: 'EV-140', qty: 10, apQty: 10 }] });
  for (const k of ['hqCut', 'docNo', 'kind', 'amount', 'costed']) expect(req, `the request's ${k}`).not.toHaveProperty(k);
  expect(req.items[0]).not.toHaveProperty('cost');
  expect(req.log[req.log.length - 1]).toMatchObject({ t: 'HQ ยกเลิกเอกสารขาย HQ-SA261000001 — ใบเบิกกลับเป็นรออนุมัติ' });
  expect(back.DB.dgHqShip).toEqual({});
  expect(back.FR.hqStock.find((h: any) => h.code === 'EV-140')).toMatchObject({ qty: 100 });
  // nothing is owed on the cancelled sale, and nothing counts as sent to the branch
  expect(back.DB.stockCuts[0].st).toMatchObject({ k: 'cancel', got: 0 });   // a cancelled sale is not a receivable
  await page.locator('#mSale').getByRole('button', { name: 'ปิด', exact: true }).last().click();
  await page.getByRole('button', { name: /HQ ศูนย์กลางแฟรนไชส์/ }).click();
  await page.getByRole('button', { name: /📦 ใบขอเบิกจากสาขา/ }).click();
  await expect(hqReq).toContainText('รอ HQ อนุมัติ');
  await expect(hqReq.getByRole('button', { name: 'ตรวจ / อนุมัติ' })).toBeVisible();
  const valueRow = page.locator('#dgkSum').getByRole('row').filter({ hasText: 'B002' });
  await expect.poll(async () => (await valueRow.getByRole('cell').allInnerTexts()).slice(4)).toEqual(['–', '–', '0.00', '0.00', '0.00']);
  await signOut(page);

  // The branch sees its request waiting again: nothing to receive.
  await app.login('b002', '1234');
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  const myReq = page.getByRole('row').filter({ hasText: 'REQ-6910-0001' });
  await expect(myReq).toContainText('รอ HQ อนุมัติ');
  await expect(myReq.getByRole('button', { name: '✔ ยืนยันรับของเข้าสต๊อก' })).toHaveCount(0);
  await signOut(page);

  // HQ ships again (a new sale), the branch receives.
  await app.login('hq', '1234');
  await hqShips(page, 'REQ-6910-0001');
  await expect(page.getByText('ออกเอกสารขาย HQ-SA261000002 ให้ บริษัท บางนา อีวี จำกัด แล้ว (ขายเชื่อ 30 วัน)', { exact: true })).toBeVisible();
  await app.settle();
  await signOut(page);
  await app.login('b002', '1234');
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  await myReq.getByRole('button', { name: '✔ ยืนยันรับของเข้าสต๊อก' }).click();
  await page.getByRole('button', { name: 'รับของเข้าสต๊อก', exact: true }).click();
  await expect(myReq).toContainText('รับของเข้าสต๊อกแล้ว');
  await app.settle();
  expect((await app.state()).DB.stock.find((s: any) => s.code === 'EV-140')).toMatchObject({ qty: 10, cost: 1375 });
  await signOut(page);

  // The branch has the goods: the sale cannot be cancelled any more.
  await app.login('hq', '1234');
  await app.settle();
  const before = await app.state();
  await openSale(page, 'HQ-SA261000002');
  await page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true }).click();
  await expect(page.getByText('ใบตัดสต็อก HQ-SA261000002 มาจากใบเบิก REQ-6910-0001 ที่สาขารับสินค้าเข้าสต๊อกแล้ว — ยกเลิกไม่ได้ (ใช้ใบลดหนี้ / รับคืนสินค้าแทน)', { exact: true })).toBeVisible();
  await expect(page.getByText('ระบุเหตุผลที่ยกเลิก')).toBeHidden();
  await app.settle();
  const after = await app.state();
  expect(after.FR.reqs).toEqual(before.FR.reqs);
  for (const k of ['stock', 'moves', 'fifo', 'stockCuts', 'receipts', 'dgHqShip']) expect(after.DB[k], `HQ's DB.${k}`).toEqual(before.DB[k]);
  expect(after.DB.stock.find((s: any) => s.code === 'EV-140')).toMatchObject({ qty: 90 });
  expect(after.DB.stockCuts.map((c: any) => ({ no: c.no, cancelled: c.cancelled, state: c.st.k, rem: c.cancelled ? 0 : c.st.rem })))
    .toEqual([{ no: 'HQ-SA261000001', cancelled: true, state: 'cancel', rem: 0 }, { no: 'HQ-SA261000002', cancelled: false, state: 'credit', rem: 13750 }]);
  expect(after.FR.reqs[0]).toMatchObject({ status: 'received', hqCut: true, docNo: 'HQ-SA261000002', kind: 'fr', amount: 13750 });
});
