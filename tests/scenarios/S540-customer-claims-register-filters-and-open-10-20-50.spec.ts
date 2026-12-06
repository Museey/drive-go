import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';


// Replaces S347 in the new system (tests/intentional-changes.json; owner 2026-12-04, TEAM-CHANGES.md 5.2 item 36 and 5.7: registers and pick windows show 10 rows a page with 10 / 20 / 50 to choose, one search card (Enter, no "ค้นหาข้อมูล" button); owner 2026-12-05 "ทำทาง ก"):
// rows a page are 10 / 20 / 50 (the legacy app offered 100): the step that chose "100 รายการ" chooses "50 รายการ" and is named so;
// where the scenario pressed "ค้นหาข้อมูล" it presses Enter in the search box (the search card has no such button). Every other step and expectation is S347's. A search made while a date range is chosen looks in every date and says so (owner 2026-12-04 round 12, SEARCHFIX): the message is checked at that step.
const S347 = 'S347-customer-claims-register-filters-and-open.spec.ts';
// The register of 07 · เคลมสินค้าลูกค้า: no scenario used its date range, "แสดง … รายการ", "ค้นหาข้อมูล", Enter in the
// search box, or opened a saved claim from its number (docs/BEHAVIORS.md).
test('S540 ระบบใหม่ (S347 · จำนวนต่อหน้า 10 / 20 / 50): ทะเบียนเคลมสินค้าลูกค้า: รับเคลมแล้วบันทึก กรองช่วงวันที่ จำนวนแถว ค้นหา และเปิดใบจากเลขที่', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S347, { app, page, testInfo }, { numbers: [["แสดง 100 รายการ","แสดง 50 รายการ"]] });
  test.slow();
  await app.loginAsOwner();
  await page.getByText('รายการสินค้าคงคลัง', { exact: true }).click();
  await page.getByRole('tab', { name: 'เคลมสินค้าลูกค้า' }).click();
  await golden.step('ทะเบียนเคลมสินค้าลูกค้า (ยังไม่มีใบ)');

  await page.getByRole('button', { name: '+ รับเคลมสินค้าจากลูกค้า' }).click();
  await page.getByLabel('อ้างอิงใบเสร็จ / ใบแจ้งหนี้ที่ขาย').filter({ visible: true })
    .selectOption({ label: 'MA-SA261000003 · 10/10/2569 · ปรีชา ทองสุข' });
  await page.getByRole('button', { name: /^\+ AC-215/ }).click();
  const line = page.getByRole('row').filter({ hasText: 'AC-215' }).filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  await line.getByPlaceholder('เช่น มีเสียง / รั่ว / ไม่ทำงาน').fill('กรองขาด');
  const before = await app.state();
  await page.getByRole('toolbar', { name: 'เครื่องมือ' }).filter({ visible: true }).getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(page.getByRole('button', { name: 'พิมพ์ใบรับเคลม' })).toBeVisible();
  await golden.step('รับเคลมกรองแอร์ AC-215 จากบิล MA-SA261000003 บันทึกได้ MA-CC261000001');
  await golden.stateChange('save-claim', before);
  await page.getByRole('toolbar', { name: 'เครื่องมือ' }).filter({ visible: true }).getByRole('button', { name: 'ปิด', exact: true }).click();
  const row = page.getByRole('row').filter({ hasText: 'MA-CC261000001' }).filter({ visible: true });
  await expect(row).toBeVisible();
  await golden.step('ทะเบียนมีใบ MA-CC261000001');

  await page.getByRole('combobox', { name: /ช่วงวันที่/ }).filter({ visible: true }).selectOption({ label: 'วันปัจจุบัน' });
  await golden.step('เลือกช่วงวันที่วันปัจจุบัน');
  await page.getByRole('combobox', { name: 'แสดง', exact: true }).filter({ visible: true }).selectOption({ label: '50 รายการ' });
  await golden.step('แสดง 50 รายการ');
  const search = page.getByPlaceholder(/^ค้นหา เลขที่/).filter({ visible: true });
  await search.fill('ไม่มีใบนี้');
  await search.press('Enter');
  await expect(row).toHaveCount(0);
  // the search looks in every date and says so (owner 2026-12-04 round 12): checked here, the step is compared without the message
  await app.settle();
  expect((await app.signature() as { messages: string[] }).messages).toEqual(['ค้นหาจากทุกวันที่ — เปลี่ยน "ช่วงวันที่" เป็น "เลือกทั้งหมด" ให้แล้ว']);
  await golden.step('ค้นหา "ไม่มีใบนี้" กด Enter ไม่พบ');
  await search.fill('ปรีชา');
  await search.press('Enter');
  await expect(row).toBeVisible();
  await golden.step('ค้นหา "ปรีชา" กดค้นหาข้อมูล พบ MA-CC261000001');

  await row.getByText('MA-CC261000001', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'พิมพ์ใบรับเคลม' })).toBeVisible();
  await golden.step('กดเลขที่ MA-CC261000001 เปิดใบรับเคลม');
  golden.done();
});
