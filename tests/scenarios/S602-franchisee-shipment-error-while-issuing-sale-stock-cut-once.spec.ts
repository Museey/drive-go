import { test, expect } from '../support/test';
import { signOut, hqAddsProduct, hqMakesFranchisee, branchAsks, hqShips } from '../support/franchise-flow';

test.use({ dataset: 'franchise-trial' });

// New behaviour (owner 2026-12-07: the franchise suite's bugs fixed first; docs/NOTES.md "บั๊กชุดแฟรนไชส์ของทีม",
// items 1 and 2): an error while HQ's sale to a franchisee is being issued. No screen makes the sale fail that way,
// so the scenario makes it fail itself: for one call, the function that saves a sale document (PKG_STOCK_CUT.createDoc)
// throws, once before it does anything and once after it has saved the document. This is the only place the scenario
// touches the program's code, and only to break it; every step is pressed on the screen.
// Before the fix the error was swallowed: (1) no sale -> the goods were shipped as a transfer without a document;
// (2) sale saved, then the error -> the stock was cut a second time. Now: (1) nothing changes and the user reads the
// error; (2) the saved sale is the shipment's document, the stock is cut once, and the user is told to check it.
// Both are written to the browser's console.
test('S602 ระบบใหม่ (แฟรนไชซี): เกิดข้อผิดพลาดระหว่างออกใบขายให้แฟรนไชซี ก่อนบันทึกใบขาย = ไม่จัดส่ง ไม่มีอะไรเปลี่ยน บอกผู้ใช้ · หลังบันทึกใบขาย = จัดส่งด้วยใบขายนั้น สต็อกถูกตัดครั้งเดียว บอกให้ตรวจเอกสาร', async ({ app, page }) => {
  test.slow();
  const logged: string[] = [];
  page.on('console', m => { if (m.type() === 'error' && m.text().includes('[DG_HQSTOCK]')) logged.push(m.text()); });
  const failSale = (when: 'before' | 'after') => page.evaluate(when => {
    const SC = (window as any).PKG_STOCK_CUT, real = SC.createDoc;
    SC.createDoc = async function (this: unknown, ...a: unknown[]) {
      SC.createDoc = real;
      if (when === 'before') throw new Error('ทดสอบ ก่อนบันทึกเอกสาร');
      await real.apply(this, a);
      throw new Error('ทดสอบ หลังบันทึกเอกสาร');
    };
  }, when);

  await app.loginAsOwner();
  await hqAddsProduct(app, page, 'EV-140', 'สายไฟแรงสูง EV (เมตร)', '1250', '100');
  await hqMakesFranchisee(app, page, 'B002', 'บริษัท บางนา อีวี จำกัด', '0105556000012');
  await signOut(page);
  await app.login('b002', '1234');
  await branchAsks(page, 'EV-140', 'สายไฟแรงสูง EV (เมตร)', '10', 'REQ-6910-0001');
  await signOut(page);
  await app.login('hq', '1234');
  await app.settle();
  const before = await app.state();

  // (1) The error comes before the sale is saved: not shipped, nothing changed, the user reads why.
  await failSale('before');
  const hqReq = await hqShips(page, 'REQ-6910-0001');
  await expect(page.getByText('ยังไม่ได้จัดส่งใบเบิก REQ-6910-0001 — ส่งให้แฟรนไชซีต้องออกเอกสารขายของ HQ และยังออกไม่ได้: เกิดข้อผิดพลาด ทดสอบ ก่อนบันทึกเอกสาร', { exact: true })).toBeVisible();
  await expect(hqReq).toContainText('รอ HQ อนุมัติ');
  await app.settle();
  const refused = await app.state();
  expect(refused.FR.reqs).toEqual(before.FR.reqs);
  expect(refused.FR.hqStock).toEqual(before.FR.hqStock);
  for (const k of ['stock', 'moves', 'fifo', 'stockCuts', 'receipts', 'cust', 'dgHqShip', 'dgHqRate']) expect(refused.DB[k], `HQ's DB.${k}`).toEqual(before.DB[k]);
  expect(logged.some(t => t.includes('ออกเอกสารขายของใบเบิก REQ-6910-0001 ผิดพลาด'))).toBe(true);

  // (2) The error comes after the sale is saved: the request is shipped on that sale and the stock is cut once.
  logged.length = 0;
  await failSale('after');
  await hqShips(page, 'REQ-6910-0001');
  await expect(page.getByText('จัดส่งใบเบิก REQ-6910-0001 แล้ว · เอกสารขาย HQ-SA261000001 — มีข้อผิดพลาดระหว่างออกเอกสาร ตรวจเอกสารที่เมนู 4.1', { exact: true })).toBeVisible();
  await expect(hqReq).toContainText('HQ จัดส่งแล้ว — รอสาขายืนยันรับ');
  await app.settle();
  const shipped = await app.state();
  const item = shipped.DB.stock.find((s: any) => s.code === 'EV-140');
  expect(item).toMatchObject({ qty: 90 });
  expect(shipped.DB.moves.filter((m: any) => m.stockId === item.id && m.type === 'out').map((m: any) => ({ qty: m.qty, refNo: m.refNo })))
    .toEqual([{ qty: -10, refNo: 'HQ-SA261000001' }]);
  expect(shipped.DB.stockCuts.map((c: any) => ({ no: c.no, ref: c.ref, total: c.total, rem: c.st.rem, cancelled: c.cancelled })))
    .toEqual([{ no: 'HQ-SA261000001', ref: 'REQ-6910-0001', total: 13750, rem: 13750, cancelled: false }]);
  expect(shipped.FR.reqs[0]).toMatchObject({ status: 'shipped', hqCut: true, docNo: 'HQ-SA261000001', kind: 'fr', amount: 13750, items: [{ cost: 1375 }] });
  expect(shipped.DB.dgHqShip['REQ-6910-0001']).toMatchObject({ kind: 'fr', saleNo: 'HQ-SA261000001', items: [{ code: 'EV-140', qty: 10, hqCost: 1250, price: 1375 }] });
  expect(shipped.FR.hqStock.find((h: any) => h.code === 'EV-140')).toMatchObject({ qty: 90 });
  expect(logged.some(t => t.includes('ออกเอกสารขายของใบเบิก REQ-6910-0001 ผิดพลาด'))).toBe(true);
});
