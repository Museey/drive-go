import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';
import type { Locator } from '@playwright/test';


// Replaces S54 in the new system (tests/intentional-changes.json; owner 2026-12-04 round 3, TEAM-CHANGES.md section 5 item 22 (TIER-A): new documents start at price level A; owner 2026-12-05 "ทำทาง ก"):
// a customer added without a price level gets level A (the legacy app gave B): the data change is the replaced
// scenario's with "tier": "A". Every other step and expectation is S54's.
// Menu 02 has one tab bar (owner 2026-12-04, CUSTTAB v2): its steps show "รายชื่อลูกค้า" once (the legacy app: sub-menu and tab of that name).
// The customer list shows 10 rows a page: "50 รายการ" is chosen before its count line is read.
const S54 = 'S54-import-customers-and-stock-csv.spec.ts';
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

// Sample files: tests/assets/S54-customers.csv (2 new customers with 3 cars, 1 more car for an existing
// customer, 1 car already in the system, 1 row without a name) and tests/assets/S54-stock.csv (4 new items,
// one with a category and unit that are not on the lists, 1 code already in the register, 1 code repeated
// in the file, 1 empty row).
test('S522 ระบบใหม่ (S54 · ระดับราคา A เป็นค่าเริ่มต้น): นำเข้าลูกค้า / รถ และอะไหล่ใหม่จากไฟล์ CSV ที่เมนู 11.3 (แถวซ้ำและแถวไม่ครบถูกข้าม)', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S54, { app, page, testInfo }, { numbers: [["\"tier\": \"B\"","\"tier\": \"A\""],["\"รายชื่อลูกค้า\",\n      \"รายชื่อลูกค้า\"","\"รายชื่อลูกค้า\""],["\"รายชื่อลูกค้า\",\r\n      \"รายชื่อลูกค้า\"","\"รายชื่อลูกค้า\""]] });
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  await page.getByRole('button', { name: '11 ตั้งค่าเพิ่มเติม' }).click();
  await page.getByRole('tab', { name: '11.3 นำเข้า / ส่งออกข้อมูล' }).click();
  await golden.step('หน้านำเข้า / ส่งออกข้อมูล');

  let chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /^นำเข้าลูกค้า \/ รถจากไฟล์ CSV/ }).click();
  await (await chooser).setFiles('tests/assets/S54-customers.csv');
  await expect(page.getByText('ลูกค้าใหม่ 2 ราย · รถ 3 คัน')).toBeVisible();
  await golden.step('เลือกไฟล์ลูกค้า ระบบสรุปก่อนนำเข้า');
  await golden.screen('confirm-import-customers');

  let before = await app.state();
  await page.getByRole('button', { name: 'นำเข้า', exact: true }).click();
  await expect(page.getByText('ในระบบ 32 ราย')).toBeVisible();
  await golden.step('หลังนำเข้าลูกค้า');
  await golden.stateChange('import-customers', before);

  chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /^นำเข้าสินค้าใหม่จากไฟล์ CSV/ }).click();
  await (await chooser).setFiles('tests/assets/S54-stock.csv');
  await expect(page.getByText('พบสินค้าใหม่ 4 รายการ', { exact: false })).toBeVisible();
  await golden.step('เลือกไฟล์สินค้า ระบบสรุปก่อนนำเข้า');
  await golden.screen('confirm-import-stock');

  before = await app.state();
  await page.getByRole('button', { name: 'นำเข้า', exact: true }).click();
  await expect(page.getByText('ในระบบ 56 รายการ')).toBeVisible();
  await golden.step('หลังนำเข้าสินค้า');
  await golden.stateChange('import-stock', before);

  await page.getByText('รายการสินค้าคงคลัง', { exact: true }).click();
  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  await expect(page.getByText('พบ 56 รายการ · แสดง 1–10 · หน้า 1/6').first()).toBeVisible();
  await waitUntilStill(page.getByText('5 · ราคาขาย A', { exact: true }).filter({ visible: true }));
  await golden.step('ทะเบียนอะไหล่ (56 รายการ)');
  const search = page.getByPlaceholder('พิมพ์คำค้น: รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์').filter({ visible: true });
  await search.fill('AC-240');
  await search.press('Enter');
  // menu 07 search: Enter on a whole product code says what was found (owner 2026-12-05, BARCODE v1): checked here, the step is compared without it
  await app.settle();
  expect((await app.signature() as { messages: string[] }).messages).toEqual(['พบ AC-240 — สเปรย์ล้างคอยล์เย็น · คงเหลือ 6 กระป๋อง']);
  const row = page.getByRole('row').filter({ hasText: 'สเปรย์ล้างคอยล์เย็น' }).filter({ visible: true });
  await expect(row).toContainText('สารเคมีแอร์');
  await row.scrollIntoViewIfNeeded();
  await golden.step('ค้นหา AC-240 ที่นำเข้า ในทะเบียนอะไหล่');
  await golden.screen('imported-item-in-register');

  await page.getByRole('button', { name: '02 ข้อมูลลูกค้า' }).click();
  await page.getByRole('combobox', { name: 'แสดง', exact: true }).filter({ visible: true }).selectOption('50 รายการ');
  await expect(page.getByText(/^พบ 56 รายการ · แสดง 1–50/).first()).toBeVisible();
  await waitUntilStill(page.getByText('จัดการ', { exact: true }).filter({ visible: true }));
  await golden.step('รายชื่อลูกค้า (56 รายการ)');
  const custSearch = page.getByPlaceholder('ค้นหา ยี่ห้อ / ทะเบียน / ชื่อลูกค้า / เบอร์โทร');
  await custSearch.fill('ส่งด่วนบางขุนเทียน');
  await custSearch.press('Enter');
  const cars = page.getByRole('row').filter({ hasText: 'บริษัท ส่งด่วนบางขุนเทียน จำกัด' }).filter({ visible: true });
  await expect(cars).toHaveCount(2);
  await cars.first().scrollIntoViewIfNeeded();
  await golden.step('ค้นหาบริษัทที่นำเข้า เจอรถ 2 คัน');
  await golden.screen('imported-company-in-customers');
  golden.done();
});
