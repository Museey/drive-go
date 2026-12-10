import { test, expect } from '../support/test';

// Team's round 32 (2026-12-06, item 6): the label at the top of the quotation window ("เลขที่ … · ร่าง") kept the word
// "ร่าง" after the quotation was sent for approval and after it was approved; it now follows the window's approval
// status. The round had no permanent scenario (review of 2026-12-07).
test('S627 ระบบใหม่: ป้ายเลขที่บนหัวหน้าต่างใบเสนอราคาเปลี่ยนจาก ร่าง เป็น รออนุมัติ และ อนุมัติแล้ว ตามสถานะการอนุมัติ', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  await page.getByText('MA-QT261000001', { exact: true }).filter({ visible: true }).first().click();
  const label = (status: string) => page.getByText(`เลขที่ MA-QT261000001 · ${status}`, { exact: true });
  await expect(label('ร่าง')).toBeVisible();

  // sent for approval
  await page.getByRole('button', { name: 'ส่งขออนุมัติ', exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'ส่งขออนุมัติโดยไม่มีค่าแรง' }).click();
  await expect(page.getByRole('button', { name: 'ไม่อนุมัติ / ตีกลับ' }).filter({ visible: true })).toBeVisible();
  await expect(label('รออนุมัติ')).toBeVisible();
  await expect(label('ร่าง')).toHaveCount(0);

  // approved
  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).filter({ visible: true }).first().click();
  await expect(label('อนุมัติแล้ว')).toBeVisible();
  await expect(label('รออนุมัติ')).toHaveCount(0);
  await app.settle();

  // closed and opened again: still "อนุมัติแล้ว"
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await page.getByText('MA-QT261000001', { exact: true }).filter({ visible: true }).first().click();
  await expect(label('อนุมัติแล้ว')).toBeVisible();

  // another quotation opened after it shows its own status, not the last window's: MA-QT261000002 is waiting for
  // approval in the fixture (MA-QT261000003 and MA-QT261000004 are approved; only MA-QT261000001 was a draft). The label
  // first shows the document's own status word ("ร่าง") and is rewritten from the approval chip about 60 ms later, so
  // the final status is what is checked (until 2026-12-08 this step opened the approved MA-QT261000004 and expected
  // "ร่าง", which only passed when the check ran before that rewrite).
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await page.getByText('MA-QT261000002', { exact: true }).filter({ visible: true }).first().click();
  const label2 = (status: string) => page.getByText(`เลขที่ MA-QT261000002 · ${status}`, { exact: true });
  await expect(label2('รออนุมัติ')).toBeVisible();
  await expect(label2('อนุมัติแล้ว')).toHaveCount(0);
  await expect(label2('ร่าง')).toHaveCount(0);
});
