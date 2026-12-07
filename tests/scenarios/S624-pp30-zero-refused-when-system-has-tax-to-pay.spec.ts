import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// Review of the outside team's screen work (2026-12-07, owner's decision ก26): since the team's round 32 (S572) a month's
// ภ.พ.30 can be recorded as filed with 0.00 — but 0 was taken for any month, also one where the system itself works out
// tax to pay, which left that month looking settled with nothing paid. Now 0 is taken only when the system's figure for
// the month is 0 (or its input VAT is more than its output VAT); otherwise it is refused with the system's figure.
// A sale of 1,000,000.00 + VAT 70,000.00 on 13/10/2569 gives October tax to pay after the input VAT carried in; seen on
// 05/11/2569, when October's ภ.พ.30 is due. (A month with nothing to pay still takes 0: S572, S576.)
async function go(page: Page, menu: RegExp, item: string) {
  const sub = page.getByRole('tab', { name: item, exact: true });
  if (!(await sub.isVisible())) await page.getByRole('button', { name: menu }).click();
  await sub.click();
}
const vatLine = (page: Page) => page.locator('#taxSumTbl').getByRole('row').filter({ hasText: /ภ\.พ\.30 (เดือน|แล้ว)/ }).last();

test('S624 ระบบใหม่: รายงานภาษี บันทึกนำส่ง ภ.พ.30 เป็น 0 ไม่ได้เมื่อระบบคำนวณว่าเดือนนั้นมีภาษีต้องชำระ ต้องกรอกยอดที่ชำระจริง', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();

  // 13/10/2569: a direct sale of one BR-001 at 1,000,000.00 (the price typed by hand), VAT 70,000.00
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).fill('BR-001');
  await page.getByRole('option', { name: /BR-001/ }).click();
  const price = page.locator('.modal.on .saPrice').first();   // the price box of the line (it has no label of its own)
  await price.fill('1000000');
  await price.press('Tab');
  await expect(page.getByText('1,070,000.00').filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true })).toBeVisible();
  await app.settle();

  // 05/11/2569, October: the system works out tax to pay
  await page.clock.setFixedTime(new Date('2026-11-05T09:00:00+07:00'));
  await page.reload();
  await page.waitForFunction(() => document.documentElement.classList.contains('pkg-open'));
  await go(page, /^08 บัญชี/, 'รายงานภาษี');
  await page.getByLabel('งวดเดือน').filter({ visible: true }).fill('2026-10');
  await expect(page.getByText('สรุปภาษีที่ต้องนำส่ง — งวดเดือน ต.ค. 2569', { exact: true })).toBeVisible();
  const lineText = (await vatLine(page).innerText()).replace(/\s+/g, ' ');
  const due = (lineText.match(/ต้องชำระ ([\d,]+\.\d\d) บาท/) || [])[1];
  expect(due, lineText).toBeTruthy();
  const dueNumber = Number(due.replace(/,/g, ''));
  expect(dueNumber).toBeGreaterThan(0);

  // 0 typed: refused with the system's figure, nothing recorded
  await vatLine(page).getByRole('button', { name: 'บันทึกนำส่ง ภ.พ.30' }).click();
  await expect(page.getByText(`ชำระกรมสรรพากรภายในวันที่ 15 พฤศจิกายน 2569 · ระบบคำนวณได้ ${due} บาท`)).toBeVisible();
  const amount = page.getByLabel('จำนวนเงินที่ชำระ (ตามแบบที่ยื่น)').filter({ visible: true });
  await expect(amount).toHaveValue(dueNumber.toFixed(2));
  await amount.fill('0');
  await page.getByRole('button', { name: 'บันทึกการนำส่ง' }).click();
  await expect(page.getByText(`ระบบคำนวณภาษีที่ต้องชำระของเดือนนี้ได้ ${due} บาท — บันทึก 0 ได้เฉพาะเดือนที่ไม่มีภาษีต้องชำระ`, { exact: true })).toBeVisible();
  await app.settle();
  const db = (await app.state()).DB;
  expect(((db.taxPeriods || {})['2026-10'] || {}).remit).toBeUndefined();
  expect(db.audit.filter((a: any) => a.kind === 'taxperiod')).toEqual([]);
  await expect(vatLine(page).getByRole('button', { name: 'บันทึกนำส่ง ภ.พ.30' })).toBeVisible();

  // the system's figure left in the box: recorded as paid
  await vatLine(page).getByRole('button', { name: 'บันทึกนำส่ง ภ.พ.30' }).click();
  await expect(amount).toHaveValue(dueNumber.toFixed(2));
  await page.getByRole('button', { name: 'บันทึกการนำส่ง' }).click();
  await expect(page.getByText(/^บันทึกนำส่ง ภ\.พ\.30 เดือนตุลาคม 2569 แล้ว/)).toBeVisible();
  await app.settle();
  expect((await app.state()).DB.taxPeriods['2026-10'].remit).toMatchObject({ done: true, amt: dueNumber });
});
