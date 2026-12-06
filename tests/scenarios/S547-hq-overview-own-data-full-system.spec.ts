import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';
import { hqOwnData } from '../support/hq-own-data';


// Replaces S112 in the new system (tests/intentional-changes.json; owner 2026-12-05 round 19, TEAM-CHANGES.md 5.15: HQ opens every menu on its own data; owner 2026-12-04 round 11, TEAM-CHANGES.md 5.7: the home lists show 5 rows a page (their page buttons are navigation landmarks); owner 2026-12-05 "ทำทาง ก"):
// HQ opens menu 00 on its own data (the legacy app refused with "อยู่ในโหมด HQ — …"): the step checks menu 00 is open without a message,
// then goes back to the HQ page. Every other step and expectation is S112's.
test.use({ dataset: 'franchise-trial' });

// Replaces S90 in the new system (tests/intentional-changes.json, decision Q3):
// HQ works on its own data set, so HQ's own screens show the chain's name, its
// own licence line and its own (empty) badges (tests/support/hq-own-data.ts).
// Every step, every data change and the rest of every screen are still S90's;
// the screens of branch B001 are S90's pixel for pixel.
const S90 = 'S90-hq-overview-and-inspect-branch.spec.ts';

test('S547 ระบบใหม่ (S112 · HQ ใช้ระบบเต็ม): สำนักงานใหญ่ (ข้อมูลของ HQ เอง) ดูยอดรวมทุกสาขา เลือกดูทีละสาขา เข้าดูสาขาแล้วกลับ', async ({ app, page }, testInfo) => {
  test.slow();
  const golden = legacyGolden(S90, { app, page, testInfo });
  await app.loginAsOwner();
  await expect(page.getByRole('button', { name: '📊 แดชบอร์ดรวมทุกสาขา' })).toBeVisible();
  await expect(page.getByText('ยอดขายรวมทุกสาขา · เดือนนี้').filter({ visible: true })).toBeVisible();
  await golden.step('HQ เข้าสู่ระบบ เห็นแดชบอร์ดรวมทุกสาขา');
  await golden.screen('hq-dashboard', { mask: await hqOwnData(page) });
  const before = await app.state();

  await page.getByRole('button', { name: /00 Mr\.DriveGo/ }).click();
  // HQ uses the whole system (owner 2026-12-05): menu 00 opens on HQ's own data; the legacy app refused with a message
  await app.settle();
  expect(await app.signature()).toMatchObject({ page: ['00 Mr.DriveGo 0'], popups: [], messages: [] });
  golden.skip('HQ กดเมนู 00 ถูกปฏิเสธ');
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
  await golden.screen('hq-home-all-branches', { mask: await hqOwnData(page) });

  const picker = page.getByRole('combobox').filter({ has: page.getByRole('option', { name: /ทุกสาขารวมกัน/ }) });
  await picker.selectOption({ label: 'B002 · สาขาบางนา' });
  await expect(page.getByRole('heading', { name: 'ยอดขายสาขา B002' })).toBeVisible();
  await golden.step('เลือกดูเฉพาะสาขา B002');
  await golden.screen('hq-home-b002', { mask: await hqOwnData(page) });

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
  await golden.screen('back-to-hq-console', { mask: await hqOwnData(page) });
  // HQ's own data has the team's price-rate table (rounds 22-24, DB.dgHqRate); the data on the screen at the end is the branch's
  await golden.stateChange('hq-browse', before, { 'DB.dgHqRate': [{ by: {} }, null] });
  golden.done();
});
