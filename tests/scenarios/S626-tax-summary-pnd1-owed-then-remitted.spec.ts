import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// Team's round 32 (2026-12-06), 08 บัญชี → รายงานภาษี: the summary table says, under its ภ.ง.ด.1 row, whether the income
// tax withheld from the month's salaries is still owed or was remitted (day, method, amount, payment voucher), as it does
// under the ภ.ง.ด.3 / 53 row (S572). S572 has no salary with tax, so that line had no scenario (review of 2026-12-07).
// The row's own figure stays the month's tax; the line is read only (the button is on the payroll page, S174).
async function go(page: Page, menu: RegExp, item: string) {
  const sub = page.getByRole('tab', { name: item, exact: true });
  if (!(await sub.isVisible())) await page.getByRole('button', { name: menu }).click();
  await sub.click();
}
const asked = (page: Page, title: string) => page.locator('div.panel').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
const pnd1Row = (page: Page) => page.locator('#taxSumTbl').getByRole('row').filter({ hasText: 'ภาษีเงินเดือนหัก ณ ที่จ่ายที่ต้องนำส่ง (ภ.ง.ด.1)' });
const pnd1Line = (page: Page) => page.locator('#taxSumTbl').getByRole('row').filter({ hasText: /^\s*(ภ\.ง\.ด\.1 ค้างนำส่ง|นำส่ง ภ\.ง\.ด\.1 แล้ว)/ });

test('S626 ระบบใหม่: รายงานภาษี ใต้แถว ภ.ง.ด.1 ของตารางสรุปบอกว่าภาษีเงินเดือนค้างนำส่งเท่าไร และเมื่อนำส่งแล้วบอกวันที่ วิธีจ่าย ยอด และเลขใบสำคัญจ่าย', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();

  // no salary paid yet: no ภ.ง.ด.1 row, no line
  await go(page, /^08 บัญชี/, 'รายงานภาษี');
  await expect(page.getByText('สรุปภาษีที่ต้องนำส่ง — งวดเดือน ต.ค. 2569', { exact: true })).toBeVisible();
  await expect(pnd1Line(page)).toHaveCount(0);

  // October's salaries with 1,250 + 300 withheld, recorded and paid
  await go(page, /^06 รายจ่าย/, '4 · จ่ายเงินเดือน');
  const row = (code: string) => page.locator('#payTbl').getByRole('row').filter({ hasText: code });
  for (const [code, tax] of [['EMP001', '1250'], ['EMP002', '300']]) {
    await row(code).getByLabel(`ภาษีหัก ณ ที่จ่าย ${code}`).fill(tax);
    await row(code).getByLabel(`ภาษีหัก ณ ที่จ่าย ${code}`).press('Tab');
  }
  await page.getByRole('button', { name: 'บันทึกจ่ายเงินเดือนงวดนี้' }).click();
  await asked(page, 'บันทึกเงินเดือน งวด ต.ค. 2569').getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(page.getByText('ภาษีหัก ณ ที่จ่าย 1,550.00 บาท — นำส่งหลังจ่ายเงินเดือน', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'จ่ายเงินเดือน', exact: true }).click();
  await asked(page, 'จ่ายเงินเดือน งวด ต.ค. 2569').getByRole('button', { name: 'บันทึกการจ่าย' }).click();
  await expect(page.getByText('ภาษี ภ.ง.ด.1 ค้างนำส่ง', { exact: true })).toBeVisible();

  // the summary: owed
  await go(page, /^08 บัญชี/, 'รายงานภาษี');
  await expect(pnd1Row(page).getByRole('cell').last()).toHaveText('1,550.00');
  await expect(pnd1Line(page)).toHaveCount(1);
  await expect(pnd1Line(page)).toHaveText('ภ.ง.ด.1 ค้างนำส่ง 1,550.00 บาท');
  await expect(pnd1Line(page).getByRole('button')).toHaveCount(0);   // read only
  // it is the row right under the ภ.ง.ด.1 row
  expect(await pnd1Row(page).evaluate(r => (r.nextElementSibling as HTMLElement).innerText.trim())).toBe('ภ.ง.ด.1 ค้างนำส่ง 1,550.00 บาท');

  // remitted in cash on the payroll page
  await go(page, /^06 รายจ่าย/, '4 · จ่ายเงินเดือน');
  await page.getByRole('button', { name: 'นำส่ง ภ.ง.ด.1', exact: true }).click();
  const remit = asked(page, 'นำส่งภาษีหัก ณ ที่จ่าย (ภ.ง.ด.1) งวด ต.ค. 2569');
  await remit.getByLabel('วิธีจ่าย').selectOption('เงินสด');
  await remit.getByRole('button', { name: 'บันทึกการนำส่ง' }).click();
  await expect(page.getByText('นำส่ง ภ.ง.ด.1 แล้ว 13/10/2569 (เงินสด) · ใบสำคัญจ่าย MA-PV261000002', { exact: true })).toBeVisible();

  // the summary: remitted, with the day, the method, the amount and the voucher; the row's figure is still the month's tax
  await go(page, /^08 บัญชี/, 'รายงานภาษี');
  await expect(pnd1Line(page)).toHaveCount(1);
  await expect(pnd1Line(page)).toHaveText('นำส่ง ภ.ง.ด.1 แล้ว 13/10/2569 (เงินสด) 1,550.00 บาท · ใบสำคัญจ่าย MA-PV261000002');
  await expect(pnd1Row(page).getByRole('cell').last()).toHaveText('1,550.00');

  // it stays after the page is opened again
  await app.settle();
  await page.reload();
  await page.waitForFunction(() => document.documentElement.classList.contains('pkg-open'));
  await go(page, /^08 บัญชี/, 'รายงานภาษี');
  await expect(pnd1Line(page)).toHaveText('นำส่ง ภ.ง.ด.1 แล้ว 13/10/2569 (เงินสด) 1,550.00 บาท · ใบสำคัญจ่าย MA-PV261000002');
});
