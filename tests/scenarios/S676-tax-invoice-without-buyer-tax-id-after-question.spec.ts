import { test, expect } from '../support/test';

// New system 2026-12-16 (the team via the owner, NOTES.md "ใบกำกับภาษีไม่บังคับเลขผู้เสียภาษีของผู้ซื้อ"): a tax invoice may be
// issued without the buyer's tax ID (it was refused "ใส่เลขประจำตัวผู้เสียภาษีของผู้ซื้อก่อน"), after a question that says a
// VAT-registered buyer cannot claim it; the printed invoice shows "-" for the number.
test('S676 ออกใบกำกับภาษีให้ลูกค้าที่ไม่มีเลขประจำตัวผู้เสียภาษี ระบบถามยืนยันก่อน', async ({ app, page, golden }) => {
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('tab', { name: '4.6 ใบกำกับภาษี' }).click();
  await page.getByRole('button', { name: '+ ออกใบกำกับภาษีใหม่' }).click();
  await page.getByRole('row').filter({ hasText: 'MA-SA261000002' }).filter({ visible: true }).getByRole('radio').check();
  await page.getByRole('button', { name: 'ออกใบกำกับภาษี', exact: true }).click();
  await expect(page.getByPlaceholder('13 หลัก').filter({ visible: true })).toHaveValue('');
  await expect(page.getByText('ลูกค้ารายนี้ยังไม่มีเลขประจำตัวผู้เสียภาษี — ออกใบกำกับภาษีได้โดยไม่ใส่ ถ้ามีให้ใส่ (ระบบจะเก็บไว้ที่ข้อมูลลูกค้าด้วย)', { exact: true })).toBeVisible();
  await golden.step('เลือกใบ MA-SA261000002 ของสมชาย ใจดี ไม่มีเลขผู้เสียภาษี');
  await golden.screen('tax-window-no-tax-id');

  const save = page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first();
  await save.click();
  await expect(page.getByText('ไม่มีเลขประจำตัวผู้เสียภาษีของผู้ซื้อ', { exact: true })).toBeVisible();
  await golden.step('กดบันทึก ระบบถามยืนยัน');
  await page.getByRole('button', { name: 'ยังไม่ตอนนี้', exact: true }).click();
  await app.settle();
  expect((await app.state()).DB.receipts.find((r: any) => r.no === 'MA-SA261000002').taxNo).toBeFalsy();
  await golden.step('ตอบยังไม่ตอนนี้ ยังไม่ออกใบกำกับภาษี');

  const before = await app.state();
  await save.click();
  await page.getByRole('button', { name: 'ตกลง', exact: true }).click();
  await expect(page.getByRole('button', { name: 'พิมพ์ใบกำกับภาษี (ต้นฉบับ + สำเนา)' })).toBeVisible();
  await golden.step('ตอบตกลง ออกใบกำกับภาษีแล้ว');
  await golden.stateChange('issue', before);
  const bill = (await app.state()).DB.receipts.find((r: any) => r.no === 'MA-SA261000002');
  expect(bill.taxNo).toBe('MA-TX261000004');
});
