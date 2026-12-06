// Screen block 05 (owner 2026-12-02, frontend/CHANGES.md 187): in a form, Enter goes to the next field as Tab does and
// Shift+Enter to the one before; a search box keeps its own Enter; nothing is saved by it. The product form (07) and the
// customer form (02), as the legacy app with the same blocks does them.
import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';


// Replaces S492 in the new system (tests/intentional-changes.json; owner 2026-12-04, TEAM-CHANGES.md 5.2 item 35 (CUSTTAB v2): one tab bar at the top of 01 and 02; owner 2026-12-05 "ทำทาง ก"):
// menu 02 has one tab bar at its top (the legacy app had the sub-menu "รายชื่อลูกค้า" and a tab of the same name inside):
// every step of that page shows "รายชื่อลูกค้า" once. Every other step and expectation is S492's.
const S492 = 'S492-enter-moves-to-next-field.spec.ts';
test('S539 ระบบใหม่ (S492 · แถบแท็บหน้าลูกค้า): กด Enter ในฟอร์มสินค้าและฟอร์มลูกค้า ไปช่องถัดไป Shift+Enter ย้อนกลับ ไม่บันทึกเอง', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S492, { app, page, testInfo }, { numbers: [["\"รายชื่อลูกค้า\",\n      \"รายชื่อลูกค้า\"","\"รายชื่อลูกค้า\""],["\"รายชื่อลูกค้า\",\r\n      \"รายชื่อลูกค้า\"","\"รายชื่อลูกค้า\""]] });
  await app.loginAsOwner();
  const before = await app.state();

  // 07: a new product
  await page.getByRole('button', { name: /^07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '+ เพิ่มสินค้า' }).click();
  await page.getByRole('button', { name: '+ เพิ่มอะไหล่' }).filter({ visible: true }).click();
  const code = page.getByLabel('รหัสสินค้าของอู่ *').filter({ visible: true });
  const oem = page.getByLabel('รหัสสินค้าอ้างอิง (OEM)').filter({ visible: true });
  const name = page.getByLabel('ชื่อสินค้า *').filter({ visible: true });
  // after the name comes the unit (หน่วยนับ, a list with no label of its own)
  const unit = page.getByRole('combobox').filter({ has: page.getByRole('option', { name: 'กล่อง', exact: true }) }).filter({ visible: true });
  await code.click();
  await page.keyboard.type('EN-492');
  await page.keyboard.press('Enter');
  await expect(oem).toBeFocused();
  await page.keyboard.press('Enter');
  // the new box "บาร์โค้ด" comes after OEM (owner 2026-12-05, BARCODE v1): Enter stops there, and once more reaches the name
  await expect(page.getByLabel('บาร์โค้ด').filter({ visible: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(name).toBeFocused();
  await page.keyboard.type('ไส้กรองทดลอง Enter');
  await page.keyboard.press('Enter');
  await expect(unit).toBeFocused();
  // on a list (select) Enter opens the list (block 05), so going back starts from the name
  await name.click();
  await page.keyboard.press('Shift+Enter');
  // going back from the name stops at "บาร์โค้ด" first
  await expect(page.getByLabel('บาร์โค้ด').filter({ visible: true })).toBeFocused();
  await page.keyboard.press('Shift+Enter');
  await expect(oem).toBeFocused();
  await page.keyboard.press('Shift+Enter');
  await expect(code).toBeFocused();
  await expect(code).toHaveValue('EN-492');
  await expect(name).toHaveValue('ไส้กรองทดลอง Enter');
  await golden.step('ฟอร์มสินค้าใหม่ กด Enter ไปช่องถัดไป และ Shift+Enter ย้อนกลับ');
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

  // 02: a new customer, the address lines
  await page.getByRole('button', { name: /^02 ข้อมูลลูกค้า/ }).click();
  await page.getByRole('button', { name: '+ เพิ่มลูกค้า' }).click();
  const no = page.getByLabel('เลขที่', { exact: true }).filter({ visible: true });
  const village = page.getByLabel('หมู่บ้าน / อาคาร').filter({ visible: true });
  const moo = page.getByLabel('หมู่ที่').filter({ visible: true });
  const soi = page.getByLabel('ซอย', { exact: true }).filter({ visible: true });
  await no.click();
  await page.keyboard.type('49/2');
  await page.keyboard.press('Enter');
  await expect(village).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(moo).toBeFocused();
  await page.keyboard.type('5');
  await page.keyboard.press('Enter');
  await expect(soi).toBeFocused();
  await page.keyboard.press('Shift+Enter');
  await expect(moo).toBeFocused();
  await expect(no).toHaveValue('49/2');
  await golden.step('ฟอร์มลูกค้าใหม่ ช่องที่อยู่ กด Enter ไปช่องถัดไป และ Shift+Enter ย้อนกลับ');
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

  // a search box keeps its own Enter (the register's keyword box stays where it is)
  await page.getByRole('button', { name: /^07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  const kw = page.getByPlaceholder('พิมพ์คำค้น: รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์');
  await kw.click();
  await page.keyboard.type('BR-001');
  await page.keyboard.press('Enter');
  await expect(kw).toBeFocused();
  // menu 07 search: Enter on a whole product code says what was found (owner 2026-12-05, BARCODE v1): checked here, the step is compared without it
  await app.settle();
  expect((await app.signature() as { messages: string[] }).messages).toEqual(['พบ BR-001 — ผ้าเบรกหน้า Toyota Revo · คงเหลือ 19 ชิ้น']);
  await golden.step('ช่องค้นหาทะเบียนอะไหล่ กด Enter ไม่ย้ายช่อง');

  // nothing was saved by Enter
  await golden.stateChange('enter-saves-nothing', before);
  golden.done();
});
