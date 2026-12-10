import { test, expect } from '../support/test';
import { hqOwnData } from '../support/hq-own-data';

test.use({ dataset: 'franchise-trial' });

// Team's round 32 (2026-12-06, item 8จ): at the franchise centre, the button "รีเฟรชตอนนี้" of the table
// "สินค้าอยู่ที่ไหน — HQ และแต่ละสาขา" disappeared from the second time the central-stock tab was drawn (the tab hid every
// button of its headers). It stays now. The round had no permanent scenario (review of 2026-12-07).
// 2026-12-09 (owner approved the text, docs/NOTES.md): the ⚠ beside a branch whose stock could not be read explains itself
// when pointed at.
test('S629 ระบบใหม่: คลังกลาง HQ ปุ่ม "รีเฟรชตอนนี้" ของตารางสินค้าอยู่ที่ไหนยังอยู่เมื่อเปิดแท็บซ้ำ กดแล้วบอกเวลาอัปเดตล่าสุด และ ⚠ ของสาขาที่อ่านสต๊อกไม่ได้มีคำอธิบาย', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  await hqOwnData(page);
  const tab = page.getByRole('button', { name: '🏭 คลังกลาง HQ (Min-Max)' });
  const refresh = page.getByRole('button', { name: 'รีเฟรชตอนนี้', exact: true });
  await tab.click();
  await expect(page.getByRole('heading', { name: 'สินค้าอยู่ที่ไหน — HQ และแต่ละสาขา' })).toBeVisible();
  await expect(refresh).toBeVisible();

  // the tab drawn again, twice: by pressing it, and by leaving for menu 07 and coming back
  await tab.click();
  await expect(refresh).toBeVisible();
  await page.getByRole('button', { name: 'เปิดทะเบียนสินค้าของ HQ (เมนู 07)' }).click();
  await page.getByRole('button', { name: /HQ ศูนย์กลางแฟรนไชส์/ }).click();
  await tab.click();
  await expect(refresh).toBeVisible();

  // pressed: the branches' quantities are read and the time is shown
  await refresh.click();
  await expect(page.getByText('อัปเดตล่าสุด 09.00 น.', { exact: true })).toBeVisible();
  await expect(refresh).toBeVisible();

  // A branch whose stock data cannot be read is marked ⚠ (B002 of the trial chain has never saved any data), and pointing
  // at the mark explains it; the column's own title stays the branch's name (owner approved the text 2026-12-09).
  const warn = 'อ่านข้อมูลสต๊อกของสาขานี้ไม่ได้ — ตัวเลขของสาขานี้อาจไม่ครบ';
  const head = page.getByRole('table').filter({ hasText: 'รวมทั้งเครือ' }).getByRole('row').first();
  const b001 = head.getByRole('cell', { name: 'B001', exact: true }), b002 = head.getByRole('cell', { name: 'B002 ⚠', exact: true });
  await expect(b002).toBeVisible();
  await expect(b002).toHaveAttribute('title', 'สาขาบางนา');
  await expect(b002.getByTitle(warn, { exact: true })).toHaveText('⚠');
  await expect(b001).toHaveText('B001');
  await expect(b001).toHaveAttribute('title', 'สาขาหลัก รังสิต');
  await expect(page.getByTitle(warn, { exact: true })).toHaveCount(1);
});
