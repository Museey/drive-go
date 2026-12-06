// Team screen blocks (accepted by the owner 2026-12-02; owner decision 2026-12-02): the owner saves a quotation (03) with a new item kept in stock
// ("บันทึกเข้าสต๊อก" makes it in the register at 0). The head technician (EMP001, S160) may approve and go negative but
// not add items ("stock.edit" off). Cutting the quotation in 4.1 ties the line to the item that is already there
// (no "stock.edit" needed for that): asked as any short item, the item goes to -1, no second item is made.
import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';


// Replaces S491 in the new system (tests/intentional-changes.json; owner 2026-12-04 round 10, TEAM-CHANGES.md 5.5 item 51 (NEGWARN): the not-enough-stock question's buttons are "กรุณารับเข้าสินค้าก่อน" / "อนุญาตให้ติดลบ" and the refusal starts with "กรุณารับเข้าสินค้าก่อน" (wording only); owner 2026-12-05 "ทำทาง ก"):
// the not-enough-stock question of 4.1 keeps its rule (only the owner or an approver may cut below zero) with new wording:
// the button is "อนุญาตให้ติดลบ" (was "ตัดสต็อก (ยอมติดลบ)") and the refusal reads "กรุณารับเข้าสินค้าก่อน — อะไหล่ 1 รายการมีไม่พอ · อนุญาตให้ติดลบได้เฉพาะเจ้าของหรือผู้มีสิทธิ์อนุมัติเอกสาร". Every other step and expectation is S491's.
const NEW_NAME = 'ซีลทดลองหัวหน้าช่าง';

async function signOut(page: Page) {
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).first().click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
}

test('S528 ระบบใหม่ (S491 · ข้อความสต๊อกไม่พอแบบใหม่): ผู้มีสิทธิ์อนุมัติแต่ไม่มีสิทธิ์เพิ่มสินค้า ตัดสต็อกใบเสนอราคาที่มีสินค้าใหม่ที่ 4.1 ถูกถามยอมติดลบ คงเหลือ -1 ไม่มีสินค้าซ้ำ', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'reads what the server holds (app.serverDB): new system only');
  test.setTimeout(300_000);
  await app.loginAsOwner();
  // the head technician gets a login (S160)
  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  const staff = page.getByRole('row').filter({ hasText: 'EMP001' });
  await staff.getByRole('button', { name: '+ ออกบัญชี (ตั้งรหัสผ่าน)' }).click();
  await page.locator('input:focus').waitFor();
  await page.keyboard.type('11111111');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).click();
  await expect(staff).toContainText('ใช้งานได้');
  const emp1 = (await app.state()).DB.emp.find((e: any) => e.code === 'EMP001');
  console.log('S491 EMP001 rights', JSON.stringify({ stock: emp1.perms.stock, apv: emp1.perms.apv }));
  expect(emp1.perms.stock.edit, 'no right to add items').toBeFalsy();
  expect(Object.values(emp1.perms.apv).some(Boolean), 'an approver').toBe(true);

  // the owner: a quotation with a new item kept in stock, saved and approved
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('button', { name: '+ สร้างใบเสนอราคาใหม่' }).click();
  const custBox = page.getByPlaceholder('พิมพ์ชื่อ / เบอร์โทร / ทะเบียนรถ');
  await custBox.fill('ปรีชา');
  await custBox.locator('..').getByText('ปรีชา ทองสุข').click();
  await page.getByPlaceholder('1.', { exact: true }).fill('น้ำมันซึม');
  const blank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  await blank.fill(NEW_NAME);
  await blank.press('Tab');
  await page.getByRole('button', { name: 'บันทึกเข้าสต๊อก' }).filter({ visible: true }).click();
  const newRow = page.getByRole('row').filter({ hasText: 'รายการใหม่ · จะบันทึกเข้าสต๊อก' }).filter({ visible: true });
  await newRow.getByRole('spinbutton').last().fill('380');
  await newRow.getByRole('spinbutton').last().press('Tab');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true })).toBeVisible();
  await page.waitForTimeout(1000);
  await app.settle();
  const saved = await app.serverDB();
  const q = saved.quotes[saved.quotes.length - 1];
  const made = saved.stock.filter((s: any) => s.name === NEW_NAME);
  expect(made.map((s: any) => Number(s.qty))).toEqual([0]);
  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
  await expect(page.getByRole('button', { name: 'อนุมัติเอกสาร' })).toBeHidden();
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await app.settle();
  await signOut(page);

  // the head technician cuts it in 4.1
  await app.login('081-555-1234', '11111111');
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: /^ใบเสนอราคาที่รอตัดสต็อก/ }).click();
  await page.getByRole('cell', { name: q.no, exact: true }).filter({ visible: true }).last().click();
  await expect(page.getByText(`รายการมาจากใบเสนอราคา ${q.no}`, { exact: false }).filter({ visible: true })).toBeVisible();
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { name: 'สต๊อกไม่พอ' })).toBeVisible();
  await expect(page.locator('#mAsk')).toContainText(NEW_NAME);
  await page.getByRole('button', { name: 'อนุญาตให้ติดลบ' }).click();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true })).toBeVisible();
  await expect(page.getByText(`เข้าสต๊อกแล้ว · ${made[0].code}`, { exact: true }).filter({ visible: true })).toBeVisible();
  await app.settle();
  const cut = await app.serverDB();
  const sale = cut.stockCuts[cut.stockCuts.length - 1];
  const items = cut.stock.filter((s: any) => s.name === NEW_NAME);
  console.log('S491 cut', JSON.stringify({ sale: sale.no, seller: sale.sellerName, lines: sale.lines.map((l: any) => [l.code, l.qty]), items: items.map((s: any) => [s.code, s.qty]) }));
  expect(items.length, 'no second item').toBe(1);
  expect(Number(items[0].qty)).toBe(-1);
  expect(sale.lines.map((l: any) => l.code)).toEqual([made[0].code]);
  expect(sale.sellerName).toContain('ศักดิ์ชัย');
});
