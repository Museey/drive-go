import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// Owner's order 2026-12-06 (round 32), 08 บัญชี → รายงานภาษี:
// a) "ภพ30 เป็น 0 ก็บันทึก 0": a month whose ภ.พ.30 has nothing to pay is recorded as filed with 0.00 — 0 typed in the
//    amount box (an empty box is still asked for, S291). Nothing was paid: no payment voucher, no ledger entry; the line
//    says it was filed, and the owner can cancel the record. Before the fix 0 was refused.
// b) the summary table tells, under its ภ.ง.ด.3 / 53 row, what was remitted (day, method, amount, voucher) and what is
//    still owed, as the line under the ภ.พ.30 row does. Before the fix a remittance changed nothing in the summary
//    (only the line under the form's total in the table below).
// On 05/11/2569, October: ภ.ง.ด.3 1,250.00 and ภ.ง.ด.53 105.00 withheld on the trial data's expenses; ภ.พ.30 as in S291
// (output 3,631.95, covered by the input VAT carried in: 0.00 to pay).
async function go(page: Page, menu: RegExp, item: string) {
  const sub = page.getByRole('tab', { name: item, exact: true });
  if (!(await sub.isVisible())) await page.getByRole('button', { name: menu }).click();
  await sub.click();
}
const vatLine = (page: Page) => page.locator('#taxSumTbl').getByRole('row').filter({ hasText: /ภ\.พ\.30 (เดือน|แล้ว)/ }).last();
const pndRow = (page: Page) => page.locator('#taxSumTbl').getByRole('row').filter({ hasText: /^ภาษีหัก ณ ที่จ่ายที่กิจการต้องนำส่ง/ });
const pndSum = (page: Page) => page.locator('#taxSumTbl tr.pnd-remit-sum');
const formLine = (page: Page) => page.locator('#whtOutTbl tfoot tr.pnd-remit');

test('S572 ระบบใหม่: รายงานภาษี บันทึกนำส่ง ภ.พ.30 เดือนที่ไม่มียอดต้องชำระเป็น 0.00 ได้ (ไม่มีใบสำคัญจ่าย ไม่ลงบัญชี ยกเลิกได้) และตารางสรุปภาษีบอกยอด ภ.ง.ด.3 / 53 ที่นำส่งแล้วกับที่ค้างนำส่ง', async ({ app, page }) => {
  test.slow();
  await page.clock.setFixedTime(new Date('2026-11-05T09:00:00+07:00'));
  await app.loginAsOwner();
  await go(page, /^08 บัญชี/, 'รายงานภาษี');
  await page.getByLabel('งวดเดือน').filter({ visible: true }).fill('2026-10');
  await expect(page.getByText('สรุปภาษีที่ต้องนำส่ง — งวดเดือน ต.ค. 2569', { exact: true })).toBeVisible();

  // ---------- b) ภ.ง.ด.3 / 53 in the summary ----------
  await expect(pndRow(page)).toContainText('1,355.00');
  await expect(pndSum(page)).toHaveCount(1);
  await expect(pndSum(page)).toHaveText('ภ.ง.ด.3 ค้างนำส่ง 1,250.00 บาท ภ.ง.ด.53 ค้างนำส่ง 105.00 บาท');
  await expect(pndSum(page).getByRole('button')).toHaveCount(0);   // read only: the buttons are under each form's total

  await page.getByRole('button', { name: 'บันทึกนำส่ง ภ.ง.ด.53' }).click();
  await expect(page.getByText('นำส่งกรมสรรพากร 105.00 บาท (1 ราย) ภายในวันที่ 7 พฤศจิกายน 2569')).toBeVisible();
  await page.getByLabel('วิธีจ่าย').filter({ visible: true }).selectOption('เงินโอน');
  await page.getByRole('button', { name: 'บันทึกการนำส่ง' }).click();
  await expect(page.getByText(/^บันทึกนำส่ง ภ\.ง\.ด\.53 เดือนตุลาคม 2569 แล้ว · ใบสำคัญจ่าย MA-PV2611\d{5}$/)).toBeVisible();
  const pv = (await formLine(page).nth(1).textContent())!.match(/MA-PV2611\d{5}/)![0];
  await expect(pndSum(page)).toHaveText(`ภ.ง.ด.3 ค้างนำส่ง 1,250.00 บาท นำส่ง ภ.ง.ด.53 แล้ว 05/11/2569 (เงินโอน) 105.00 บาท · ใบสำคัญจ่าย ${pv}`);
  await expect(pndRow(page)).toContainText('1,355.00');   // the row's own figure: the month's tax on the forms
  await expect(formLine(page).nth(1)).toContainText(`นำส่ง ภ.ง.ด.53 แล้ว 05/11/2569 (เงินโอน) · ใบสำคัญจ่าย ${pv}`);
  // the ledger agrees: 2050 owes the ภ.ง.ด.3 only
  expect(await page.evaluate(`(PKG_LEDGER.balances('2026-11-05').find(b => b.code === '2050') || { credit: 0 }).credit`)).toBe(1250);

  // the owner cancels the remittance: the summary says it is owed again
  await formLine(page).nth(1).getByRole('button', { name: 'ยกเลิกการนำส่ง' }).click();
  await page.getByText('ระบุเหตุผลที่ยกเลิก (จำเป็น)').locator('..').getByRole('textbox').fill('ลงวันที่ผิด');
  await page.getByRole('button', { name: 'ยืนยันยกเลิกการนำส่ง', exact: true }).click();
  await expect(page.getByText(`ยกเลิกการนำส่ง ${pv} แล้ว`)).toBeVisible();
  await expect(pndSum(page)).toHaveText('ภ.ง.ด.3 ค้างนำส่ง 1,250.00 บาท ภ.ง.ด.53 ค้างนำส่ง 105.00 บาท');

  // ---------- a) ภ.พ.30 filed with 0.00 ----------
  await expect(vatLine(page)).toContainText('ต้องชำระ 0.00 บาท');
  await vatLine(page).getByRole('button', { name: 'บันทึกนำส่ง ภ.พ.30' }).click();
  await expect(page.getByText('ชำระกรมสรรพากรภายในวันที่ 15 พฤศจิกายน 2569 · ระบบคำนวณได้ 0.00 บาท')).toBeVisible();
  const amount = page.getByLabel('จำนวนเงินที่ชำระ (ตามแบบที่ยื่น)').filter({ visible: true });
  await amount.fill('0');
  await app.settle();
  const before = (await app.state()).DB;
  await page.getByRole('button', { name: 'บันทึกการนำส่ง' }).click();
  await expect(page.getByText('บันทึกนำส่ง ภ.พ.30 เดือนตุลาคม 2569 แล้ว · 0.00 บาท', { exact: true })).toBeVisible();
  await expect(vatLine(page)).toContainText('นำส่ง ภ.พ.30 แล้ว 05/11/2569 0.00 บาท');
  await expect(page.getByRole('button', { name: 'บันทึกนำส่ง ภ.พ.30' })).toHaveCount(0);
  await expect(vatLine(page).getByRole('button', { name: 'พิมพ์ใบสำคัญจ่าย' })).toHaveCount(0);
  await app.settle();
  let db = (await app.state()).DB;
  expect(db.taxPeriods['2026-10'].remit).toMatchObject({ done: true, date: '2026-11-05', pvNo: '', amt: 0 });
  expect(db.seq).toEqual(before.seq);   // no payment voucher number was taken
  expect(db.audit.at(-1)).toMatchObject({ kind: 'taxperiod', act: 'pay', note: 'นำส่งภาษีมูลค่าเพิ่ม (ภ.พ.30) เดือนตุลาคม 2569 0.00 บาท' });
  // nothing was paid: the ledger has no payment of ภ.พ.30
  expect(await page.evaluate(`PKG_LEDGER.entries().filter(e => e.src === 'vatpay').length`)).toBe(0);

  // it stays after the page is opened again
  await page.reload();
  await page.waitForFunction(() => document.documentElement.classList.contains('pkg-open'));
  await go(page, /^08 บัญชี/, 'รายงานภาษี');
  await page.getByLabel('งวดเดือน').filter({ visible: true }).fill('2026-10');
  await expect(vatLine(page)).toContainText('นำส่ง ภ.พ.30 แล้ว 05/11/2569 0.00 บาท');

  // the owner cancels the record with a reason: October is open to record again
  await vatLine(page).getByRole('button', { name: 'ยกเลิกการนำส่ง' }).click();
  await expect(page.getByRole('heading', { name: 'ยกเลิกการนำส่ง ภ.พ.30 เดือนตุลาคม 2569', exact: true })).toBeVisible();
  await page.getByText('ระบุเหตุผลที่ยกเลิก (จำเป็น)').locator('..').getByRole('textbox').fill('ต้องชำระตามแบบที่ยื่น');
  await page.getByRole('button', { name: 'ยืนยันยกเลิกการนำส่ง', exact: true }).click();
  await expect(page.getByText('ยกเลิกการนำส่ง ภ.พ.30 เดือนตุลาคม 2569 แล้ว', { exact: true })).toBeVisible();
  await expect(vatLine(page).getByRole('button', { name: 'บันทึกนำส่ง ภ.พ.30' })).toBeVisible();
  await app.settle();
  db = (await app.state()).DB;
  expect(db.taxPeriods['2026-10'].remit).toMatchObject({ done: false, voided: { pvNo: '', amt: 0, reason: 'ต้องชำระตามแบบที่ยื่น' } });
});
