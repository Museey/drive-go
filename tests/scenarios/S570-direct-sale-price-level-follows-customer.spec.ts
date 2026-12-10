import { test, expect } from '../support/test';

// Owner 2026-12-06 (round 32): "ถ้าไม่ได้ตั้งระดับราคาของลูกค้า ให้แสดงผลระดับราคา A" — in the direct sale (4.1, a sale without a
// quotation) "ประเภทราคา" follows the price level of the customer chosen, as the quotation window does; a customer whose
// record has no level, or no customer, is level A. The stock lines already in the sale are repriced as when the user
// changes the box. Before the fix the box stayed at "ราคาขาย A" whoever was chosen.
// Trial data: บริษัท ผักสดเดลิเวอรี่ จำกัด = B, วิภา ศรีสมบูรณ์ = C, บริษัท ขนส่งไทยรุ่งเรือง จำกัด = A; BR-001 = 1,490 / 1,380 / 1,280.
test('S570 ระบบใหม่: ใบตัดสต็อกขายตรง ประเภทราคาเปลี่ยนตามระดับราคาของลูกค้าที่เลือก ลูกค้าที่ไม่ได้ตั้งระดับราคาหรือไม่เลือกลูกค้าเป็นราคา A ใบเสนอราคาก็เช่นกัน', async ({ app, page }) => {
  await app.loginAsOwner();
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  const tier = page.getByRole('combobox', { name: 'ประเภทราคา' }).filter({ visible: true });
  const custBox = page.getByPlaceholder('พิมพ์ชื่อลูกค้า / เบอร์โทร / ทะเบียน').filter({ visible: true });
  const choose = async (word: string, name: string) => {
    // (tried again if the list closed under it: after a line is added the form takes the focus back to the "เพิ่มรายการ" box)
    await expect(async () => {
      await custBox.fill(word);
      await custBox.locator('..').getByText(name).first().click({ timeout: 2000 });
    }).toPass();
  };
  const total = (t: string) => expect(page.getByText(t).filter({ visible: true }).first()).toBeVisible();

  // no customer yet: A
  await expect(tier).toHaveValue('A');

  // a level B customer: B, and the item added takes the level B price (1,380.00 + VAT 7% = 1,476.60)
  await choose('ผักสด', 'บริษัท ผักสดเดลิเวอรี่ จำกัด');
  await expect(tier).toHaveValue('B');
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).fill('BR-001');
  await page.getByRole('option', { name: /BR-001/ }).click();
  await total('1,476.60');

  // a level C customer: C, the line is repriced (1,280.00 + 89.60 = 1,369.60)
  await choose('วิภา', 'วิภา ศรีสมบูรณ์');
  await expect(custBox).toHaveValue('วิภา ศรีสมบูรณ์ · 084-847-5030');
  await expect(tier).toHaveValue('C');
  await total('1,369.60');

  // a level A customer: A (1,490.00 + 104.30 = 1,594.30)
  await choose('ไทยรุ่งเรือง', 'บริษัท ขนส่งไทยรุ่งเรือง จำกัด');
  await expect(tier).toHaveValue('A');
  await total('1,594.30');

  // the user may still choose another level for this sale
  await tier.selectOption({ label: 'ราคาขาย C' });
  await total('1,369.60');

  // back to no customer ("ลูกค้าทั่วไป (เงินสด)"): A
  await choose('เงินสด', 'ลูกค้าทั่วไป (เงินสด)');
  await expect(tier).toHaveValue('A');
  await total('1,594.30');

  // a customer whose record has no price level (old data): A, also right after a level C customer
  // (DB is the app's own global: a string runs in the page's global scope; nothing is saved)
  await page.evaluate(`delete DB.cust.find(c => c.company === 'บริษัท ผักสดเดลิเวอรี่ จำกัด').tier; 0`);
  await choose('วิภา', 'วิภา ศรีสมบูรณ์');
  await expect(tier).toHaveValue('C');
  await choose('ผักสด', 'บริษัท ผักสดเดลิเวอรี่ จำกัด');
  await expect(tier).toHaveValue('A');
  await total('1,594.30');

  // the sale is saved at the price of the level shown (วิภา again: level C, one car)
  await choose('วิภา', 'วิภา ศรีสมบูรณ์');
  await expect(tier).toHaveValue('C');
  await total('1,369.60');
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true })).toBeVisible();
  await app.settle();
  const db = (await app.state()).DB;
  const sale = db.receipts.at(-1);
  expect(sale).toMatchObject({ items: [expect.objectContaining({ code: 'BR-001', price: 1280 })] });

  // the quotation window: the customer's level; a customer without one, or no customer, is A
  await page.getByRole('button', { name: 'กลับไปยังหน้าค้นหาเอกสาร' }).click();
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('button', { name: '+ สร้างใบเสนอราคาใหม่' }).click();
  const qTier = page.locator('#qTier');
  const qCust = page.getByPlaceholder('พิมพ์ชื่อ / เบอร์โทร / ทะเบียนรถ').filter({ visible: true }).first();
  const qChoose = async (word: string, name: string) => {
    await qCust.fill(word);
    await qCust.locator('..').getByText(name).first().click();
  };
  await expect(qTier).toHaveValue('A');
  await qChoose('วิภา', 'วิภา ศรีสมบูรณ์');
  await expect(qTier).toHaveValue('C');
  await qChoose('ผักสด', 'บริษัท ผักสดเดลิเวอรี่ จำกัด');   // no level in the record (removed above)
  await expect(qTier).toHaveValue('A');
  await qChoose('วิภา', 'วิภา ศรีสมบูรณ์');
  await expect(qTier).toHaveValue('C');
  await page.getByRole('button', { name: 'ล้างลูกค้าที่เลือก' }).click();
  await expect(qTier).toHaveValue('A');
});
