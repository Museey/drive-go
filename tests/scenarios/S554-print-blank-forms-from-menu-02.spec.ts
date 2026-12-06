import { test, expect } from '../support/test';
import { readFileSync } from 'node:fs';
import { legacyGolden } from '../support/legacy-golden';


// Replaces S401 in the new system (tests/intentional-changes.json; owner 2026-12-04, TEAM-CHANGES.md 5.2 item 37 (FORMS v1): "พิมพ์ฟอร์มเปล่า" stays at menu 02 only ("พิมพ์ฟอร์มเปล่ารับรถ" on its tab bar), the buttons of the other pages are gone; owner 2026-12-05 "ทำทาง ก"):
// the blank-form window is opened with "พิมพ์ฟอร์มเปล่ารับรถ" of menu 02 (the home page and menu 07 have no such button): it opens with the intake form
// ticked (unticked here where the legacy window opened with nothing ticked, or with the count sheet only), and the steps taken while it is used
// have menu 02 as their page. Every other step and expectation is S401's.
const S401 = 'S401-print-all-blank-forms.spec.ts';
// "พิมพ์แบบฟอร์มเปล่า" on the home page: nothing ticked is refused, then all five blank forms (intake, quotation,
// receipt, goods received and the stock count sheet with today's items), two copies each (the count sheet once);
// then from the parts register filtered to one category, the count sheet of that category (its page ends in blank lines).
test('S554 ระบบใหม่ (S401 · พิมพ์ฟอร์มเปล่าเหลือที่เมนู 02): พิมพ์แบบฟอร์มเปล่าทั้ง 5 ชนิด ชนิดละ 2 ชุด จากหน้าแรก (ไม่เลือกแบบฟอร์มจะถูกเตือน) และใบตรวจนับเฉพาะหมวดระบบเบรก', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S401, { app, page, testInfo });
  await app.loginAsOwner();
  // The blank-form window is opened from menu 02 now: a step taken while it is used is the legacy step (its window and
  // messages) with menu 02 as the page behind.
  const legacyFlow: { step: string }[] = JSON.parse(readFileSync(new URL(`../golden/${S401}/flow.json`, import.meta.url), 'utf8'));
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
  await golden.step('หน้าแรก');

  await openForms();
  await page.locator('#mForm').getByRole('checkbox', { name: 'ใบรับรถเข้าซ่อม / บันทึกข้อมูลลูกค้าใหม่' }).uncheck();
  const dialog = page.locator('#mForm');
  await expect(dialog.getByRole('heading', { name: 'พิมพ์แบบฟอร์มเปล่าไปกรอกด้วยมือ' })).toBeVisible();
  await at02('หน้าต่างพิมพ์แบบฟอร์มเปล่า ยังไม่เลือกแบบฟอร์ม');

  await dialog.getByRole('button', { name: 'พิมพ์แบบฟอร์ม' }).click();
  await at02('กดพิมพ์โดยไม่เลือกแบบฟอร์ม');

  for (const label of ['ใบรับรถเข้าซ่อม / บันทึกข้อมูลลูกค้าใหม่', 'ใบเสนอราคา / ใบอนุมัติซ่อม (เปล่า)', 'ใบเสร็จรับเงิน (เปล่า)',
    'ใบรับสินค้า / บันทึกซื้อสินค้า (เปล่า)', 'ใบตรวจนับสต๊อก (พิมพ์รายการปัจจุบัน + ช่องนับจริง)'])
    await dialog.getByRole('checkbox', { name: label }).check();
  await dialog.getByRole('spinbutton').fill('2');
  await at02('เลือกครบ 5 แบบฟอร์ม ชนิดละ 2 ชุด');

  const before = await app.state();
  await dialog.getByRole('button', { name: 'พิมพ์แบบฟอร์ม' }).click();
  await expect(dialog).toBeHidden();
  await at02('กดพิมพ์แบบฟอร์ม');
  await golden.stateChange('print-forms', before);

  await page.emulateMedia({ media: 'print' });
  const stage = page.locator('#printStage');
  // Two copies of each blank form, the count sheet once (with today's items).
  for (const title of ['VEHICLE INTAKE FORM', 'QUOTATION / REPAIR ORDER', 'GOODS RECEIVED NOTE'])
    await expect(stage.getByText(title, { exact: true })).toHaveCount(2);
  await expect(stage.getByText(/^(RECEIPT \/ TAX INVOICE|OFFICIAL RECEIPT)$/)).toHaveCount(2);
  await expect(stage.getByText('STOCK COUNT SHEET', { exact: true }).first()).toBeAttached();
  await page.evaluate(() => window.scrollTo(0, 0));
  await golden.screen('blank-forms-printed');
  await page.emulateMedia({ media: 'screen' });

  // The parts register filtered to ระบบเบรก: its count sheet lists those 5 items, then blank lines to count others.
  await page.getByText('รายการสินค้าคงคลัง', { exact: true }).click();
  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  await page.getByLabel('หมวดอะไหล่').filter({ visible: true }).selectOption({ label: 'ระบบเบรก (5 รายการ)' });
  await golden.step('ทะเบียนอะไหล่เฉพาะหมวดระบบเบรก');
  // The window is opened from menu 02; the count sheet is ticked by hand (menu 07 opened it with the count sheet ticked).
  await openForms();
  await page.locator('#mForm').getByRole('checkbox', { name: 'ใบรับรถเข้าซ่อม / บันทึกข้อมูลลูกค้าใหม่' }).uncheck();
  await dialog.getByRole('checkbox', { name: /ใบตรวจนับสต๊อก/ }).check();
  await expect(dialog.getByRole('checkbox', { name: /ใบตรวจนับสต๊อก/ })).toBeChecked();
  await at02('หน้าต่างพิมพ์แบบฟอร์มเปล่า เลือกใบตรวจนับสต๊อกไว้แล้ว');
  await dialog.getByRole('button', { name: 'พิมพ์แบบฟอร์ม' }).click();
  await expect(dialog).toBeHidden();
  await at02('พิมพ์ใบตรวจนับสต๊อกหมวดระบบเบรก');
  await page.emulateMedia({ media: 'print' });
  await expect(stage.getByText('STOCK COUNT SHEET', { exact: true })).toHaveCount(1);
  await expect(stage.getByText('ผ้าเบรกหน้า Toyota Revo').first()).toBeAttached();
  await page.emulateMedia({ media: 'screen' });
  golden.done();
});
