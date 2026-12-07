import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';
import { legacyGolden, legacyStateChange } from '../support/legacy-golden';

// Replaces S361 in the new system (tests/intentional-changes.json, task 3.3, decision R4-ข): in a VAT-registered shop,
// choosing "ไม่คิด VAT" on the quotation asks "เหตุผลที่ไม่คิด VAT" first (S137); the quotation keeps the reason
// (noVatReason) and the audit line of the save ends with it. The legacy app left VAT off without asking. Every step,
// the screen and every other data change is S361's.
const S361 = 'S361-quotation-edit-sections-presets-tier-totals.spec.ts';
const REASON = 'ลูกค้าเป็นองค์การระหว่างประเทศ ได้รับยกเว้นภาษี';
// The question: a pop-up headed "ไม่คิด VAT" with a box for the reason (S137).
const reasonAsk = (page: Page) => page.locator('div.panel').filter({ has: page.getByRole('heading', { name: 'ไม่คิด VAT', exact: true }) });

test('S579 ระบบใหม่ (แทน S442 · เลือกลูกค้าเดิมกลับ ราคาอะไหล่กลับเป็นระดับราคาของลูกค้า): แก้ไขใบเสนอราคาร่าง เลือกไม่คิด VAT ต้องใส่เหตุผล เอกสารเก็บเหตุผล ส่วนอื่นเหมือนเดิม', async ({ app, page }, testInfo) => {
  test.slow();
  const golden = legacyGolden(S361, { app, page, testInfo });
  await app.loginAsOwner();
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  await page.getByText('MA-QT261000001', { exact: true }).filter({ visible: true }).first().click();
  await expect(page.locator('#qPrev')).toContainText('MA-QT261000001');
  await page.waitForTimeout(400);
  await golden.step('เปิดใบเสนอราคาร่าง MA-QT261000001');
  const before = await app.state();

  // 2: the problem list opens under the field; choose "แอร์ไม่เย็น".
  await page.getByPlaceholder('1.', { exact: true }).click();
  const sug = page.getByRole('listbox').filter({ hasText: 'ทะเบียนปัญหา' });
  await expect(sug).toBeVisible();
  await golden.step('กดช่องปัญหาข้อ 1 รายการจากทะเบียนปัญหาขึ้นใต้ช่อง');
  await page.setViewportSize({ width: 1280, height: 760 });
  await sug.getByRole('option', { name: 'แอร์ไม่เย็น', exact: true }).click();
  await expect(page.getByPlaceholder('1.', { exact: true })).toHaveValue('แอร์ไม่เย็น');
  await golden.step('เลือก "แอร์ไม่เย็น" จากรายการ');

  // 3: two findings, then × removes the second.
  await page.getByPlaceholder('ระบุอาการ / ปัญหาที่ตรวจพบข้อที่ 1', { exact: true }).fill('คอมเพรสเซอร์แอร์มีเสียงดัง');
  await page.getByRole('button', { name: '+ เพิ่มอาการที่ตรวจพบ' }).click();
  await page.getByPlaceholder('ระบุอาการ / ปัญหาที่ตรวจพบข้อที่ 2', { exact: true }).fill('ข้อนี้พิมพ์ผิด');
  await golden.step('พิมพ์อาการที่ตรวจพบ 2 ข้อ');
  await page.getByRole('row').filter({ has: page.getByPlaceholder('ระบุอาการ / ปัญหาที่ตรวจพบข้อที่ 2', { exact: true }) })
    .getByRole('button', { name: '×' }).click();
  await golden.step('กด × ลบอาการข้อ 2');

  // 4: a labour line, then × removes it; the price tier through the drop-down list.
  await page.getByRole('button', { name: '+ ค่าแรง / ค่าบริการ' }).click();
  await golden.step('เพิ่มบรรทัดค่าแรง');
  // (the last row of the paper is the blank line "เพิ่มรายการ", which has no ×)
  await page.locator('#qItems tbody tr').filter({ visible: true }).filter({ has: page.getByRole('button', { name: '×' }) }).last()
    .getByRole('button', { name: '×' }).click();
  await golden.step('กด × ลบบรรทัดค่าแรง');
  const tier = page.getByRole('combobox').filter({ hasText: 'ระดับราคา A' });
  const openTier = async () => { await tier.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await tier.click(); };
  await openTier();
  const list = page.getByRole('listbox').filter({ has: page.getByRole('option', { name: 'ระดับราคา C' }) });
  await expect(list).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(list).toBeHidden();
  await golden.step('เปิดรายการระดับราคา แล้วย่อหน้าต่าง รายการปิดเอง');
  await openTier();
  await list.getByRole('option', { name: 'ระดับราคา A' }).hover();
  await list.getByRole('option', { name: 'ระดับราคา A' }).click();
  await expect(tier).toHaveValue('A');
  await golden.step('เลือกระดับราคา A ราคาอะไหล่เปลี่ยนตาม');

  // 5: technician, proposer, discount, VAT — "ไม่คิด VAT" asks for the reason first ("ตกลง" waits for one).
  await page.getByLabel('ผู้ประเมินอาการซ่อม (ช่างผู้ตรวจ)').filter({ visible: true }).selectOption({ index: 1 });
  await page.getByLabel('ชื่อผู้เสนอซ่อม').filter({ visible: true }).selectOption({ index: 1 });
  await page.getByLabel('ส่วนลด (บาท)').filter({ visible: true }).fill('100');
  const vat = page.getByLabel('ภาษีมูลค่าเพิ่ม').filter({ visible: true });
  await vat.selectOption({ label: 'ไม่คิด VAT' });
  const ask = reasonAsk(page);
  await expect(ask.getByText('เหตุผลที่ไม่คิด VAT', { exact: true })).toBeVisible();
  await expect(ask.getByRole('button', { name: 'ตกลง', exact: true })).toBeDisabled();
  await expect(vat).toHaveValue('7');
  await ask.getByRole('textbox').fill(REASON);
  await ask.getByRole('button', { name: 'ตกลง', exact: true }).click();
  await expect(ask).toBeHidden();
  await expect(vat).toHaveValue('0');
  await golden.step('เลือกช่างผู้ประเมิน ผู้เสนอซ่อม ส่วนลด 100 บาท ไม่คิด VAT');

  // Print options above the document.
  await page.getByLabel('รหัสสินค้าบนเอกสาร').filter({ visible: true }).selectOption({ index: 1 });
  await page.getByLabel('ข้อมูลสำหรับการชำระเงิน').filter({ visible: true }).selectOption({ index: 1 });
  await page.getByLabel(/ไม่แสดงหัวเอกสาร/).filter({ visible: true }).check();
  await golden.step('ตั้งตัวเลือกการพิมพ์: รหัสสินค้า ธนาคาร ไม่แสดงหัวเอกสาร');
  await golden.screen('quote-edited');

  // "ล้างลูกค้าที่เลือก", then the same customer again.
  const custName = await page.getByPlaceholder('พิมพ์ชื่อ / เบอร์โทร / ทะเบียนรถ').filter({ visible: true }).first().inputValue();
  await page.getByRole('button', { name: 'ล้างลูกค้าที่เลือก' }).click();
  await golden.step('กดล้างลูกค้าที่เลือก');
  const cust = page.getByPlaceholder('พิมพ์ชื่อ / เบอร์โทร / ทะเบียนรถ').filter({ visible: true }).first();
  await cust.fill(custName.split(' · ')[0]);
  await cust.press('Enter');
  await expect(cust).toHaveValue(custName);
  await golden.step('เลือกลูกค้าเดิมกลับเข้ามา');

  await page.getByRole('toolbar', { name: 'เครื่องมือเอกสาร' }).getByRole('button', { name: 'บันทึก', exact: true }).click();
  await app.settle();
  await golden.step('บันทึกใบเสนอราคา');
  // S361's change, with the reason kept on the quotation and named in the audit line of the save.
  const legacy = JSON.parse(legacyStateChange(S361, 'save-quote'));
  expect(legacy['DB.audit'].added[0].note).toBe('ยอดรวม 7,250.00 บาท');
  // Round 33 (owner 2026-12-06 "แก้ 4"): choosing the customer again puts the price level back to the customer's AND the
  // stock line back at that level's price (EL-101 6,800.00, as it was saved) — in S442 the level box went back but the line
  // kept level A's 7,350.00. So the line does not change and the total is 6,700.00.
  expect(legacy['DB.quotes[MA-QT261000001].items'].added[0]).toMatchObject({ code: 'EL-101', price: 7350 });
  legacy['DB.audit'].added[0].note = `ยอดรวม 6,700.00 บาท · ไม่คิด VAT: ${REASON}`;
  await golden.stateChange('save-quote', before, { 'DB.audit': legacy['DB.audit'], 'DB.quotes[MA-QT261000001].noVatReason': [null, REASON], 'DB.quotes[MA-QT261000001].items': undefined });
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await app.settle();
  await golden.step('ปิดหน้าต่าง');
  golden.done();
});
