import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';
import { signOut, hqAddsProduct, hqMakesFranchisee, branchAsks, hqShips } from '../support/franchise-flow';

test.use({ dataset: 'franchise-trial' });

// Bug fix (found by a reviewer 2026-12-08; frontend/js/94-dg-ux.js SELLREVISE): the credit sale HQ issues when it ships
// a franchisee's request could be revised ("ทำฉบับแก้ไข"), which closed the sale the request points to (docNo, the
// branch's price, DB.dgHqShip) and left the request and the sale apart. Now the sale window shows why instead of the
// button, the same way cancelling is handled (SELLCANCEL, S604): shipped but not received = cancel the sale (the request
// goes back to waiting) and ship again; received = credit note / goods return. Nothing changes in either case.
async function openSale(page: Page, no: string) {
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: 'สถานะการกระจายสินค้า' }).click();
  await page.getByRole('link', { name: no, exact: true }).click();
  await expect(page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true })).toBeVisible();
}
const keep = (s: any) => ({ reqs: s.FR.reqs, stockCuts: s.DB.stockCuts, receipts: s.DB.receipts, stock: s.DB.stock, moves: s.DB.moves, ship: s.DB.dgHqShip });

test('S655 ระบบใหม่ (แฟรนไชซี): ใบขายที่ HQ ออกตอนจัดส่งใบเบิกให้แฟรนไชซี ทำฉบับแก้ไขไม่ได้ ระบบบอกทางที่ทำได้ (ก่อนสาขารับ: ยกเลิกแล้วจัดส่งใหม่ · หลังรับ: ใบลดหนี้ / รับคืนสินค้า)', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  await hqAddsProduct(app, page, 'EV-140', 'สายไฟแรงสูง EV (เมตร)', '1250', '100');
  await hqMakesFranchisee(app, page, 'B002', 'บริษัท บางนา อีวี จำกัด', '0105556000012');
  await signOut(page);
  await app.login('b002', '1234');
  await branchAsks(page, 'EV-140', 'สายไฟแรงสูง EV (เมตร)', '10', 'REQ-6910-0001');
  await signOut(page);

  // Shipped, not yet received.
  await app.login('hq', '1234');
  const hqReq = await hqShips(page, 'REQ-6910-0001');
  await expect(hqReq).toContainText('HQ จัดส่งแล้ว — รอสาขายืนยันรับ');
  await app.settle();
  const shipped = keep(await app.state());
  await openSale(page, 'HQ-SA261000001');
  const sale = page.locator('#mSale');
  await expect(sale.getByText('ใบตัดสต็อก HQ-SA261000001 มาจากใบเบิก REQ-6910-0001 ที่จัดส่งแล้ว — ทำฉบับแก้ไขไม่ได้ (ยกเลิกเอกสารนี้ ใบเบิกจะกลับเป็นรออนุมัติ แล้วจัดส่งใหม่)', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ทำฉบับแก้ไข' }).filter({ visible: true })).toHaveCount(0);
  await app.settle();
  expect(keep(await app.state())).toEqual(shipped);
  await sale.getByRole('button', { name: 'ปิด', exact: true }).last().click();
  await signOut(page);

  // The branch receives.
  await app.login('b002', '1234');
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  const myReq = page.getByRole('row').filter({ hasText: 'REQ-6910-0001' });
  await myReq.getByRole('button', { name: '✔ ยืนยันรับของเข้าสต๊อก' }).click();
  await page.getByRole('button', { name: 'รับของเข้าสต๊อก', exact: true }).click();
  await expect(myReq).toContainText('รับของเข้าสต๊อกแล้ว');
  await app.settle();
  await signOut(page);

  // Received: the reason changes to a credit note / goods return.
  await app.login('hq', '1234');
  await app.settle();
  const received = keep(await app.state());
  expect(received.reqs[0]).toMatchObject({ status: 'received', docNo: 'HQ-SA261000001' });
  await openSale(page, 'HQ-SA261000001');
  await expect(sale.getByText('ใบตัดสต็อก HQ-SA261000001 มาจากใบเบิก REQ-6910-0001 ที่สาขารับสินค้าเข้าสต๊อกแล้ว — ทำฉบับแก้ไขไม่ได้ (ใช้ใบลดหนี้ / รับคืนสินค้าแทน)', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ทำฉบับแก้ไข' }).filter({ visible: true })).toHaveCount(0);
  await app.settle();
  const after = keep(await app.state());
  expect(after).toEqual(received);
  expect(after.stockCuts.map((c: any) => ({ no: c.no, cancelled: !!c.cancelled, superseded: !!c.superseded }))).toEqual([{ no: 'HQ-SA261000001', cancelled: false, superseded: false }]);
});
