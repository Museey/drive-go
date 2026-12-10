import { test, expect } from '../support/test';
import { storageApi } from '../support/storage-api';
import { signOut, hqAddsProduct, hqMakesFranchisee, branchAsks, hqShips, cardOf } from '../support/franchise-flow';

test.use({ dataset: 'franchise-trial' });

// New behaviour (owner 2026-12-07: the team's defaults stay, margin 10% and credit 30 days; docs/NOTES.md
// "บั๊กชุดแฟรนไชส์ของทีม", item 7; TEAM-CHANGES.md 5.17-5.18): the margin and the credit days are settings HQ sees
// on each franchisee's card and can change before the first shipment: the chain's margin (for franchisees without a
// margin of their own), a branch's own margin, a branch's credit days. They are kept in HQ's own data: the branches'
// sessions cannot read them. The sale price is the cost in HQ's register x (1 + margin%), rounded to 2 places.
test('S605 ระบบใหม่ (แฟรนไชซี): HQ เห็นและแก้อัตราบวกกำไรมาตรฐาน อัตราเฉพาะสาขา และเครดิต (วัน) ก่อนจัดส่งครั้งแรก ใบขายใช้ค่าที่ตั้ง ราคาขาย = ทุนในทะเบียน HQ × (1 + อัตรา) ปัด 2 ตำแหน่ง และสาขาอ่านค่าที่ตั้งไม่ได้', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  await hqAddsProduct(app, page, 'EV-150', 'หัวชาร์จ EV Type 2', '333.33', '50');
  const b002 = await hqMakesFranchisee(app, page, 'B002', 'บริษัท บางนา อีวี จำกัด', '0105556000012');
  const b001 = await hqMakesFranchisee(app, page, 'B001', 'บริษัท รังสิต อีวี จำกัด', '0105556000021');

  // What the team set: 10% for the chain, no margin of the branch's own, 30 days.
  const chain = page.getByLabel('อัตราบวกกำไรมาตรฐานเมื่อส่งสินค้าให้แฟรนไชซี (%)');
  await expect(chain).toHaveValue('10');
  for (const card of [b001, b002]) {
    await expect(card.getByLabel('อัตราบวกกำไรเฉพาะสาขา (%)')).toHaveValue('');
    await expect(card.getByLabel('อัตราบวกกำไรเฉพาะสาขา (%)')).toHaveAttribute('placeholder', 'ใช้อัตรามาตรฐาน 10%');
    await expect(card.getByLabel('เครดิต (วัน)')).toHaveValue('30');
  }
  await expect(page.getByText('สาขาของบริษัท: รับสินค้าจาก HQ ที่ราคาทุน · แฟรนไชซี (นิติบุคคลแยก): ราคาทุนของ HQ บวกกำไรตามอัตรานี้ หรือตามอัตราเฉพาะของสาขานั้น · มีผลกับใบเบิกที่จัดส่งหลังจากแก้', { exact: true })).toBeVisible();

  // HQ changes them before anything is shipped: the chain 12%, B002 its own 15% and 45 days.
  await chain.fill('12'); await chain.press('Tab');
  await expect(cardOf(page, 'B001').getByLabel('อัตราบวกกำไรเฉพาะสาขา (%)')).toHaveAttribute('placeholder', 'ใช้อัตรามาตรฐาน 12%');
  const own = cardOf(page, 'B002').getByLabel('อัตราบวกกำไรเฉพาะสาขา (%)');
  await own.fill('15'); await own.press('Tab');
  const days = cardOf(page, 'B002').getByLabel('เครดิต (วัน)');
  await days.fill('45'); await days.press('Tab');
  await app.settle();
  const set = await app.state();
  expect(set.DB.dgHqRate).toMatchObject({ chain: 12, by: { B002: 15 }, days: { B002: 45 } });
  // kept in HQ's own data only: nothing of it in the chain's shared data
  expect(JSON.stringify(set.FR)).not.toMatch(/markup|frMarkup|"days"/i);
  await signOut(page);

  await app.login('b002', '1234');
  const shared = (await storageApi(page).read('franchise.v22')).data;
  expect(JSON.stringify(shared)).not.toMatch(/markup|frMarkup|"days"/i);
  expect((await storageApi(page).read('garage.v22::HQ')).status).toBe(403);
  await branchAsks(page, 'EV-150', 'หัวชาร์จ EV Type 2', '10', 'REQ-6910-0001');
  await signOut(page);
  await app.login('b001', '1234');
  await branchAsks(page, 'EV-150', 'หัวชาร์จ EV Type 2', '4', 'REQ-6910-0002');
  await signOut(page);

  // The values still show after signing in again, and the sales use them.
  await app.login('hq', '1234');
  await page.getByRole('button', { name: '🏬 สาขา · รหัสผู้ใช้ · สิทธิ' }).click();
  await expect(chain).toHaveValue('12');
  await expect(cardOf(page, 'B002').getByLabel('อัตราบวกกำไรเฉพาะสาขา (%)')).toHaveValue('15');
  await expect(cardOf(page, 'B002').getByLabel('เครดิต (วัน)')).toHaveValue('45');
  await expect(cardOf(page, 'B001').getByLabel('เครดิต (วัน)')).toHaveValue('30');

  await hqShips(page, 'REQ-6910-0001');
  await expect(page.getByText('ออกเอกสารขาย HQ-SA261000001 ให้ บริษัท บางนา อีวี จำกัด แล้ว (ขายเชื่อ 45 วัน)', { exact: true })).toBeVisible();
  await app.settle();
  await hqShips(page, 'REQ-6910-0002');
  await expect(page.getByText('ออกเอกสารขาย HQ-SA261000002 ให้ บริษัท รังสิต อีวี จำกัด แล้ว (ขายเชื่อ 30 วัน)', { exact: true })).toBeVisible();
  await app.settle();
  const hq = await app.state();
  // 333.33 x 1.15 = 383.3295 -> 383.33 ; 333.33 x 1.12 = 373.3296 -> 373.33
  expect(hq.DB.stockCuts.map((c: any) => ({ no: c.no, ref: c.ref, price: c.items[0].price, qty: c.items[0].qty, total: Math.round(c.total * 100) / 100, credit: c.credit })))
    .toEqual([{ no: 'HQ-SA261000001', ref: 'REQ-6910-0001', price: 383.33, qty: 10, total: 3833.3, credit: { days: 45, due: '2026-11-27' } },
      { no: 'HQ-SA261000002', ref: 'REQ-6910-0002', price: 373.33, qty: 4, total: 1493.32, credit: { days: 30, due: '2026-11-12' } }]);
  expect(hq.FR.reqs.map((r: any) => ({ no: r.no, kind: r.kind, amount: r.amount, cost: r.items[0].cost })))
    .toEqual([{ no: 'REQ-6910-0001', kind: 'fr', amount: 3833.3, cost: 383.33 }, { no: 'REQ-6910-0002', kind: 'fr', amount: 1493.32, cost: 373.33 }]);
  expect(hq.DB.dgHqShip['REQ-6910-0001']).toMatchObject({ markup: 15, items: [{ hqCost: 333.33, price: 383.33, qty: 10 }] });
  expect(hq.DB.dgHqShip['REQ-6910-0002']).toMatchObject({ markup: 12, items: [{ hqCost: 333.33, price: 373.33, qty: 4 }] });
  expect(hq.DB.stock.find((s: any) => s.code === 'EV-150')).toMatchObject({ qty: 36, cost: 333.33 });

  // The value table of the request tab: each branch's margin and what it was charged.
  await page.getByRole('button', { name: /📦 ใบขอเบิกจากสาขา/ }).click();
  const row = (code: string) => page.locator('#dgkSum').getByRole('row').filter({ hasText: code });
  await expect.poll(async () => (await row('B002').getByRole('cell').allInnerTexts()).slice(3)).toEqual(['15%', '1', '10', '3,333.30', '3,833.30', '500.00']);
  await expect.poll(async () => (await row('B001').getByRole('cell').allInnerTexts()).slice(3)).toEqual(['12%', '1', '4', '1,333.32', '1,493.32', '160.00']);
});
