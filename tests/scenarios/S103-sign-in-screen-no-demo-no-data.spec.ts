import { test, expect } from '../support/test';

// Replaces S00 in the new system (tests/intentional-changes.json): the sign-in
// screen no longer shows the test copy's demo account and password (A3) nor its
// way in without a password (A1), and before signing in the browser holds no
// shop data (design 4.6). Its own goldens are recorded from the new system (owner 2026-12-08, docs/NOTES.md).

test('S103 ระบบใหม่: หน้าเข้าระบบไม่มีบัญชีทดสอบและทางเข้าโดยไม่กรอกรหัส ก่อนเข้าระบบไม่มีข้อมูลร้าน แล้วเข้าระบบเห็นหน้าแรกเหมือน S00', async ({ app, page, golden }) => {
  await app.open();
  await expect(page.getByPlaceholder('กรอกรหัสผ่าน')).toBeVisible();
  await expect(page.getByText('บัญชีทดสอบ', { exact: false })).toHaveCount(0);
  await expect(page.getByText('dg1688 / 123456', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /โดยไม่กรอกรหัส/ })).toHaveCount(0);
  // The line where the demo account was shown is left empty once the program is ready.
  await expect(page.getByText('กำลังเตรียมโปรแกรม…')).toBeHidden();
  const before = await app.state();
  for (const list of ['receipts', 'quotes', 'cust', 'stock', 'emp', 'vendors'])
    expect(before.DB[list], `DB.${list} before signing in`).toEqual([]);
  expect(before.DGB.shop).not.toHaveProperty('pass');
  expect(before.DGB.shop).not.toHaveProperty('ownerUser');
  expect(before.DGB.shop).not.toHaveProperty('email');
  await golden.step('หน้าเข้าสู่ระบบ');

  await app.login('dg1688', '123456');
  await golden.step('หลังเข้าสู่ระบบ');
  await golden.screen('home');
  const after = await app.state();
  expect(after.DGB.session).toEqual({ who: 'owner' });
  // A3: the browser never gets the password itself.
  expect(after.DGB.shop.pass).toBe('********');
  // (Tax ids in the data also contain these digits, so look for the password as a value.)
  expect(JSON.stringify(after)).not.toContain('"123456"');
});
