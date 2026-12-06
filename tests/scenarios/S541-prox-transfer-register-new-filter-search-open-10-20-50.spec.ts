import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';


// Replaces S463 in the new system (tests/intentional-changes.json; owner 2026-12-04, TEAM-CHANGES.md 5.2 item 36 and 5.7: registers and pick windows show 10 rows a page with 10 / 20 / 50 to choose, one search card (Enter, no "ค้นหาข้อมูล" button); owner 2026-12-05 "ทำทาง ก"):
// rows a page are 10 / 20 / 50 (the legacy app offered 100): the step that chose "100 รายการ" chooses "50 รายการ" and is named so;
// where the scenario pressed "ค้นหาข้อมูล" it presses Enter in the search box (the search card has no such button). Every other step and expectation is S463's. A search made while a date range is chosen looks in every date and says so (owner 2026-12-04 round 12, SEARCHFIX): the message is checked at that step.
const S463 = 'S463-prox-transfer-register-new-filter-search-open.spec.ts';
// S327 (S327-transfer-register-new-filter-search-open.spec.ts) on a ProX shop: DriveGo BaziX (Biz) has one branch (the
// owner's decision of 2026-11-17, S460), so on the new system S327's flow, which adds a branch, is covered here. The
// same steps; the ProX trial data is the Biz trial data (another package). Its goldens are recorded from the legacy app
// with ?package=prox.
test.use({ dataset: 'prox-trial' });

// The register of branch transfers (07 โอนสินค้าระหว่างสาขา): "+ สร้างใบโอนสินค้า" while there is one branch (a message)
// and with two, the date range drop-down, "แสดง", search by Enter and by "ค้นหาข้อมูล", and the document number that
// opens the transfer. S37 made a transfer but did not use the register's own controls.
test('S541 ระบบใหม่ (S463 · จำนวนต่อหน้า 10 / 20 / 50): ทะเบียนโอนสินค้า: สร้างใบโอน กรองตามวันที่ ค้นหา แล้วเปิดใบโอนจากเลขที่', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S463, { app, page, testInfo }, { numbers: [["แสดง 100 รายการ","แสดง 50 รายการ"]] });
  test.slow();
  await app.loginAsOwner();

  // One branch only: the button explains.
  await page.getByText('รายการสินค้าคงคลัง', { exact: true }).click();
  await page.getByRole('tab', { name: 'โอนสินค้าระหว่างสาขา' }).click();
  await page.getByRole('button', { name: '+ สร้างใบโอนสินค้า' }).click();
  await golden.step('กดสร้างใบโอนขณะมีสาขาเดียว ระบบบอกว่าต้องมีอย่างน้อย 2 สาขา');

  // As S37: add branch BN, transfer 5 brake pads.
  await page.getByText('ตั้งค่าเพิ่มเติม', { exact: true }).click();
  await page.getByRole('tab', { name: '11.4 สาขา / คลังสินค้า' }).click();
  await page.getByPlaceholder('เช่น B2').fill('BN');
  await page.getByPlaceholder('เช่น สาขาบางนา').fill('สาขาบางนา');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await page.getByText('รายการสินค้าคงคลัง', { exact: true }).click();
  await page.getByRole('tab', { name: 'โอนสินค้าระหว่างสาขา' }).click();
  await page.getByRole('button', { name: '+ สร้างใบโอนสินค้า' }).click();
  await page.getByLabel('สาขาปลายทาง *').filter({ visible: true }).selectOption({ label: 'BN · สาขาบางนา' });
  await page.getByLabel('ค้นหาสินค้าเร็ว').filter({ visible: true }).fill('BR-001');
  await page.getByRole('option', { name: /BR-001 · ผ้าเบรกหน้า Toyota Revo/ }).click();
  await page.getByRole('row').filter({ hasText: 'BR-001' }).filter({ visible: true }).getByRole('spinbutton').fill('5');
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: 'บันทึกและโอนสินค้า' }).click();
  const before = await app.state();
  await page.getByRole('button', { name: 'โอนสินค้า', exact: true }).click();
  await golden.step('เพิ่มสาขา BN แล้วโอนผ้าเบรกหน้า 5 ชิ้น');
  await golden.stateChange('transfer', before);
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  const row = page.getByRole('row').filter({ hasText: 'MA-MV261000001' }).filter({ visible: true });
  await expect(row).toBeVisible();

  // Date range, rows shown, search.
  await page.getByRole('combobox', { name: 'เลือกช่วงวันที่' }).filter({ visible: true }).selectOption({ label: 'วันปัจจุบัน' });
  await expect(row).toBeVisible();
  await golden.step('ช่วงวันที่: วันปัจจุบัน');
  await page.getByRole('combobox', { name: 'แสดง', exact: true }).filter({ visible: true }).selectOption({ label: '50 รายการ' });
  await golden.step('แสดง 50 รายการ');
  const search = page.getByPlaceholder(/^ค้นหา/).filter({ visible: true }).last();
  await search.fill('ไม่มีใบนี้');
  await search.press('Enter');
  await expect(row).toHaveCount(0);
  // the search looks in every date and says so (owner 2026-12-04 round 12): checked here, the step is compared without the message
  await app.settle();
  expect((await app.signature() as { messages: string[] }).messages).toEqual(['ค้นหาจากทุกวันที่ — เปลี่ยน "ช่วงวันที่" เป็น "เลือกทั้งหมด" ให้แล้ว']);
  await golden.step('ค้นหา "ไม่มีใบนี้" กด Enter ไม่พบ');
  await search.fill('บางนา');
  await search.press('Enter');
  await expect(row).toBeVisible();
  await golden.step('ค้นหา "บางนา" กดค้นหาข้อมูล');

  // Open the transfer from its number.
  await row.getByText('MA-MV261000001').click();
  await golden.step('กดเลขที่ MA-MV261000001 เปิดใบโอน');
  golden.done();
});
