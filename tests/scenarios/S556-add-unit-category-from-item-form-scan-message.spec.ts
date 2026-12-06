import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';
import type { Locator } from '@playwright/test';


// Replaces S50 in the new system (tests/intentional-changes.json; owner 2026-12-05 round 31, TEAM-CHANGES.md 5.23 (BARCODE v1): menu 07's search box says what a whole product code / OEM / barcode found when Enter is pressed; owner 2026-12-05 "ทำทาง ก"):
// menu 07's search box, Enter on a whole product code, shows "พบ <code> — <name> · คงเหลือ …" (barcode scanning):
// the message is checked right after the Enter and the step is compared without it. Every other step and expectation is S50's.
const S50 = 'S50-add-unit-category-from-item-form.spec.ts';
// A register sizes its columns from the rows it has drawn, a moment after drawing them, and never narrows them
// again. Before a search narrows the list, wait until a column header has stopped moving (1 s); otherwise the
// column widths (and so the screenshots) depend on timing.
async function waitUntilStill(header: Locator) {
  let last = '', still = 0;
  await expect.poll(async () => {
    const box = JSON.stringify(await header.boundingBox());
    still = box === last ? still + 1 : 0;
    last = box;
    return still;
  }, { intervals: [250], timeout: 60_000 }).toBeGreaterThanOrEqual(4);
}

test('S556 ระบบใหม่ (S50 · ยิงบาร์โค้ดที่ช่องค้นหาเมนู 07): เพิ่มหน่วยนับ "ขวด" และหมวด "น้ำยาและสารเคมี" จากหน้ารายละเอียดสินค้า แล้วย้ายน้ำยาล้างระบบเชื้อเพลิงไปใช้', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S50, { app, page, testInfo });
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  await page.getByText('รายการสินค้าคงคลัง', { exact: true }).click();
  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  await expect(page.getByText('พบ 52 รายการ · แสดง 1–10 · หน้า 1/6').first()).toBeVisible();
  await waitUntilStill(page.getByText('5 · ราคาขาย A', { exact: true }).filter({ visible: true }));
  await golden.step('ทะเบียนอะไหล่');
  const search = page.getByPlaceholder('พิมพ์คำค้น: รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์').filter({ visible: true });
  await search.fill('MS-995');
  await search.press('Enter');
  // menu 07 search: Enter on a whole product code says what was found (owner 2026-12-05, BARCODE v1): checked here, the step is compared without it
  await app.settle();
  expect((await app.signature() as { messages: string[] }).messages).toEqual(['พบ MS-995 — น้ำยาล้างระบบเชื้อเพลิง · คงเหลือ 0 ชิ้น']);
  await page.getByText('MS-995', { exact: true }).filter({ visible: true }).click();
  await expect(page.getByPlaceholder('เพิ่มหน่วยนับใหม่')).toBeVisible();
  await golden.step('เปิดรายละเอียดสินค้า MS-995 น้ำยาล้างระบบเชื้อเพลิง');

  // The unit and category boxes of this form are the selects that offer "ชิ้น" / "อะไหล่เบ็ดเตล็ด".
  const unit = page.getByRole('combobox').filter({ has: page.getByRole('option', { name: 'กิโลกรัม', exact: true }) }).filter({ visible: true });
  const cat = page.getByRole('combobox')
    .filter({ has: page.getByRole('option', { name: 'อะไหล่เบ็ดเตล็ด', exact: true }) })
    .filter({ hasNot: page.getByRole('option', { name: /ทุกหมวด/ }) })
    .filter({ visible: true });
  await expect(unit).toHaveValue('ชิ้น');
  await expect(cat).toHaveValue('อะไหล่เบ็ดเตล็ด');

  const before = await app.state();
  await page.getByPlaceholder('เพิ่มหน่วยนับใหม่').fill('ขวด');
  await page.getByRole('button', { name: '+ เพิ่ม', exact: true }).click();
  await expect(unit).toHaveValue('ขวด');
  await golden.step('กด + เพิ่ม หน่วยนับ "ขวด"');

  await page.getByPlaceholder('เพิ่มหมวดอะไหล่ใหม่ เช่น อะไหล่ระบบไฟฟ้า EV').fill('น้ำยาและสารเคมี');
  await page.getByRole('button', { name: '+ เพิ่มหมวด', exact: true }).filter({ visible: true }).click();
  await expect(cat).toHaveValue('น้ำยาและสารเคมี');
  await golden.step('กด + เพิ่มหมวด "น้ำยาและสารเคมี"');
  // Both are saved at once, before the item itself is saved.
  await golden.stateChange('add-unit-and-category', before);
  await golden.screen('item-form-new-unit-category');

  const beforeSave = await app.state();
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByPlaceholder('เพิ่มหน่วยนับใหม่')).toBeHidden();
  await golden.step('หลังกดบันทึกสินค้า');
  await golden.stateChange('save-item', beforeSave);

  const row = page.getByRole('row').filter({ hasText: 'น้ำยาล้างระบบเชื้อเพลิง' }).filter({ visible: true });
  await expect(row).toContainText('น้ำยาและสารเคมี');
  await expect(row).toContainText('ขวด');
  await row.scrollIntoViewIfNeeded();
  await golden.step('ทะเบียนอะไหล่แสดงหมวดและหน่วยใหม่');
  await golden.screen('item-in-register');
  golden.done();
});
