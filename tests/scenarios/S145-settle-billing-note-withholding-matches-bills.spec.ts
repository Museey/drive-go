import { test, expect } from '../support/test';

// Replaces S25 in the new system (tests/intentional-changes.json, task 3.4,
// decision R7 "แก้ข้อ 4"): in the settle window the withholding table's
// "คงค้าง" of MA-SA261000008 is the bill table's (2,683.50 after the 45.00
// withheld; the legacy app showed 2,728.50 there), and the audit line of that
// payment names the withholding. Since task 3.5 the audit lines also name the
// receipts and each bill's payment holds only its own share of the cash.
// Its own goldens are recorded from the new system (owner 2026-12-08, docs/NOTES.md).

test('S145 ระบบใหม่: รับชำระตามใบวางบิลด้วยเงินสด ลูกค้าหัก ณ ที่จ่าย ตารางหัก ณ ที่จ่ายแสดงยอดคงค้างเท่ากับตารางบิล และบันทึกการแก้ไขบอกยอดหัก', async ({ app, page, golden }) => {
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  await page.getByText('ใบเสร็จรับเงิน / ใบกำกับภาษี', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('tab', { name: '4.5 ใบวางบิล' }).click();
  await golden.step('4.5 ใบวางบิล');

  await page.getByRole('row').filter({ hasText: 'MA-BL261000001' }).filter({ visible: true })
    .getByRole('button', { name: 'ไปหน้าตัดชำระลูกหนี้' }).click();
  await page.getByRole('spinbutton', { name: 'หัก ณ ที่จ่ายของ MA-SA261000008' }).waitFor();
  await golden.step('หน้าตัดชำระลูกหนี้ของใบวางบิล MA-BL261000001');

  await page.getByRole('button', { name: 'เงินสดเต็มจำนวน' }).filter({ visible: true }).click();
  await page.getByRole('radio', { name: 'แยกใบเสร็จตามบิล' }).check();
  await page.getByText('รับชำระ ฿3,304.10 · ตัดครบ 2 ใบ').filter({ visible: true }).waitFor();
  // The window draws its withholding table again just after each click (51.js again()): try again if the button was replaced.
  await expect(() => page.getByRole('button', { name: 'ยังไม่ได้รับ — ตามทีหลัง' }).scrollIntoViewIfNeeded({ timeout: 2000 })).toPass();
  await golden.step('เงินสดเต็มจำนวน 3,304.10 แยกใบเสร็จตามบิล');
  // The withholding table's "คงค้าง" is what the bill table shows.
  const whtRow = page.getByRole('row').filter({ has: page.getByRole('spinbutton', { name: 'หัก ณ ที่จ่ายของ MA-SA261000008' }) });
  await expect(whtRow.getByRole('cell').nth(1)).toHaveText('2,683.50');
  await expect(page.getByRole('row').filter({ hasText: 'MA-SA261000008' }).filter({ hasText: '07/11/2569' })).toContainText('2,683.50');
  await expect(page.getByRole('row').filter({ has: page.getByRole('spinbutton', { name: 'หัก ณ ที่จ่ายของ MA-SA261000007' }) })
    .getByRole('cell').nth(1)).toHaveText('620.60');
  await golden.screen('settle-billing');

  await page.getByRole('button', { name: 'ตรวจก่อนบันทึก' }).filter({ visible: true }).click();
  const confirm = page.getByRole('button', { name: 'ยืนยันบันทึกรับชำระ ฿3,304.10' });
  await confirm.waitFor();
  await golden.step('ตรวจก่อนบันทึก');

  const before = await app.state();
  await confirm.click();
  await expect(confirm).toBeHidden();
  await golden.step('หลังยืนยันบันทึกรับชำระ');
  // The audit line of MA-SA261000008 names the withholding: 'รับชำระ 2,683.50 บาท (เงินสด) · ลูกค้าหัก ณ ที่จ่าย 45.00 บาท · ใบเสร็จ MA-RE261000005 · ชำระครบแล้ว'.
  // Task 3.5 (R2, R8-ข): each audit line names its receipt, and with separate receipts each bill's payment holds only its own
  // share of the cash (the legacy app put the whole 3,304.10 on both, so each receipt printed "เงินสด 3,304.10").
  await golden.stateChange('settle-billing-note', before);

  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await page.getByRole('row').filter({ hasText: 'MA-BL261000001' }).filter({ visible: true })
    .getByText('รับชำระแล้ว').waitFor();
  await golden.step('กลับรายการใบวางบิล');
  await golden.screen('billing-list-paid');
});
