import { test, expect } from '../support/test';
import { ownerPanelLicence } from '../support/licence';

// Replaces S03 in the new system (tests/intentional-changes.json): the old
// password is checked on the server and the new one stored there (T7); the
// sign-in screen has no demo account line (A3) and no way in without a
// password (A1), so S03's last step and its sign-in screenshot cannot happen.
// Its own goldens are recorded from the new system (owner 2026-12-08, docs/NOTES.md).

test('S105 ระบบใหม่: เจ้าของร้านเปลี่ยนรหัสผ่าน (ตรวจและเก็บที่ server) รหัสเดิมใช้ไม่ได้ รหัสใหม่ใช้ได้ และไม่มีทางเข้าโดยไม่กรอกรหัส', async ({ app, page, golden }) => {
  test.slow();
  // A new password has at least 8 characters, not 6 (security review proposal 2, the owner's decision of 2026-10-31).
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  await expect(page.getByRole('heading', { name: /บัญชีผู้ซื้อระบบ \(เจ้าของร้าน\)/ })).toBeVisible();
  const before = await app.state();
  const answer = async (text: string, button: string) => {
    await page.locator('input:focus').waitFor();
    await page.keyboard.type(text);
    await page.getByRole('button', { name: button, exact: true }).filter({ visible: true }).click();
  };

  await page.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน' }).click();
  await expect(page.getByText('ใส่รหัสผ่านเดิม', { exact: true })).toBeVisible();
  await golden.step('กดเปลี่ยนรหัสผ่าน ระบบถามรหัสผ่านเดิม');
  await answer('654321', 'ต่อไป');
  await golden.step('ใส่รหัสผ่านเดิมผิด');

  await page.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน' }).click();
  await answer('123456', 'ต่อไป');
  await expect(page.getByText('ตั้งรหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)')).toBeVisible();
  await golden.step('ใส่รหัสผ่านเดิมถูก ระบบให้ตั้งรหัสใหม่');
  await answer('dg123', 'บันทึก');
  await golden.step('รหัสใหม่สั้นกว่า 6 ตัว');

  await page.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน' }).click();
  await answer('123456', 'ต่อไป');
  await expect(page.getByText('ตั้งรหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)')).toBeVisible();
  await page.locator('input:focus').waitFor();
  await page.keyboard.type('drive2026');
  // Task 3.15: the licence shown is the server's (tests/support/licence.ts).
  await ownerPanelLicence(page);
  await golden.screen('new-password-typed');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).click();
  await golden.step('เปลี่ยนรหัสผ่านเป็น drive2026');
  await golden.stateChange('change-owner-password', before);

  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
  await page.getByPlaceholder('ชื่อผู้ใช้ อีเมล หรือเบอร์โทร').fill('dg1688');
  await page.getByPlaceholder('กรอกรหัสผ่าน').fill('123456');
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
  await expect(page.getByText('รหัสผู้ใช้/อีเมล หรือรหัสผ่านไม่ถูกต้อง').filter({ visible: true })).toBeVisible();
  await golden.step('ออกจากระบบ แล้วเข้าด้วยรหัสเดิม ถูกปฏิเสธ');
  // (S03's screenshot here showed the demo account line, which is gone.)

  await app.login('dg1688', 'drive2026');
  await golden.step('เข้าด้วยรหัสใหม่ได้');
  expect((await app.state()).DGB.shop.pass).toBe('********');

  // S03's last step used the demo way in without a password: there is none.
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
  await expect(page.getByRole('button', { name: /โดยไม่กรอกรหัส/ })).toHaveCount(0);
});
