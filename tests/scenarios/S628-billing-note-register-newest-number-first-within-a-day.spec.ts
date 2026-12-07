import { test, expect } from '../support/test';

// Team's round 32 (2026-12-06, item 8ค): the billing-note register (4.5) was ordered by the date alone, so notes of the
// same day stood oldest first, against their running numbers; within a day the higher number is now on top, as in the
// quotation and receipt registers. The round had no permanent scenario (review of 2026-12-07).
// Trial data: MA-BL261000001 of 13/10/2569; the note made here is MA-BL261000002 of the same day.
test('S628 ระบบใหม่: ทะเบียนใบวางบิล ใบที่ออกวันเดียวกันเรียงเลขที่มากกว่าอยู่บน', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  await page.getByText('ใบเสร็จรับเงิน / ใบกำกับภาษี', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('tab', { name: '4.5 ใบวางบิล' }).click();
  const numbers = async () => (await page.getByRole('row').filter({ visible: true }).allInnerTexts())
    .map(t => (t.match(/MA-BL\d+/) || [''])[0]).filter(Boolean);
  await expect.poll(numbers).toEqual(['MA-BL261000001']);

  await page.getByRole('button', { name: '+ สร้างใบวางบิลใหม่' }).click();
  await page.getByPlaceholder('พิมพ์ชื่อ / บริษัท / เบอร์โทร / ทะเบียนรถ').filter({ visible: true }).fill('วิภา');
  await page.getByText('วิภา ศรีสมบูรณ์', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'ดึงใบเสร็จค้างชำระ' }).click();
  await page.getByText('เลือกแล้ว 2 ใบ · ยอดรวม 10,368.30 บาท').filter({ visible: true }).waitFor();
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await page.getByText('ใบวางบิลเป็นเอกสารแสดงยอดค้างของลูกค้า').filter({ visible: true }).waitFor();
  await app.settle();
  const notes = (await app.state()).DB.billings;
  expect(notes.map((b: any) => [b.no, b.date])).toEqual([['MA-BL261000001', '2026-10-13'], ['MA-BL261000002', '2026-10-13']]);

  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await expect.poll(numbers).toEqual(['MA-BL261000002', 'MA-BL261000001']);
});
