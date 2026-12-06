// Team screen blocks (accepted by the owner 2026-12-02): an item made from a goods receipt (06, block 02 "สร้างในทะเบียนทันที") has no
// selling price (A/B/C = 0, as items the legacy approval makes). Picked on the paper of a sale (04) it must not slip
// through at 0: a warning, the cursor in the price cell, the cell marked until a price is typed.
import { test, expect } from '../support/test';

const NEW_NAME = 'กรองแอร์ทดลองไม่มีราคา';

test('S489 ระบบใหม่: สินค้าที่สร้างจากใบรับสินค้ายังไม่มีราคาขาย เลือกในใบขายแล้วเตือนและพาไปกรอกราคา', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'reads what the server holds (app.serverDB): new system only');
  test.setTimeout(240_000);
  await app.loginAsOwner();

  // 06: the new item on the blank line, made at once, then received
  await page.getByText('รายจ่าย / ซื้อสินค้า', { exact: true }).click();
  await page.getByRole('button', { name: '+ สร้างใบรับสินค้าใหม่' }).click();
  await page.getByPlaceholder('— เลือกผู้ขาย · พิมพ์ค้นหาได้ —').filter({ visible: true }).click();
  await page.keyboard.type('ไทยพาร์ท');
  await page.getByText('หจก. ไทยพาร์ท ซัพพลาย', { exact: true }).filter({ visible: true }).click();
  await page.getByLabel('เลขที่ใบส่งของ/ใบกำกับผู้ขาย').filter({ visible: true }).fill('TP-2610-0906');
  const grBlank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  const lines = page.getByRole('row').filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  await grBlank.fill(NEW_NAME);
  await grBlank.press('Tab');
  await lines.nth(0).getByRole('spinbutton').nth(0).fill('4');
  await lines.nth(0).getByRole('spinbutton').nth(1).fill('180');
  await lines.nth(0).getByRole('spinbutton').nth(1).press('Tab');
  await page.getByRole('button', { name: 'สร้างในทะเบียนทันที' }).filter({ visible: true }).click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
  await page.waitForTimeout(1500);
  if (await page.getByRole('button', { name: 'ตกลง' }).isVisible()) await page.getByRole('button', { name: 'ตกลง' }).click();
  await app.settle();
  const item = (await app.serverDB()).stock.find((s: any) => s.name === NEW_NAME);
  expect([Number(item.qty), Number(item.pa), Number(item.pb), Number(item.pc)]).toEqual([4, 0, 0, 0]);
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

  // 04: pick it from the blank line
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  const custBox = page.getByPlaceholder('พิมพ์ชื่อลูกค้า / เบอร์โทร / ทะเบียน').filter({ visible: true });
  await custBox.fill('วิภา');
  await custBox.locator('..').getByText('วิภา ศรีสมบูรณ์').click();
  const blank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  await blank.fill(item.code);
  await page.getByRole('option', { name: new RegExp(item.code) }).click();
  await expect(page.locator('#toast')).toContainText(`สินค้า ${item.code} ยังไม่มีราคาขาย — กรอกราคาในบรรทัดนี้ หรือเติมราคาขายในทะเบียนอะไหล่`);
  const price = page.getByRole('row').filter({ hasText: item.code }).filter({ visible: true }).locator('input.saPrice');
  await expect(price).toBeFocused();
  await expect(price).toHaveClass(/dg-noprice/);
  // a price typed: the mark goes
  await price.fill('350');
  await price.press('Tab');
  await expect(page.getByRole('row').filter({ hasText: item.code }).filter({ visible: true }).locator('input.saPrice')).not.toHaveClass(/dg-noprice/);

  // an item with a price: no warning, the cursor goes to the quantity as before
  await page.locator('#toast').evaluate((t) => { t.textContent = ''; });
  await blank.fill('BR-001');
  await page.getByRole('option', { name: /BR-001/ }).click();
  await page.waitForTimeout(300);
  await expect(page.getByRole('row').filter({ hasText: 'BR-001' }).filter({ visible: true }).locator('input.saQty')).toBeFocused();
  expect(await page.locator('#toast').textContent()).not.toContain('ยังไม่มีราคาขาย');
});
