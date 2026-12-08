import { test, expect } from '../support/test';


// Has its own goldens since 2026-12-08 (recorded from the new system, owner's decision in docs/NOTES.md): the replaced
// scenario's goldens are no longer read. What follows says what changed on purpose from it.
// Replaces S483 in the new system (tests/intentional-changes.json; owner 2026-12-04, TEAM-CHANGES.md 5.2: menu 07 opens at the tab "รายการสินค้าและรายงาน" (the form is the tab "+ เพิ่มสินค้า"); owner 2026-12-05 "ทำทาง ก"):
// menu 07 opens at the tab "รายการสินค้าและรายงาน"; "+ เพิ่มอะไหล่" is on the tab "+ เพิ่มสินค้า", pressed first.
// Menu 07 search: Enter on a whole product code shows "พบ <code> — <name> · คงเหลือ …" (owner 2026-12-05 round 31, BARCODE v1): the message is part of the step after the Enter.
// Replaces S35 in the new system (tests/intentional-changes.json; owner 2026-12-01 "ทำแบบ ก ครับ", frontend/CHANGES.md 186):
// the form of a new part has the picture button "อัปโหลดรูป" at its top (S482 checks what it does).

test('S531 ระบบใหม่ (S483 · เมนู 07 เปิดที่รายการสินค้า): เพิ่มอะไหล่ใหม่ (S35) หน้ารายละเอียดสินค้ามีปุ่มอัปโหลดรูป ที่เหลือเหมือนเดิม', async ({ app, page, golden }) => {
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  await page.getByText('รายการสินค้าคงคลัง', { exact: true }).click();
  // menu 07 opens at its list (owner 2026-12-04): the form with "+ เพิ่มอะไหล่" is the tab "+ เพิ่มสินค้า"
  await page.getByRole('tab', { name: '+ เพิ่มสินค้า' }).click();
  await golden.step('ทะเบียนอะไหล่');

  await page.getByRole('button', { name: '+ เพิ่มอะไหล่' }).click();
  await golden.step('หน้ารายละเอียดสินค้า (เพิ่มรายการใหม่)');
  const pictureButton = page.locator('#mStock').getByRole('button', { name: 'อัปโหลดรูป', exact: true });
  await expect(pictureButton).toBeVisible();

  await page.getByLabel('รหัสสินค้าของอู่ *').filter({ visible: true }).fill('BR-030');
  await page.getByLabel('รหัสสินค้าอ้างอิง (OEM)').filter({ visible: true }).fill('04465-0K290');
  await page.getByLabel('ชื่อสินค้า *').filter({ visible: true }).fill('ผ้าเบรกหน้า Isuzu D-Max');
  await page.getByRole('combobox')
    .filter({ has: page.getByRole('option', { name: 'ระบบเบรก', exact: true }) })
    .filter({ hasNot: page.getByRole('option', { name: /ทุกหมวด/ }) })
    .filter({ visible: true })
    .selectOption('ระบบเบรก');
  await page.getByLabel('ราคาซื้อ (ต้นทุน)').filter({ visible: true }).fill('900');
  const margin = page.getByPlaceholder('กำไร %').filter({ visible: true });
  await margin.nth(0).fill('75');
  await margin.nth(1).fill('60');
  await margin.nth(2).fill('50');
  await page.getByLabel('ปริมาณคงคลัง').filter({ visible: true }).fill('6');
  await page.getByLabel('Min — จุดสั่งซื้อ (เตือนสีเหลือง)').filter({ visible: true }).fill('2');
  await page.getByLabel('Max — ระดับสูงสุด (เตือนสีแดงอ่อน)').filter({ visible: true }).fill('10');
  await golden.step('กรอกรหัส ชื่อ หมวด ต้นทุน 900 กำไร 75/60/50% ยอด 6 ชิ้น');
  await golden.screen('item-filled');

  const before = await app.state();
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await golden.step('หลังกดบันทึก');
  await golden.stateChange('save-item', before);

  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  await page.getByPlaceholder('พิมพ์คำค้น: รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์').filter({ visible: true }).fill('BR-030');
  await page.getByPlaceholder('พิมพ์คำค้น: รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์').filter({ visible: true }).press('Enter');
  await golden.step('ค้นหา BR-030 ในทะเบียนอะไหล่');
  await golden.screen('item-in-list');
});
