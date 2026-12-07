import { test, expect } from '../support/test';

// Review of the outside team's screen work (2026-12-07, ก24): choosing another customer in a quotation (team's round 33,
// S578) or in a direct sale (round 32, S570) sets the price level to that customer's and writes that level's price over
// every stock line — also over a price the user had typed by hand, without a word. Now, when a stock line's price is not
// the price of the level the paper was on, the user is asked first: "คิดราคาใหม่ทั้งหมด" writes the new level's prices over
// all of them, "คงราคาที่แก้ไว้" keeps the hand-typed ones (the level box still follows the customer). Lines at their
// level's price are repriced without a question, as before.
// Trial data: MA-QT261000001 (สมชาย ใจดี, level B) has one stock line EL-101 at 6,800 (A 7,350 / B 6,800 / C 6,300);
// วิภา ศรีสมบูรณ์ = C, บริษัท ขนส่งไทยรุ่งเรือง จำกัด = A, บริษัท ผักสดเดลิเวอรี่ จำกัด = B; BR-001 = 1,490 / 1,380 / 1,280.
test('S625 ระบบใหม่: เปลี่ยนลูกค้าในใบเสนอราคาหรือใบตัดสต็อกขายตรง ถ้ามีราคาอะไหล่ที่แก้เอง ระบบถามก่อนคิดราคาใหม่ทับ เลือกคงราคาที่แก้ไว้ได้', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  const card = page.getByText('ราคาที่แก้ไว้ในรายการ', { exact: true });
  const keep = page.getByRole('button', { name: 'คงราคาที่แก้ไว้', exact: true });
  const over = page.getByRole('button', { name: 'คิดราคาใหม่ทั้งหมด', exact: true });

  // ---------- the quotation ----------
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  await page.getByText('MA-QT261000001', { exact: true }).filter({ visible: true }).first().click();
  await expect(page.locator('#qPrev')).toContainText('MA-QT261000001');
  await page.waitForTimeout(400);
  const qTier = page.locator('#qTier');
  const qPrice = page.locator('#qItems .qprice').first();   // the price box of the first line (it has no label of its own)
  const qCust = page.getByPlaceholder('พิมพ์ชื่อ / เบอร์โทร / ทะเบียนรถ').filter({ visible: true }).first();
  const qChoose = async (word: string, name: string) => {
    await qCust.fill(word);
    await qCust.locator('..').getByText(name).first().click();
  };
  await expect(qTier).toHaveValue('B');
  await expect(qPrice).toHaveValue('6800');

  // the line is at its level's price: another customer reprices it without a question
  await qChoose('วิภา', 'วิภา ศรีสมบูรณ์');
  await expect(qTier).toHaveValue('C');
  await expect(qPrice).toHaveValue('6300');
  await expect(card).toBeHidden();

  // the price typed by hand, then a level A customer: asked; "คงราคาที่แก้ไว้" keeps 6,500, the level is A
  await qPrice.fill('6500');
  await qPrice.press('Tab');
  await qChoose('ไทยรุ่งเรือง', 'บริษัท ขนส่งไทยรุ่งเรือง จำกัด');
  await expect(card).toBeVisible();
  await expect(page.getByText(/รายการอะไหล่ 1 รายการมีราคาที่แก้เอง ไม่ตรงกับราคาขายตามระดับราคา/)).toBeVisible();
  await expect(page.getByText(/ลูกค้ารายนี้ใช้ราคาขาย A — จะคิดราคาใหม่ทับราคาที่แก้ไว้หรือไม่/)).toBeVisible();
  await keep.click();
  await expect(card).toBeHidden();
  await expect(qTier).toHaveValue('A');
  await expect(qPrice).toHaveValue('6500');

  // still a hand price: the next customer asks again; "คิดราคาใหม่ทั้งหมด" gives the level C price
  await qChoose('วิภา', 'วิภา ศรีสมบูรณ์');
  await expect(card).toBeVisible();
  await expect(page.getByText(/ลูกค้ารายนี้ใช้ราคาขาย C — จะคิดราคาใหม่ทับราคาที่แก้ไว้หรือไม่/)).toBeVisible();
  await over.click();
  await expect(qTier).toHaveValue('C');
  await expect(qPrice).toHaveValue('6300');

  // and from there no question again
  await qChoose('ไทยรุ่งเรือง', 'บริษัท ขนส่งไทยรุ่งเรือง จำกัด');
  await expect(qTier).toHaveValue('A');
  await expect(qPrice).toHaveValue('7350');
  await expect(card).toBeHidden();
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  const leave = page.getByRole('button', { name: 'ปิดโดยไม่บันทึก' });
  if (await leave.isVisible().catch(() => false)) await leave.click();

  // ---------- the direct sale (4.1) ----------
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  const tier = page.getByRole('combobox', { name: 'ประเภทราคา' }).filter({ visible: true });
  const custBox = page.getByPlaceholder('พิมพ์ชื่อลูกค้า / เบอร์โทร / ทะเบียน').filter({ visible: true });
  const choose = async (word: string, name: string) => {
    await expect(async () => {
      await custBox.fill(word);
      await custBox.locator('..').getByText(name).first().click({ timeout: 2000 });
    }).toPass();
  };
  const sPrice = page.locator('.modal.on .saPrice').first();   // the price box of the first line
  const total = (t: string) => expect(page.getByText(t).filter({ visible: true }).first()).toBeVisible();

  await choose('ผักสด', 'บริษัท ผักสดเดลิเวอรี่ จำกัด');
  await expect(tier).toHaveValue('B');
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).fill('BR-001');
  await page.getByRole('option', { name: /BR-001/ }).click();
  await expect(sPrice).toHaveValue('1380');

  // at the level's price: no question (S570)
  await choose('วิภา', 'วิภา ศรีสมบูรณ์');
  await expect(tier).toHaveValue('C');
  await expect(sPrice).toHaveValue('1280');
  await expect(card).toBeHidden();

  // typed by hand, then a level A customer: asked; kept = 1,000.00 + VAT 70.00, the level is A
  await sPrice.fill('1000');
  await sPrice.press('Tab');
  await choose('ไทยรุ่งเรือง', 'บริษัท ขนส่งไทยรุ่งเรือง จำกัด');
  await expect(card).toBeVisible();
  await expect(page.getByText(/ลูกค้ารายนี้ใช้ราคาขาย A — จะคิดราคาใหม่ทับราคาที่แก้ไว้หรือไม่/)).toBeVisible();
  await keep.click();
  await expect(tier).toHaveValue('A');
  await expect(sPrice).toHaveValue('1000');
  await total('1,070.00');

  // asked again for the next customer; written over = the level B price (1,380.00 + 96.60)
  await choose('ผักสด', 'บริษัท ผักสดเดลิเวอรี่ จำกัด');
  await expect(card).toBeVisible();
  await over.click();
  await expect(tier).toHaveValue('B');
  await expect(sPrice).toHaveValue('1380');
  await total('1,476.60');
});
