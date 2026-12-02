import { test, expect } from '../support/test';

// The product picker of a new quotation, used every other way than a click on a suggestion. Screen block 02 (owner
// 2026-12-02, frontend/CHANGES.md 187): the quick search and "รหัสสินค้าเต็ม" became the blank line at the foot of the
// A4 paper: its list moved through with ↓ / ↑ and taken with Enter, closed with Esc; a full code typed and taken with
// ↓ + Enter (Enter with nothing marked makes a new line); "ค้นหาสินค้าละเอียด" with its search box, next / previous page,
// one item chosen, closed.
test('S410 เลือกสินค้าเข้าใบเสนอราคาด้วยแป้นพิมพ์จากบรรทัดว่างบนกระดาษ รหัสสินค้าเต็ม และหน้าค้นหาสินค้าละเอียดพร้อมเปลี่ยนหน้า', async ({ app, page, golden }) => {
  test.slow();
  await app.loginAsOwner();
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('button', { name: '+ สร้างใบเสนอราคาใหม่' }).click();
  await golden.step('ใบเสนอราคาใหม่');

  const lines = page.getByRole('row').filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  const start = await lines.count();

  // The blank line with the keyboard.
  const blank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  const found = page.getByRole('option').filter({ visible: true });
  await blank.fill('กรองแอร์');
  await expect(found.first()).toBeVisible();
  await golden.step('พิมพ์กรองแอร์ในบรรทัดว่าง');
  await blank.press('ArrowDown');
  await blank.press('ArrowDown');
  await blank.press('ArrowUp');
  await golden.step('เลื่อนรายการด้วยลูกศรลง ลง ขึ้น');
  await blank.press('Enter');
  await expect(lines).toHaveCount(start + 1);
  await golden.step('กด Enter เลือกสินค้ารายการแรก');
  await blank.fill('น้ำมันเครื่อง');
  await expect(found.first()).toBeVisible();
  await blank.press('Escape');
  await expect(found).toHaveCount(0);
  await blank.fill('');
  await golden.step('พิมพ์น้ำมันเครื่องแล้วกด Esc ปิดรายการ');

  // A full code: the item with that code comes first; ↓ marks it, Enter takes it.
  await blank.fill('EL-118');
  await expect(found.first()).toContainText('EL-118');
  await blank.press('ArrowDown');
  await blank.press('Enter');
  await expect(lines).toHaveCount(start + 2);
  // (the code of a line is in its box "พิมพ์รหัส"; the text of the row shows the OEM number GS-75D26L)
  await expect(lines.last().getByPlaceholder('พิมพ์รหัส')).toHaveValue('EL-118');
  await expect(lines.last()).toContainText('GS-75D26L');
  await golden.step('พิมพ์รหัสเต็ม EL-118 ลูกศรลงแล้วกด Enter ได้แบตเตอรี่เข้าใบเสนอราคา');

  // The detailed search.
  await page.getByRole('button', { name: 'ค้นหาสินค้าละเอียด' }).filter({ visible: true }).click();
  const dialog = page.getByRole('dialog', { name: 'ค้นหาสินค้าละเอียด' });
  await expect(dialog).toBeVisible();
  await golden.step('หน้าค้นหาสินค้าละเอียด');
  await dialog.getByRole('button', { name: 'ถัดไป' }).click();
  await golden.step('หน้าถัดไป');
  await dialog.getByRole('button', { name: 'ก่อนหน้า' }).click();
  await golden.step('กลับหน้าก่อนหน้า');
  await dialog.getByRole('searchbox', { name: 'ค้นหาในรายการ' }).fill('ผ้าเบรก');
  await golden.step('ค้นหาผ้าเบรก');
  await golden.screen('detail-search');
  await dialog.getByRole('button', { name: 'เลือก BR-001' }).click();
  await expect(lines).toHaveCount(start + 3);
  await golden.step('เลือกผ้าเบรกหน้า BR-001');
  await dialog.getByRole('banner').getByRole('button', { name: 'ปิด', exact: true }).click();
  await expect(dialog).toBeHidden();
  await golden.step('ปิดหน้าค้นหาสินค้าละเอียด ใบเสนอราคามี 3 รายการ');
});
