import { test, expect } from '../support/test';
import { uiName } from '../support/approved-renames.mjs';

// The product picker that still has its quick search and full-code box after the screen blocks (owner 2026-12-02):
// the quotation / sale / goods receipt use the blank line on the A4 paper instead (S410), but the internal issue,
// receipt and claim keep "ค้นหาสินค้าเร็ว", "รหัสสินค้าเต็ม / ค้นหาละเอียด" and the magnifier "ค้นหาสินค้าละเอียด".
// Used here on a new internal issue, all by keyboard except the magnifier: ↓ ↓ ↑ and Enter in the quick search, Esc
// closes its list; a code that is not full + Enter (message), the full code + Enter (line added); the detailed
// search opened and closed. Nothing is saved.
test('S495 เลือกสินค้าเข้าใบเบิกใช้ภายในด้วยแป้นพิมพ์ ค้นหาสินค้าเร็ว รหัสสินค้าเต็ม และเปิดปิดหน้าค้นหาสินค้าละเอียด', async ({ app, page, golden }) => {
  await app.loginAsOwner();
  await page.getByText(uiName('สต๊อกอะไหล่'), { exact: true }).click();
  await page.getByRole('tab', { name: 'เบิกใช้ภายใน' }).click();
  await page.getByRole('button', { name: '+ สร้างใบเบิกใหม่' }).click();
  await golden.step('ใบเบิกของใหม่');

  const lines = page.getByRole('row').filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  const start = await lines.count();

  // Quick search with the keyboard.
  const quick = page.getByRole('combobox', { name: 'ค้นหาสินค้าเร็ว' }).filter({ visible: true });
  const found = page.getByRole('listbox', { name: 'สินค้าที่พบ' }).filter({ visible: true }).getByRole('option');
  await quick.fill('กรองแอร์');
  await expect(found.first()).toBeVisible();
  await golden.step('พิมพ์กรองแอร์ในค้นหาสินค้าเร็ว');
  await quick.press('ArrowDown');
  await quick.press('ArrowDown');
  await quick.press('ArrowUp');
  await expect(found.first()).toHaveAttribute('aria-selected', 'true');
  await golden.step('เลื่อนรายการด้วยลูกศรลง ลง ขึ้น');
  await quick.press('Enter');
  await expect(lines).toHaveCount(start + 1);
  await golden.step('กด Enter เลือกสินค้ารายการแรก');
  await quick.fill('น้ำมันเครื่อง');
  await expect(found.first()).toBeVisible();
  await quick.press('Escape');
  await expect(found).toHaveCount(0);
  await golden.step('พิมพ์น้ำมันเครื่องแล้วกด Esc ปิดรายการ');

  // A full code.
  const exact = page.getByLabel('รหัสสินค้าเต็ม / ค้นหาละเอียด').filter({ visible: true });
  await exact.fill('EL-11');
  await exact.press('Enter');
  await expect(page.getByText('ไม่พบรหัสสินค้าตรงกัน กรุณาพิมพ์รหัสเต็ม').filter({ visible: true })).toBeVisible();
  await golden.step('พิมพ์รหัสไม่เต็ม EL-11 แล้วกด Enter');
  await exact.fill('EL-118');
  await exact.press('Enter');
  await expect(lines).toHaveCount(start + 2);
  await expect(lines.last().getByPlaceholder('พิมพ์รหัส')).toHaveValue('EL-118');
  await golden.step('พิมพ์รหัสเต็ม EL-118 แล้วกด Enter ได้แบตเตอรี่เข้าใบเบิก');

  // The detailed search, opened and closed.
  await page.getByRole('button', { name: 'ค้นหาสินค้าละเอียด' }).filter({ visible: true }).click();
  const dialog = page.getByRole('dialog', { name: 'ค้นหาสินค้าละเอียด' });
  await expect(dialog).toBeVisible();
  await golden.step('หน้าค้นหาสินค้าละเอียด');
  await dialog.getByRole('banner').getByRole('button', { name: 'ปิด', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(lines).toHaveCount(start + 2);
  await golden.step('ปิดหน้าค้นหาสินค้าละเอียด ใบเบิกมี 2 รายการ');
});
