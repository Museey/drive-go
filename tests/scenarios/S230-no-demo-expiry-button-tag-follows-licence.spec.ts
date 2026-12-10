import { test, expect } from '../support/test';

// Replaces S06 in the new system (tests/intentional-changes.json, task 3.15, decisions A1 and 15.1): the shop's
// licence is DriveGo's, on the server, so the demo button "เดโม: จำลองครบ 15 วัน" is gone (hidden where it was) and
// the owner panel's tag counts to the licence's last day — the test shop's licence is the fixture's, a trial to
// 10/02/2570, so the tag reads "ทดลองใช้ เหลือ 120 วัน" like the top bar's 120 days (the legacy tag counted 15 days
// from the cloud account's own trialStart). The steps that pressed the demo button cannot happen; signing in again
// and the rest of menu 10's screen as in S06. Its own goldens are recorded from the new system (owner 2026-12-08, docs/NOTES.md).

test('S230 ระบบใหม่: เมนู 10 ไม่มีปุ่มเดโม "จำลองครบ 15 วัน" ป้ายในแผงบัญชีผู้ซื้อระบบนับตามวันหมดอายุที่ server ออกจากระบบแล้วเข้าใหม่ได้ตามปกติ', async ({ app, page, golden }) => {
  await app.loginAsOwner();
  await expect(page.getByText(/^Expired Date/).filter({ visible: true })).toHaveText('Expired Date 10/02/2570 · เหลืออายุการใช้งาน 120 วัน');
  await golden.step('หน้าแรก');

  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  const tag = page.getByText('ทดลองใช้ เหลือ 120 วัน', { exact: true });
  await expect(tag).toBeVisible();
  await expect(page.getByText(/ทดลองใช้ เหลือ 15 วัน|หมดอายุทดลองใช้/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'เดโม: จำลองครบ 15 วัน' })).toHaveCount(0);
  await golden.step('เมนู 10 แสดงทดลองใช้เหลือ 120 วัน');   // the tag counts the licence (above); S06's demo button steps cannot happen
  await golden.screen('trial-expired-tag');

  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
  await app.login('dg1688', '123456');
  await golden.step('ออกจากระบบแล้วเข้าใหม่ ยังเข้าใช้งานได้ ไม่มีหน้าล็อก');
});
