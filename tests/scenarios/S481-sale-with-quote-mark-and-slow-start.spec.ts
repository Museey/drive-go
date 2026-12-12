import { test, expect } from '../support/test';

// A garage's report of 2026-12-01 (owner: "ทำข้อ 1 และ 2 เลยครับ"; docs/NOTES.md "ตัดสต็อกไม่ได้ทั้งที่เป็นเจ้าของ"):
// 1 · The owner could not cut stock for a quotation with "มอเตอร์เซอร์โว TOYOTA CAMRY'06 DENSO": the server took the sale's
//     source (src 'quote') and the payment's (payments.src 'sale') for picture links (lib/formats.ts, SECURITY-AUDIT ก5)
//     whenever the document's text had a quote mark or an ampersand, and refused every such save ("บัญชีนี้ไม่มีสิทธิ์…").
// 2 · After that refusal the program reloaded while the server was slow, and its start-up saved the empty start-up data
//     over the shop's: 05.js waited at most 20 s for the shop's data before dgbEnter saved (frontend/CHANGES.md 185). The
//     server refused it there ("mass removal", more than 20 documents); a shop with fewer lost them.
test('S481 ระบบใหม่: ตัดสต็อกและรับชำระใบที่ข้อความมี \' และ & ได้ และเปิดโปรแกรมตอนข้อมูลร้านมาช้าไม่บันทึกข้อมูลว่างทับ', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();

  // 1 · A quotation whose labour line has ' and &, approved, then cut and paid in cash at once.
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('button', { name: '+ สร้างใบเสนอราคาใหม่' }).click();
  const custBox = page.getByPlaceholder('พิมพ์ชื่อ / เบอร์โทร / ทะเบียนรถ');
  await custBox.fill('ปรีชา');
  await custBox.locator('..').getByText('ปรีชา ทองสุข').click();
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).fill('EL-118');
  await page.getByRole('option', { name: /EL-118/ }).click();
  await page.getByRole('button', { name: '+ ค่าแรง / ค่าบริการ' }).click();
  const labor = page.getByRole('row')
    .filter({ has: page.getByText('ค่าแรง', { exact: true }) })
    .filter({ has: page.getByRole('spinbutton') });
  await labor.getByRole('textbox').fill("ค่าแรงเปลี่ยนมอเตอร์เซอร์โว CAMRY'06 & ล้างแอร์");
  await labor.getByRole('spinbutton').nth(1).fill('350');
  await labor.getByRole('spinbutton').nth(1).press('Tab');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await app.sameMileage();   // the same mileage as the car's last visit (owner 2026-12-12)
  await expect(page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true })).toBeVisible();
  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
  await expect(page.getByRole('button', { name: 'อนุมัติเอกสาร' })).toBeHidden();
  await page.getByRole('button', { name: 'ตัดสต็อกสินค้า' }).filter({ visible: true }).click();
  await expect(page.getByText('รายการมาจากใบเสนอราคา MA-QT261000005', { exact: false }).filter({ visible: true })).toBeVisible();
  await page.getByRole('button', { name: 'ชำระเงิน', exact: true }).filter({ visible: true }).first().click();
  await page.getByRole('button', { name: 'ชำระเงินสดเต็มจำนวน' }).click();
  await page.getByRole('button', { name: 'ตัดสต็อกและบันทึกรับชำระ' }).click();
  await expect(page.getByRole('heading', { name: /^ใบเสร็จรับเงิน MA-RE/ })).toBeVisible();
  await app.settle();
  await expect(page.getByText('บันทึกไม่สำเร็จ')).toHaveCount(0);
  let db = (await app.state()).DB;
  const sale = db.stockCuts.find((x: any) => x.quoteNo === 'MA-QT261000005');
  expect(sale).toMatchObject({ src: 'quote', paid: true });
  expect(sale.items.some((i: any) => /CAMRY'06 & ล้างแอร์/.test(i.name))).toBe(true);
  expect(db.receipts.find((r: any) => r.no === sale.no).payments).toEqual([expect.objectContaining({ src: 'sale', method: 'cash' })]);
  expect(db.quotes.find((q: any) => q.no === 'MA-QT261000005').deducted).toBe(true);

  // 2 · The program opened again while the shop's data takes 25 s to come: nothing of it is saved over.
  const counts = (d: any) => Object.fromEntries(['stock', 'cust', 'quotes', 'receipts', 'stockCuts', 'coa', 'emp'].map(k => [k, (d[k] || []).length]));
  const was = counts(db);
  const removed: string[] = [];
  page.on('request', r => {
    if (r.method() !== 'POST' || !/\/api\/storage\/garage\.v22$/.test(r.url())) return;
    for (const x of JSON.parse(r.postData() || '{}').changes?.remove ?? []) removed.push(`${x.unit}|${x.key}`);
  });
  let slow = true, answered!: () => void;
  const arrived = new Promise<void>(r => { answered = r; });
  await page.route(/\/api\/storage\/garage\.v22$/, async route => {
    if (!slow || route.request().method() !== 'GET') return route.continue();
    slow = false;
    await new Promise(r => setTimeout(r, 25_000));
    await route.continue();
    answered();
  });
  await page.reload();
  await arrived;
  expect(removed).toEqual([]);   // before the fix: at 20 s the start-up saved the empty data, removing every document
  await expect(page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ })).toBeVisible();
  await app.settle();
  await expect(page.getByText('บันทึกไม่สำเร็จ')).toHaveCount(0);
  expect(removed).toEqual([]);
  db = (await app.state()).DB;
  expect(counts(db)).toEqual(was);
  expect(db.stockCuts.find((x: any) => x.quoteNo === 'MA-QT261000005')).toBeTruthy();
});
