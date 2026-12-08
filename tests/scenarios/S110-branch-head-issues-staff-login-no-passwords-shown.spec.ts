import { test, expect } from '../support/test';
import type { Page } from '@playwright/test';

test.use({ dataset: 'franchise-trial' });

// Replaces S96 in the new system (tests/intentional-changes.json, decision A3):
// the branch head's account panel shows ******** instead of each employee's
// password, so the head gives the employee the password from the message shown
// when it is set. Task 3.9 (finding 42, approved): the warehouse employee has no
// "ดูยอดเงินและมูลค่าในหน้าแรก", so the home card of sales waiting for payment keeps its count and drops the amount.
// Its own goldens are recorded from the new system (owner 2026-12-08, docs/NOTES.md).

async function signOut(page: Page) {
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
}

// The legacy prompt box has no label; it takes the focus when the prompt opens.
async function answerPrompt(page: Page, value: string, button: string) {
  const ok = page.getByRole('button', { name: button, exact: true }).filter({ visible: true });
  await ok.waitFor();
  await page.locator('input:focus').waitFor();
  if (value) await page.keyboard.type(value);
  await ok.click();
}

test('S110 ระบบใหม่: หัวหน้าสาขาออกบัญชีให้พนักงานคลัง ตารางบัญชีไม่แสดงรหัสผ่าน รหัสใหม่แจ้งในข้อความครั้งเดียว พนักงานเข้าระบบได้', async ({ app, page, golden }) => {
  test.slow();
  // Passwords the system makes are 8 digits, not 4 (security review proposal 2, the owner's decision of 2026-10-31).
  await app.open();
  await app.login('b001', '1234');
  await page.getByRole('button', { name: /10 ตั้งค่าองค์กร/ }).click();
  const panel = page.locator('.panel').filter({ hasText: 'บัญชีเข้าระบบของพนักงาน (SHB) — สาขา B001 สาขาหลัก รังสิต' }).filter({ visible: true });
  await expect(panel).toBeVisible();
  await expect(page.getByText('สาขาแฟรนไชส์ — ส่วนนี้เห็นเฉพาะรหัส HQ')).toBeHidden();
  await golden.step('หัวหน้าสาขา B001 เปิดเมนู 10 เห็นแผงบัญชีพนักงาน (SHB)');
  // A3: every account that has a password shows ******** (the test copy showed 5678).
  const passwords = panel.getByRole('cell', { name: '********', exact: true });
  await expect(passwords).toHaveCount(1);
  await expect(panel.getByRole('cell', { name: /^\d{8}$/ })).toHaveCount(0);
  await golden.screen('shb-panel');
  const before = await app.state();

  const row = panel.getByRole('row').filter({ hasText: 'EMP007' });
  await row.getByRole('button', { name: '+ ออกบัญชีเข้าระบบ' }).click();
  await golden.step('ถามชื่อผู้ใช้ของ สมปอง คลังแน่น');
  await answerPrompt(page, 'b002', 'ต่อไป');
  await expect(row.getByRole('button', { name: '+ ออกบัญชีเข้าระบบ' })).toBeVisible();
  await golden.step('ใช้ชื่อผู้ใช้ของสาขาอื่น ถูกปฏิเสธ');

  await row.getByRole('button', { name: '+ ออกบัญชีเข้าระบบ' }).click();
  await answerPrompt(page, '', 'ต่อไป');
  await expect(row.getByRole('button', { name: 'รีเซ็ตรหัสผ่าน' })).toBeVisible();
  await golden.step('เว้นว่าง ได้ชื่อผู้ใช้ที่ระบบแนะนำ พร้อมรหัสผ่านสุ่ม');

  await row.getByRole('textbox').fill('sompong');
  await row.getByRole('textbox').press('Tab');
  await golden.step('เปลี่ยนชื่อผู้ใช้เป็น sompong');
  await row.getByRole('button', { name: 'รีเซ็ตรหัสผ่าน' }).click();
  // The new password is told once, in the message.
  const told = page.getByText(/^รหัสผ่านใหม่ของ สมปอง คลังแน่น คือ \d{8}$/);
  await expect(told).toBeVisible();
  const password = (await told.innerText()).trim().split(' คือ ')[1];
  await golden.step('รีเซ็ตรหัสผ่าน ได้รหัสสุ่มใหม่');
  await expect(row.getByRole('cell').nth(3)).toHaveText('********');
  await golden.screen('shb-account-issued');
  await golden.stateChange('staff-account', before);

  await signOut(page);
  await app.login('sompong', password);
  await expect(page.getByRole('navigation')).toMatchAriaSnapshot(`
    - navigation:
      - /children: equal
      - button "◀ พับเมนู"
      - button /00 Mr\\.DriveGo/
      - button /04 ใบเสร็จรับเงิน \\/ ใบกำกับภาษี/
      - button /05 ข้อมูลผู้ขาย/
      - button /06 รายจ่าย \\/ ซื้อสินค้า/
      - button /07 รายการสินค้าคงคลัง/
  `);
  await golden.step('พนักงานคลังเข้าระบบด้วยบัญชีของตัวเอง');
  const waiting = page.locator('#pkgSfHome');
  await expect(waiting).toContainText('ค้างข้ามวัน');
  await expect(waiting).not.toContainText('฿');
  await golden.screen('staff-home');

  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  const beforeRequest = await app.state();
  await page.getByRole('button', { name: '+ เพิ่มบรรทัดเอง' }).click();
  const line = page.getByRole('table').filter({ hasText: 'จำนวนขอเบิก' }).getByRole('row').nth(1);
  await line.getByRole('combobox').fill('BR-001');
  await line.getByRole('combobox').press('Tab');
  await line.getByRole('spinbutton').fill('12');
  await line.getByRole('spinbutton').press('Tab');
  await page.getByRole('button', { name: '📨 ส่งใบขอเบิกไป HQ' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'REQ-6910-0001' })).toContainText('รอ HQ อนุมัติ');
  await golden.step('พนักงานคลังส่งใบขอเบิกไป HQ');
  await golden.stateChange('staff-request', beforeRequest);
});
