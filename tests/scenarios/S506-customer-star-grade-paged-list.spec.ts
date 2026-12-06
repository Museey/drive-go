import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';


// Replaces S53 in the new system (tests/intentional-changes.json; owner 2026-12-04, TEAM-CHANGES.md 5.2 item 36 and 5.7: registers show 10 rows a page (10 / 20 / 50 to choose) behind one search card; owner 2026-12-05 "ทำทาง ก"):
// Menu 02 has one tab bar (owner 2026-12-04, CUSTTAB v2): its steps show "รายชื่อลูกค้า" once (the legacy app: sub-menu and tab of that name).
// the register shows 10 rows a page, so "แสดง" is set to "50 รายการ" before the row is used.
// Every other step and expectation is S53's.
const S53 = 'S53-customer-star-grade.spec.ts';
test('S506 ระบบใหม่ (S53 · ทะเบียนแบ่งหน้า 10 แถว): เปลี่ยนเกรดดาวลูกค้านภาพร บุญรอด จาก 2 ดาวเป็น 4 ดาว แล้วดูรายชื่อลูกค้าประจำจากหน้าสรุปเกรดดาว', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S53, { app, page, testInfo }, { numbers: [["\"รายชื่อลูกค้า\",\n      \"รายชื่อลูกค้า\"","\"รายชื่อลูกค้า\""],["\"รายชื่อลูกค้า\",\r\n      \"รายชื่อลูกค้า\"","\"รายชื่อลูกค้า\""]] });
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  await page.getByRole('button', { name: '02 ข้อมูลลูกค้า' }).click();
  await page.getByRole('combobox', { name: 'แสดง', exact: true }).filter({ visible: true }).selectOption('50 รายการ');
  const row = page.getByRole('row').filter({ hasText: 'นภาพร บุญรอด' }).filter({ visible: true });
  await expect(row).toContainText('ลูกค้าขาจร');
  // Scrolling makes the register fit its columns to the rows now on screen (frontend/js/25.js), which moves the row;
  // the goldens have it centred in the settled layout. Scroll, let the widths settle, then scroll to it again from the
  // top (scrolling once was centred or not depending on when the widths changed: 2026-11-11, CI runs 222 and 224).
  await row.scrollIntoViewIfNeeded();
  await app.layoutStable();
  await page.evaluate(() => window.scrollTo(0, 0));
  await row.scrollIntoViewIfNeeded();
  await golden.step('รายชื่อลูกค้า นภาพร บุญรอด เป็นลูกค้าขาจร 2 ดาว');

  await row.getByTitle('4 ดาว · ลูกค้าประจำ').click();
  await expect(page.getByRole('button', { name: 'เปลี่ยนเกรด' })).toBeVisible();
  await golden.step('กดดาวดวงที่ 4 ระบบถามยืนยันก่อนเปลี่ยนเกรด');
  await golden.screen('confirm-grade');

  const before = await app.state();
  await page.getByRole('button', { name: 'เปลี่ยนเกรด' }).click();
  await expect(row).toContainText('ลูกค้าประจำ');
  await golden.step('หลังยืนยันเปลี่ยนเกรด');
  await golden.stateChange('grade-2-to-4', before);

  await page.getByRole('tab', { name: '★ สรุปชื่อลูกค้าตามเกรดดาว' }).click();
  const regular = page.getByRole('row').filter({ hasText: 'ลูกค้าประจำ' }).filter({ has: page.getByRole('button', { name: 'ดูรายชื่อ' }) });
  await expect(regular).toContainText('11');
  await golden.step('หน้าสรุปเกรดดาว ลูกค้าประจำ 11 ราย ลูกค้าขาจร 2 ราย');
  await golden.screen('grade-summary');

  await regular.getByRole('button', { name: 'ดูรายชื่อ' }).click();
  // Legacy behaviour reported to the owner: the button filters the old customer table at the very bottom of
  // this page and jumps to the top, so nothing visible changes where the user clicked.
  // Rows of that old table carry the price tier ("ระดับราคา B"); the grade lists on top do not.
  const oldRows = page.getByRole('row').filter({ hasText: 'ระดับราคา' }).filter({ visible: true });
  await expect(oldRows).toHaveCount(11);
  await golden.step('กดดูรายชื่อของลูกค้าประจำ');
  await golden.screen('after-view-names');

  await oldRows.first().scrollIntoViewIfNeeded();
  await expect(oldRows.filter({ hasText: 'นภาพร บุญรอด' })).toBeVisible();
  await golden.step('เลื่อนลงล่างสุด ตารางข้อมูลลูกค้าถูกกรองเหลือลูกค้าประจำ 11 ราย');
  await golden.screen('filtered-table-at-bottom');

  await page.getByRole('button', { name: /^ลูกค้าทั้งหมด/ }).click();
  await expect(oldRows).toHaveCount(30);
  await golden.step('กด "ลูกค้าทั้งหมด" ล้างตัวกรองเกรด');
  golden.done();
});
