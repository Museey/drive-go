// Screen block 05 (owner 2026-12-02, frontend/CHANGES.md 187) on forms only the new system has: in the credit note
// form Enter goes to the next field and saves nothing; in the box of "ล้างข้อมูลทั้งหมด" (type "confirm", S134) Enter
// with a word that is not "confirm" neither wipes nor gets round the word.
import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

const form = (page: Page) => page.locator('div.panel').filter({ has: page.getByRole('heading', { name: /ใบลดหนี้/ }) });

test('S493 ระบบใหม่: กด Enter ในฟอร์มใบลดหนี้ไปช่องถัดไปไม่บันทึกเอง และช่องพิมพ์ confirm ก่อนล้างข้อมูลกด Enter ไม่ข้ามเงื่อนไข', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'the credit note and the "confirm" word are the new system\'s');
  await app.loginAsOwner();
  const start = (await app.state()).DB;

  // credit note for a paid sale (as S266): quantity, Enter → the next field (what goes back to stock), Shift+Enter
  // from the reason → that field again; Enter in the reason saves nothing
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('tab', { name: '4.6 ใบกำกับภาษี' }).click();
  await page.getByRole('button', { name: '+ ออกใบลดหนี้' }).click();
  await form(page).getByLabel('ค้นหาเลขที่ใบตัดสต็อก / ใบกำกับภาษี / ชื่อลูกค้า').fill('MA-SA261000010');
  await form(page).getByRole('row').filter({ hasText: 'MA-SA261000010' }).getByRole('button', { name: 'เลือก' }).click();
  const qty = form(page).getByRole('spinbutton', { name: 'จำนวนที่คืน BR-001' });
  const kind = form(page).getByRole('combobox', { name: 'สินค้าที่คืน BR-001' });
  const why = form(page).getByLabel('เหตุผล (ต้องกรอก)');
  await qty.fill('1');
  await qty.press('Enter');
  await expect(kind).toBeFocused();
  await why.click();
  await page.keyboard.type('ลูกค้าคืนของ');
  await page.keyboard.press('Enter');
  await expect(form(page).getByRole('button', { name: 'บันทึกใบลดหนี้' })).toBeVisible();
  await why.click();
  await page.keyboard.press('Shift+Enter');
  await expect(kind).toBeFocused();
  await expect(qty).toHaveValue('1');
  await expect(why).toHaveValue('ลูกค้าคืนของ');
  await expect(form(page).getByRole('button', { name: 'บันทึกใบลดหนี้' })).toBeVisible();
  expect((await app.state()).DB.creditNotes?.length || 0, 'Enter saved no credit note').toBe(start.creditNotes?.length || 0);
  await form(page).getByRole('button', { name: 'ปิด' }).click();

  // "ล้างข้อมูลทั้งหมด": a word that is not "confirm", then Enter: nothing happens, the button stays off
  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  await page.getByRole('button', { name: 'ล้างข้อมูลทั้งหมด' }).click();
  const wordBox = page.getByPlaceholder('พิมพ์ confirm เพื่อยืนยัน', { exact: true });
  const wipeButton = page.getByRole('button', { name: 'ล้างข้อมูล', exact: true });
  await wordBox.fill('confi');
  await wordBox.press('Enter');
  await wordBox.press('Enter');
  await expect(page.getByText('ล้างข้อมูลทั้งหมดออกจากระบบ?', { exact: true })).toBeVisible();
  await expect(wipeButton).toBeDisabled();
  await expect(wordBox).toBeFocused();
  await page.getByRole('button', { name: 'ไม่ล้าง', exact: true }).click();
  await app.settle();
  const after = (await app.state()).DB;
  expect(after.stock.length).toBe(start.stock.length);
  expect(after.stockCuts.length).toBe(start.stockCuts.length);
});
