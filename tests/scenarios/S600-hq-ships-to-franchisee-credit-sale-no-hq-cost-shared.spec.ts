import { test, expect } from '../support/test';
import { storageApi } from '../support/storage-api';
import { signOut, hqAddsProduct, hqMakesFranchisee, branchAsks, hqShips, sharedRowsSent } from '../support/franchise-flow';

test.use({ dataset: 'franchise-trial' });

// New behaviour (owner 2026-12-07: the team's franchise suite is accepted, its bugs fixed first; docs/NOTES.md
// "บั๊กชุดแฟรนไชส์ของทีม", items 1-3, 5 and 7; TEAM-CHANGES.md 5.17-5.18): a branch HQ marked as a franchisee (a
// separate legal entity) gets its goods on HQ's credit sale (menu 4.1). Before the first shipment HQ sees the chain's
// margin (10%) and the branch's credit days (30) on the branch's card. Shipping issues the sale (register cost plus
// the margin, credit by the branch's days), cuts HQ's stock once (in the sale), leaves a receivable and writes the
// price on the request. HQ's cost never reaches the chain's shared data: not in what HQ's browser sends while it
// ships (before the fix the request and the central stock's copy were sent with HQ's cost first), not in what the
// franchisee's or another branch's session reads. The note over the value table no longer says a tax invoice comes
// with the sale (none is issued automatically).
test('S600 ระบบใหม่ (แฟรนไชซี): HQ จัดส่งใบเบิกของแฟรนไชซี ออกใบขายเชื่อของ HQ ตัดสต็อกครั้งเดียว ตั้งลูกหนี้ ใบเบิกติดราคาบวกกำไร ทุนของ HQ ไม่ถูกส่งไปข้อมูลกลางที่สาขาอ่านได้ และข้อความไม่อ้างใบกำกับภาษี', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  await hqAddsProduct(app, page, 'EV-140', 'สายไฟแรงสูง EV (เมตร)', '1250', '100');

  // The branch's kind and what HQ sees of its terms before anything is shipped.
  const card = await hqMakesFranchisee(app, page, 'B002', 'บริษัท บางนา อีวี จำกัด', '0105556000012');
  await expect(page.getByLabel('อัตราบวกกำไรมาตรฐานเมื่อส่งสินค้าให้แฟรนไชซี (%)')).toHaveValue('10');
  await expect(card.getByLabel('อัตราบวกกำไรเฉพาะสาขา (%)')).toHaveValue('');
  await expect(card.getByLabel('อัตราบวกกำไรเฉพาะสาขา (%)')).toHaveAttribute('placeholder', 'ใช้อัตรามาตรฐาน 10%');
  await expect(card.getByLabel('เครดิต (วัน)')).toHaveValue('30');
  await expect(card.getByText('แฟรนไชซี (นิติบุคคลแยก)', { exact: true }).first()).toBeVisible();
  await signOut(page);

  await app.login('b002', '1234');
  await branchAsks(page, 'EV-140', 'สายไฟแรงสูง EV (เมตร)', '10', 'REQ-6910-0001');
  await signOut(page);

  await app.login('hq', '1234');
  const before = await app.state();
  const sent = sharedRowsSent(page);
  const hqReq = await hqShips(page, 'REQ-6910-0001');
  await expect(page.getByText('ออกเอกสารขาย HQ-SA261000001 ให้ บริษัท บางนา อีวี จำกัด แล้ว (ขายเชื่อ 30 วัน)', { exact: true })).toBeVisible();
  await expect(hqReq).toContainText('HQ จัดส่งแล้ว — รอสาขายืนยันรับ');
  await app.settle();

  // The sale, the stock, the receivable and the request.
  const hq = await app.state();
  const item = hq.DB.stock.find((s: any) => s.code === 'EV-140');
  expect(item).toMatchObject({ qty: 90, cost: 1250 });
  expect(hq.DB.stockCuts).toHaveLength(1);
  const sale = hq.DB.stockCuts[0];
  const cust = hq.DB.cust.find((c: any) => c.id === sale.custId);
  expect(cust).toMatchObject({ type: 'company', company: 'บริษัท บางนา อีวี จำกัด', tax: '0105556000012' });
  expect(sale).toMatchObject({ no: 'HQ-SA261000001', date: '2026-10-13', ref: 'REQ-6910-0001', cancelled: false, total: 13750, cost: 12500,
    note: 'ส่งสินค้าให้แฟรนไชซี B002 ตามใบเบิก REQ-6910-0001', items: [{ code: 'EV-140', qty: 10, price: 1375 }],
    credit: { days: 30, due: '2026-11-12' }, st: { k: 'credit', got: 0, rem: 13750 } });
  expect(hq.DB.receipts.filter((l: any) => l.saleId === sale.id).map((l: any) => ({ no: l.no, paid: l.paid, pay: l.pay.credit, payments: l.payments })))
    .toEqual([{ no: 'HQ-SA261000001', paid: false, pay: true, payments: [] }]);
  // one move out, the sale's: the stock is cut once
  expect(hq.DB.moves.filter((m: any) => m.stockId === item.id && m.type === 'out').map((m: any) => ({ qty: m.qty, refNo: m.refNo })))
    .toEqual([{ qty: -10, refNo: 'HQ-SA261000001' }]);
  expect(hq.FR.reqs.find((r: any) => r.no === 'REQ-6910-0001')).toMatchObject({ status: 'shipped', hqCut: true, docNo: 'HQ-SA261000001', kind: 'fr',
    amount: 13750, items: [{ code: 'EV-140', qty: 10, apQty: 10, cost: 1375 }] });
  expect(hq.DB.dgHqShip['REQ-6910-0001']).toEqual({ branchId: 'B002', kind: 'fr', markup: 10, date: '2026-10-13', saleNo: 'HQ-SA261000001',
    items: [{ code: 'EV-140', qty: 10, hqCost: 1250, price: 1375 }] });
  expect(hq.FR.hqStock.find((h: any) => h.code === 'EV-140')).toEqual({ ...before.FR.hqStock.find((h: any) => h.code === 'EV-140'), qty: 90 });

  // What HQ's browser sent to the chain's shared data while it shipped: no cost of HQ's anywhere.
  const reqRows = sent.filter(r => r.unit === 'FR.reqs'), stockRows = sent.filter(r => r.unit === 'FR.hqStock');
  expect(reqRows.length).toBeGreaterThan(0);
  expect(stockRows.length).toBeGreaterThan(0);
  expect(reqRows.flatMap(r => r.data.items.map((i: any) => i.cost)), 'the request is only ever sent with the price the branch pays').toEqual(reqRows.map(() => 1375));
  expect(stockRows.filter(r => 'cost' in r.data), 'rows of the central stock sent with a cost').toEqual([]);
  expect(JSON.stringify(sent)).not.toContain('1250');

  // The note over the value table: the sale, no tax invoice promised.
  await expect(page.getByText('สาขาของบริษัท = ราคาทุน (โอนภายใน) · แฟรนไชซี = ทุนบวกกำไร · ออกเป็นใบขายเชื่อของ HQ (เมนู 4.1)', { exact: true })).toBeVisible();
  await expect(page.getByText('พร้อมใบกำกับภาษี')).toHaveCount(0);
  const valueRow = page.locator('#dgkSum').getByRole('row').filter({ hasText: 'B002' });
  await expect(valueRow).toContainText('แฟรนไชซี (นิติบุคคลแยก)');
  await expect.poll(async () => (await valueRow.getByRole('cell').allInnerTexts()).slice(3)).toEqual(['10%', '1', '10', '12,500.00', '13,750.00', '1,250.00']);
  await signOut(page);

  // Another branch reads neither the price nor the amount of this request, and no cost of HQ's.
  await app.login('b001', '1234');
  const other = (await storageApi(page).read('franchise.v22')).data;
  expect(other.reqs.find((r: any) => r.no === 'REQ-6910-0001')).toMatchObject({ amount: null, items: [{ code: 'EV-140', cost: null }] });
  expect(JSON.stringify(other)).not.toContain('1250');
  await signOut(page);

  // The franchisee reads the price it pays, never HQ's cost, and receives at that price.
  await app.login('b002', '1234');
  const mine = (await storageApi(page).read('franchise.v22')).data;
  expect(mine.reqs.find((r: any) => r.no === 'REQ-6910-0001')).toMatchObject({ amount: 13750, items: [{ code: 'EV-140', cost: 1375 }] });
  expect(mine.hqStock.find((h: any) => h.code === 'EV-140')).not.toHaveProperty('cost');
  expect(JSON.stringify(mine)).not.toContain('1250');
  expect((await storageApi(page).read('garage.v22::HQ')).status).toBe(403);
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  const myReq = page.getByRole('row').filter({ hasText: 'REQ-6910-0001' });
  await myReq.getByRole('button', { name: '✔ ยืนยันรับของเข้าสต๊อก' }).click();
  await page.getByRole('button', { name: 'รับของเข้าสต๊อก', exact: true }).click();
  await expect(myReq).toContainText('รับของเข้าสต๊อกแล้ว');
  await app.settle();
  const branch = (await app.state()).DB;
  const got = branch.stock.find((s: any) => s.code === 'EV-140');
  expect(got).toMatchObject({ qty: 10, cost: 1375 });
  expect(branch.moves.filter((m: any) => m.stockId === got.id).map((m: any) => ({ type: m.type, qty: m.qty, cost: m.cost, refNo: m.refNo })))
    .toEqual([{ type: 'in', qty: 10, cost: 1375, refNo: 'REQ-6910-0001' }]);
});
