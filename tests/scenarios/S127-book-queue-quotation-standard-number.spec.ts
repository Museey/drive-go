import { test, expect } from '../support/test';

test.use({ dataset: 'prox-trial' });

// Replaces S80 in the new system (tests/intentional-changes.json, task 3.2):
// a quotation opened from a BOOK booking takes its number from the shop's
// quotation counter, like every other quotation (MA-QT261000005), not from its
// own count of the day (QO.69-10-13-01), so the server issues it; the counter
// moves as well, and the new customer has its code (owner ก29, 2026-12-07).
// Its own goldens are recorded from the new system (owner 2026-12-08, docs/NOTES.md).

test('S127 ระบบใหม่: รับคิวจองจากแอป BOOK แล้วใบเสนอราคาร่างได้เลขที่แบบเดียวกับใบเสนอราคาอื่น (MA-QT) จากตัวนับของร้าน', async ({ app, page, golden }) => {
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  await page.getByRole('button', { name: /DriveGo ProX · Ecosystem/ }).click();
  await golden.step('เมนู P1 คิวจองจาก BOOK');

  let before = await app.state();
  await page.getByRole('button', { name: '▶ จำลองลูกค้าจองผ่าน BOOK' }).click();
  const row = page.getByRole('row', { name: /3กท 1731/ });
  await row.waitFor();
  await golden.step('หลังกดจำลองลูกค้าจองผ่าน BOOK');
  await golden.stateChange('sim-book', before);
  await golden.screen('queue-with-new-booking');

  before = await app.state();
  await row.getByRole('button', { name: 'รับเข้าระบบ → เปิดใบเสนอราคา' }).click();
  await row.getByRole('button', { name: 'ดูเมนู 03 ›' }).waitFor();
  await golden.step('หลังกดรับเข้าระบบ → เปิดใบเสนอราคา');
  await golden.stateChange('accept-book', before);
  const status = row.getByText('รับเข้าระบบ · MA-QT261000005', { exact: true });
  await expect(status).toBeVisible();
  await golden.screen('queue-after-accept');

  await row.getByRole('button', { name: 'ดูเมนู 03 ›' }).click();
  await golden.step('กดดูเมนู 03');
  // 03 opens on its first tab "+ สร้างใบเสนอราคาใหม่"; the list of quotations is under "ค้นหาข้อมูล".
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();

  await page.getByText('MA-QT261000005', { exact: true }).filter({ visible: true }).click();
  await golden.step('เปิดใบเสนอราคา MA-QT261000005');
  const badge = page.getByText('เลขที่ MA-QT261000005 · ร่าง', { exact: true });
  await expect(badge).toBeVisible();
  await golden.screen('quotation-from-booking');
});
