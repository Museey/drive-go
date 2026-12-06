import { test, expect } from '../support/test';
import { readFileSync } from 'node:fs';
import { legacyGolden } from '../support/legacy-golden';


// Replaces S320 in the new system (tests/intentional-changes.json; owner 2026-12-04, TEAM-CHANGES.md 5.2 item 37 (FORMS v1): "พิมพ์ฟอร์มเปล่า" stays at menu 02 only ("พิมพ์ฟอร์มเปล่ารับรถ" on its tab bar), the buttons of the other pages are gone; owner 2026-12-05 "ทำทาง ก"):
// menu 07 has no "พิมพ์แบบฟอร์ม" button: the blank count sheet is printed from the blank-form window of menu 02 (intake form unticked,
// count sheet ticked by hand), and those two steps have menu 02 as their page; then back to menu 07. Every other step and expectation is S320's.
const S320 = 'S320-stock-report-print-and-blank-count-form.spec.ts';
// Buttons of the parts register (07) no other scenario pressed: "พิมพ์แบบฟอร์ม" (the blank count sheet), the category
// drop-down "หมวดอะไหล่" above the register, and "พิมพ์รายงานสินค้าคงเหลือ" with every choice of its window
// (category, scope, sort, direction, grouping): the line under the choices counts what will be printed.
test('S555 ระบบใหม่ (S320 · พิมพ์ฟอร์มเปล่าเหลือที่เมนู 02): พิมพ์ใบตรวจนับเปล่า เลือกหมวดในทะเบียนอะไหล่ แล้วพิมพ์รายงานสินค้าคงเหลือตามเงื่อนไข', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S320, { app, page, testInfo });
  test.slow();
  await app.loginAsOwner();
  // The blank-form window is opened from menu 02 now: a step taken while it is used is the legacy step (its window and
  // messages) with menu 02 as the page behind.
  const legacyFlow: { step: string }[] = JSON.parse(readFileSync(new URL(`../golden/${S320}/flow.json`, import.meta.url), 'utf8'));
  const at02 = async (label: string) => {
    await app.settle();
    expect({ step: label, ...(await app.signature()) }).toEqual({ ...legacyFlow.find(s => s.step === label), page: ['02 ข้อมูลลูกค้า ›', 'รายชื่อลูกค้า'] });
    golden.skip(label);
  };
  const openForms = async () => {
    await page.getByRole('button', { name: '02 ข้อมูลลูกค้า' }).click();
    await page.getByRole('button', { name: 'พิมพ์ฟอร์มเปล่ารับรถ' }).click();
    // from menu 02 the intake form is ticked
    await expect(page.locator('#mForm').getByRole('checkbox', { name: 'ใบรับรถเข้าซ่อม / บันทึกข้อมูลลูกค้าใหม่' })).toBeChecked();
  };
  await page.getByText('รายการสินค้าคงคลัง', { exact: true }).click();
  // The print buttons are on the tab of the category summary.
  await page.getByRole('tab', { name: 'สรุปจำนวนและมูลค่า' }).click();
  await golden.step('ทะเบียนอะไหล่ แท็บสรุปจำนวนและมูลค่า');

  // Blank count sheet: the window opens with the count sheet ticked.
  await openForms();
  await page.locator('#mForm').getByRole('checkbox', { name: 'ใบรับรถเข้าซ่อม / บันทึกข้อมูลลูกค้าใหม่' }).uncheck();
  await page.locator('#mForm').getByRole('checkbox', { name: /ใบตรวจนับ/ }).check();
  await expect(page.getByRole('checkbox', { name: /ใบตรวจนับ/ })).toBeChecked();
  await at02('กดพิมพ์แบบฟอร์ม ใบตรวจนับถูกติ๊กไว้');
  let before = await app.state();
  await page.locator('#mForm').getByRole('button', { name: 'พิมพ์แบบฟอร์ม' }).click();
  await at02('พิมพ์ใบตรวจนับเปล่า');
  await golden.stateChange('print-blank-count', before);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#printStage').getByText('อะไหล่แอร์').first()).toBeVisible();
  await page.emulateMedia({ media: 'screen' });

  // Back to menu 07: the category drop-down of the register.
  await page.getByText('รายการสินค้าคงคลัง', { exact: true }).click();
  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  await page.getByRole('combobox', { name: 'หมวดอะไหล่', exact: true }).selectOption({ label: 'ระบบเบรก (5 รายการ)' });
  await golden.step('เลือกหมวดระบบเบรกในทะเบียนอะไหล่');

  // Inventory report: opens on the category chosen in the register.
  await page.getByRole('tab', { name: 'สรุปจำนวนและมูลค่า' }).click();
  await page.getByRole('button', { name: 'พิมพ์รายงานสินค้าคงเหลือ' }).click();
  const info = page.locator('#rpInfo');
  await expect(info).toContainText('จะพิมพ์');
  await golden.step('หน้าต่างพิมพ์รายงานสินค้าคงเหลือ (หมวดระบบเบรก)');
  await page.getByRole('combobox', { name: 'ขอบเขตรายการ' }).selectOption({ label: 'พิมพ์เฉพาะที่ของหมด / ติดลบ' });
  await golden.step('ขอบเขต: เฉพาะที่ของหมด');
  await page.getByRole('combobox', { name: 'ขอบเขตรายการ' }).selectOption({ label: 'พิมพ์เฉพาะที่ถึงจุดสั่งซื้อ (Min)' });
  await golden.step('ขอบเขต: เฉพาะที่ถึงจุดสั่งซื้อ');
  await page.getByRole('combobox', { name: 'ขอบเขตรายการ' }).selectOption({ label: 'พิมพ์เฉพาะสินค้าค้างสต๊อก (Dead stock)' });
  await golden.step('ขอบเขต: สินค้าค้างสต๊อก');
  await page.getByRole('combobox', { name: 'ขอบเขตรายการ' }).selectOption({ label: 'พิมพ์เฉพาะที่มีสินค้าคงเหลือ' });
  await page.getByRole('combobox', { name: 'หมวดอะไหล่ที่ต้องการพิมพ์' }).selectOption({ value: '' });
  await golden.step('ทุกหมวด เฉพาะที่มีสินค้าคงเหลือ');
  for (const sort of ['จำนวนคงเหลือ', 'รหัสสินค้า', 'ชื่อสินค้า', 'พื้นที่จัดเก็บ (LO)']) {
    await page.getByRole('combobox', { name: 'เรียงลำดับตาม' }).selectOption({ label: sort });
  }
  await page.getByRole('combobox', { name: 'ทิศทางการเรียง' }).selectOption({ label: 'จากน้อยไปหามาก' });
  await golden.step('เรียงตามพื้นที่จัดเก็บ จากน้อยไปหามาก');
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).last().click();
  await golden.step('ปิดหน้าต่างรายงาน');

  // Again, sorted by value, grouped by category, printed.
  await page.getByRole('button', { name: 'พิมพ์รายงานสินค้าคงเหลือ' }).click();
  await page.getByRole('combobox', { name: 'หมวดอะไหล่ที่ต้องการพิมพ์' }).selectOption({ value: '' });
  await page.getByRole('combobox', { name: 'ขอบเขตรายการ' }).selectOption({ label: 'พิมพ์เฉพาะที่มีสินค้าคงเหลือ' });
  await page.getByRole('combobox', { name: 'รูปแบบการจัดกลุ่ม' }).selectOption({ label: 'แยกกลุ่มตามหมวด พร้อมยอดรวมแต่ละหมวด' });
  await golden.step('ทุกหมวด เฉพาะที่มีของ แยกกลุ่มตามหมวด');
  before = await app.state();
  await page.getByRole('button', { name: 'พิมพ์รายงาน', exact: true }).click();
  await golden.step('กดพิมพ์รายงาน');
  await golden.stateChange('print-report', before);
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('#printStage').getByText('รายงานสินค้าคงเหลือ').first()).toBeVisible();
  await expect(page.locator('#printStage').getByText('รวมหมวด ระบบเบรก').first()).toBeVisible();
  await golden.screen('stock-report-printed');
  await page.emulateMedia({ media: 'screen' });

  // Nothing to print: a category with no stock, only items in stock.
  await page.getByRole('button', { name: 'พิมพ์รายงานสินค้าคงเหลือ' }).click();
  await page.getByRole('combobox', { name: 'หมวดอะไหล่ที่ต้องการพิมพ์' }).selectOption({ label: 'อื่น ๆ (1 รายการ)' });
  await page.getByRole('combobox', { name: 'ขอบเขตรายการ' }).selectOption({ label: 'พิมพ์เฉพาะที่มีสินค้าคงเหลือ' });
  await page.getByRole('button', { name: 'พิมพ์รายงาน', exact: true }).click();
  await golden.step('หมวดอื่น ๆ ไม่มีของคงเหลือ กดพิมพ์ ระบบบอกว่าไม่มีสินค้าตรงเงื่อนไข');
  golden.done();
});
