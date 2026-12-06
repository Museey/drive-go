import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';


// Replaces S363 in the new system (tests/intentional-changes.json; owner 2026-12-04, TEAM-CHANGES.md 5.2 item 36: the same search card on every register, searching with Enter in its box (no "ค้นหาข้อมูล" button); owner 2026-12-05 "ทำทาง ก"):
// the registers have one search card without the old "ค้นหาข้อมูล" button: where the scenario pressed that button
// it presses Enter in the search box. Every other step and expectation is S363's.
// A search made while a date range is chosen looks in every date and says so (owner 2026-12-04 round 12, SEARCHFIX): the message is checked at that step.
// "พิมพ์ฟอร์มเปล่า" is at menu 02 only (FORMS v1): the page has no such button, checked; that step is left out.
const S363 = 'S363-receipt-registers-search-and-old-documents.spec.ts';
// Search controls of the 04 registers no other scenario used (docs/BEHAVIORS.md): "ค้นหาข้อมูล" of 4.1, 4.2, 4.3,
// both tabs of 4.4 and 4.6; Enter in the search box and the state / channel filters of 4.1; Enter in the search box of
// 4.6; and in "ดูเอกสารเดิม" (the old 4.1 register): Enter, "ค้นหาข้อมูล", "พิมพ์ฟอร์มเปล่า" and
// "+ สร้างใบเสร็จรับเงิน / ใบแจ้งหนี้" (which opens the sale window).
test('S514 ระบบใหม่ (S363 · การ์ดค้นหาแบบเดียวกัน): ค้นหาในทะเบียน 4.1–4.6 และหน้าเอกสารเดิม: ปุ่มค้นหาข้อมูล Enter ตัวกรองสถานะ/ช่องทาง ฟอร์มเปล่า และสร้างใบเสร็จ', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S363, { app, page, testInfo });
  test.slow();
  await app.loginAsOwner();
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await golden.step('หน้า 4.1 ตัดสต็อกสินค้า');
  const shown = () => page.locator('.view.on table tbody tr').filter({ visible: true });
  const find = () => page.getByRole('textbox', { name: 'ค้นหาข้อมูล' }).filter({ visible: true }).first();

  // 4.1: all dates, a number + Enter, state, channel, then the button.
  await page.locator('#scutDateMode').selectOption({ label: 'เลือกทั้งหมด' });
  const search = page.getByPlaceholder(/^ค้นหา เลขที่ \/ ลูกค้า \/ ใบเสนอ/).filter({ visible: true });
  await search.fill('MA-SA261000005');
  await search.press('Enter');
  await expect(shown().filter({ hasText: 'MA-SA261000005' })).toHaveCount(1);
  await golden.step('4.1 พิมพ์ MA-SA261000005 แล้วกด Enter');
  await search.fill('');
  await page.getByLabel(/สถานะ/).filter({ visible: true }).filter({ has: page.getByRole('option', { name: 'รอชำระ / ชำระบางส่วน' }) })
    .selectOption({ label: 'รอชำระ / ชำระบางส่วน' });
  await golden.step('4.1 เลือกสถานะ รอชำระ / ชำระบางส่วน');
  await page.locator('select').filter({ visible: true }).filter({ has: page.getByRole('option', { name: 'ขายหน้าร้าน' }) })
    .selectOption({ label: 'ขายหน้าร้าน' });
  await golden.step('4.1 เลือกช่องทาง ขายหน้าร้าน');
  await find().press('Enter');
  await golden.step('4.1 กดค้นหาข้อมูล');

  // 4.2, 4.3, 4.4 (both tabs): "ค้นหาข้อมูล".
  for (const sub of ['4.2 ใบแจ้งหนี้', '4.3 ใบเสร็จรับเงิน', '4.4 ใบหัก ณ ที่จ่าย']) {
    await page.getByRole('tab', { name: sub }).click();
    await find().press('Enter');
    await golden.step(sub + ' กดค้นหาข้อมูล');
  }
  await page.getByText('เราหักผู้ขาย', { exact: true }).filter({ visible: true }).click();
  await find().press('Enter');
  await golden.step('4.4 แท็บเราหักผู้ขาย กดค้นหาข้อมูล');

  // 4.6: Enter in the search box, then the button.
  await page.getByRole('tab', { name: '4.6 ใบกำกับภาษี' }).click();
  const taxSearch = page.locator('.view.on input[type="text"]').filter({ visible: true }).last();
  await taxSearch.fill('MA-TX261000002');
  await taxSearch.press('Enter');
  // the search looks in every date and says so (owner 2026-12-04 round 12): checked here, the step is compared without the message
  await app.settle();
  expect((await app.signature() as { messages: string[] }).messages).toEqual(['ค้นหาจากทุกวันที่ — เปลี่ยน "ช่วงวันที่" เป็น "เลือกทั้งหมด" ให้แล้ว']);
  await golden.step('4.6 พิมพ์ MA-TX261000002 แล้วกด Enter');
  await taxSearch.fill('');
  await find().press('Enter');
  await golden.step('4.6 ล้างคำค้นแล้วกดค้นหาข้อมูล');

  // 4.3 → "ดูเอกสารเดิม": the old register.
  await page.getByRole('tab', { name: '4.3 ใบเสร็จรับเงิน' }).click();
  await page.getByRole('button', { name: /ดูเอกสารเดิม/ }).click();
  await golden.step('ดูเอกสารเดิม (ใบแจ้งหนี้ / ใบเสร็จรับเงินแบบเดิม)');
  const oldSearch = page.getByPlaceholder('ค้นหา เลขที่ / ชื่อลูกค้า + Enter').filter({ visible: true });
  await oldSearch.fill('สมชาย');
  await oldSearch.press('Enter');
  // the search looks in every date and says so (owner 2026-12-04 round 12): checked here, the step is compared without the message
  await app.settle();
  expect((await app.signature() as { messages: string[] }).messages).toEqual(['ค้นหาจากทุกวันที่ — เปลี่ยน "ช่วงวันที่" เป็น "เลือกทั้งหมด" ให้แล้ว']);
  await golden.step('เอกสารเดิม พิมพ์ "สมชาย" แล้วกด Enter');
  await oldSearch.fill('');
  await find().press('Enter');
  await golden.step('เอกสารเดิม กดค้นหาข้อมูล');
  // "พิมพ์ฟอร์มเปล่า" is at menu 02 only (owner 2026-12-04, FORMS v1): this page has no such button any more; the legacy step is left out
  await expect(page.getByRole('button', { name: 'พิมพ์ฟอร์มเปล่า' }).filter({ visible: true })).toHaveCount(0);

  golden.skip('กดพิมพ์ฟอร์มเปล่า');
  await page.getByRole('button', { name: '+ สร้างใบเสร็จรับเงิน / ใบแจ้งหนี้' }).click();
  await app.settle();
  await golden.step('กดสร้างใบเสร็จรับเงิน / ใบแจ้งหนี้ ระบบเปิดหน้าต่างขาย');
  await golden.screen('sale-window');
  golden.done();
});
