import { test, expect } from '../support/test';
import { hqOwnData } from '../support/hq-own-data';


// Has its own goldens since 2026-12-08 (recorded from the new system, owner's decision in docs/NOTES.md): the replaced
// scenario's goldens are no longer read. What follows says what changed on purpose from it.
// Replaces S112 in the new system (tests/intentional-changes.json; owner 2026-12-05 round 19, TEAM-CHANGES.md 5.15: HQ opens every menu on its own data; owner 2026-12-04 round 11, TEAM-CHANGES.md 5.7: the home lists show 5 rows a page (their page buttons are navigation landmarks); owner 2026-12-05 "ทำทาง ก"):
// HQ opens menu 00 on its own data (the legacy app refused with "อยู่ในโหมด HQ — …"): the step checks menu 00 is open without a message,
// then goes back to the HQ page.
test.use({ dataset: 'franchise-trial' });

// Replaces S90 in the new system (tests/intentional-changes.json, decision Q3):
// HQ works on its own data set, so HQ's own screens show the chain's name, its
// own licence line and its own (empty) badges (tests/support/hq-own-data.ts).

test('S547 ระบบใหม่ (S112 · HQ ใช้ระบบเต็ม): สำนักงานใหญ่ (ข้อมูลของ HQ เอง) ดูยอดรวมทุกสาขา เลือกดูทีละสาขา เข้าดูสาขาแล้วกลับ', async ({ app, page, golden }) => {
  test.slow();
  await app.loginAsOwner();
  await expect(page.getByRole('button', { name: '📊 แดชบอร์ดรวมทุกสาขา' })).toBeVisible();
  await expect(page.getByText('ยอดขายรวมทุกสาขา · เดือนนี้').filter({ visible: true })).toBeVisible();
  await golden.step('HQ เข้าสู่ระบบ เห็นแดชบอร์ดรวมทุกสาขา');
  await hqOwnData(page);   // HQ's own name, badge and bell (decision Q3)
  await golden.screen('hq-dashboard');
  const before = await app.state();

  await page.getByRole('button', { name: /00 Mr\.DriveGo/ }).click();
  // HQ uses the whole system (owner 2026-12-05): menu 00 opens on HQ's own data; the legacy app refused with a message
  await app.settle();
  expect(await app.signature()).toMatchObject({ page: ['00 Mr.DriveGo 0'], popups: [], messages: [] });
  await page.getByRole('button', { name: /HQ ศูนย์กลางแฟรนไชส์/ }).click();

  await page.getByRole('row').filter({ hasText: 'B001 · สาขาหลัก รังสิต' }).getByRole('button', { name: 'เข้าดูสาขา' }).click();
  await expect(page.getByRole('heading', { name: 'กำลังดูข้อมูลสาขา B001' })).toBeVisible();
  await expect(page.getByRole('button', { name: '← กลับ HQ Console' })).toBeVisible();
  await golden.step('เข้าดูสาขา B001');
  await golden.screen('inspect-b001-home');

  await page.getByRole('button', { name: '← กลับไปดูยอดรวมทุกสาขา' }).click();
  await expect(page.getByRole('heading', { name: 'ภาพรวมทั้งเครือ · ทุกสาขารวมกัน' })).toBeVisible();
  await expect(page.getByRole('button', { name: '← กลับ HQ Console' })).toBeHidden();
  await golden.step('กลับไปดูยอดรวมทุกสาขา');
  await hqOwnData(page);   // HQ's own name, badge and bell (decision Q3)
  await golden.screen('hq-home-all-branches');

  const picker = page.getByRole('combobox').filter({ has: page.getByRole('option', { name: /ทุกสาขารวมกัน/ }) });
  await picker.selectOption({ label: 'B002 · สาขาบางนา' });
  await expect(page.getByRole('heading', { name: 'ยอดขายสาขา B002' })).toBeVisible();
  await golden.step('เลือกดูเฉพาะสาขา B002');
  await hqOwnData(page);   // HQ's own name, badge and bell (decision Q3)
  await golden.screen('hq-home-b002');

  await page.getByRole('button', { name: '← กลับไปดูภาพรวมทุกสาขา' }).click();
  await expect(page.getByRole('heading', { name: 'ภาพรวมทั้งเครือ · ทุกสาขารวมกัน' })).toBeVisible();
  await golden.step('กลับไปดูภาพรวมทุกสาขา');

  await page.getByRole('link', { name: 'B001 · สาขาหลัก รังสิต' }).click();
  await expect(page.getByRole('heading', { name: 'ยอดขายสาขา B001' })).toBeVisible();
  await golden.step('กดชื่อสาขา B001 ในตารางจัดอันดับ');

  await page.getByRole('button', { name: 'เข้าดูสาขานี้เต็มรูปแบบ' }).click();
  await expect(page.getByRole('heading', { name: 'กำลังดูข้อมูลสาขา B001' })).toBeVisible();
  await golden.step('เข้าดูสาขา B001 เต็มรูปแบบ');

  await page.getByRole('button', { name: '← กลับ HQ Console' }).click();
  await expect(page.getByRole('button', { name: '📊 แดชบอร์ดรวมทุกสาขา' })).toBeVisible();
  await expect(page.getByRole('button', { name: '← กลับ HQ Console' })).toBeHidden();
  await golden.step('กลับ HQ Console');
  await hqOwnData(page);   // HQ's own name, badge and bell (decision Q3)
  await golden.screen('back-to-hq-console');
  await golden.stateChange('hq-browse', before);
});
