import { test, expect } from '../support/test';

// Replaces S20 in the new system (tests/intentional-changes.json, task 3.5,
// decision R2): a part payment has its receipt too — MA-RE261000004 for the
// 3,000.00 transferred, 2,810.10 still owed — and the receipt window opens.
// Its own goldens are recorded from the new system (owner 2026-12-08, docs/NOTES.md).

test('S152 ระบบใหม่: รับชำระบางส่วนด้วยเงินโอนจากหน้าแรก ได้ใบเสร็จรับเงินของเงินที่รับและเปิดใบเสร็จ', async ({ app, page, golden }) => {
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  const row = page.getByRole('row').filter({ hasText: 'MA-SA261000005' }).filter({ visible: true });
  await row.getByRole('button', { name: 'รับชำระ', exact: true }).click();
  await golden.step('หน้ารับชำระ MA-SA261000005');

  await page.getByRole('button', { name: 'โอน แตะเพื่อเพิ่ม' }).click();
  await page.getByLabel('จำนวนเงิน').filter({ visible: true }).fill('3000');
  await page.getByLabel('ธนาคาร / บัญชีที่รับโอน').filter({ visible: true })
    .selectOption({ label: 'ธนาคารกสิกรไทย 123-4-56789-0 (หจก.เอกหม้อน้ำ)' });
  await page.getByText('รับน้อยกว่ายอดที่ต้องรับ 2,810.10 บาท').filter({ visible: true }).waitFor();
  await golden.step('กรอกเงินโอน 3,000 บาท');
  await golden.screen('pay-panel-transfer');

  const before = await app.state();
  await page.getByRole('button', { name: 'บันทึกรับชำระ' }).click();
  await expect(page.getByRole('heading', { name: 'ใบเสร็จรับเงิน MA-RE261000004' })).toBeVisible();
  await app.settle();
  expect(await app.signature()).toEqual({ page: ['00 Mr.DriveGo 0'],
    popups: ['ใบตัดสต็อกขายสินค้า MA-SA261000005', 'ใบเสร็จรับเงิน MA-RE261000004'],
    messages: ['รับชำระ 3,000.00 บาท · ใบเสร็จ MA-RE261000004 · คงค้าง 2,810.10 บาท'] });
  // (the step after saving is checked here, not recorded as a golden step: signature() takes the messages it reads)
  await golden.stateChange('pay-transfer-partial', before);
  const rcpt = page.locator('#mSaleRcpt');
  await expect(rcpt.getByText('ชำระบางส่วน', { exact: true })).toBeVisible();
  await expect(rcpt.getByRole('row').filter({ hasText: 'คงค้างหลังใบนี้' })).toContainText('2,810.10');
});
