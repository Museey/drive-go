import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// Fix 2026-12-07 (docs/TEAM-RETURN-2026-12-06.md ก8, bug 12; frontend/js/94-dg-ux.js AUDITBIN part 1 and SHARE).
// A document printed before asks for the reason first ("พิมพ์เอกสารซ้ำ", owner 2026-12-04 round 15).
// Before the fix: pressing "ยกเลิก" there left the print in the document's history when the paper's number is not the
// number of the document it is logged under (a tax invoice of a receipt, an invoice of a stock cut …), so it was
// still counted; and "ส่งลิงก์" went through the print button, so it was counted as a print and asked for a reprint
// reason.
// Now: cancel = nothing printed, nothing in the history, nothing counted. A link is not a print.
async function recordPrints(page: Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.__printed = [];
    window.print = () => {
      window.dispatchEvent(new Event('beforeprint'));
      w.__printed.push(document.title);
      window.dispatchEvent(new Event('afterprint'));
    };
  });
}
const printed = (page: Page) => page.evaluate(() => (window as any).__printed.length as number);
/* what the shop's data says about printing: history lines "print", and the block's count for a number */
const prints = (page: Page, no: string) => page.evaluate(`(() => ({
  history: (DB.audit || []).filter(a => a.act === 'print').length,
  count: ((DB.dgAudit && DB.dgAudit.prints || {})[${JSON.stringify(no)}] || {}).n || 0,
}))()`) as Promise<{ history: number; count: number }>;
const reasonWindow = (page: Page) => page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'พิมพ์เอกสารซ้ำ' }) });

async function go(page: Page, menu: RegExp, item: string) {
  const sub = page.getByRole('tab', { name: item, exact: true });
  if (!(await sub.isVisible())) await page.getByRole('button', { name: menu }).click();
  await sub.click();
}
const close = (page: Page) => page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

test('S621 ระบบใหม่: กดยกเลิกในหน้าต่างเหตุผลพิมพ์ซ้ำ = ไม่ได้พิมพ์ ไม่ลงประวัติ ไม่นับ และ "ส่งลิงก์" ไม่ใช่การพิมพ์', async ({ app, page }) => {
  test.slow();
  await recordPrints(page);
  await app.loginAsOwner();

  // ---- a tax invoice from the list of 4.6: its print is logged under the receipt's number, the paper carries the TX number
  const TX = 'MA-TX261000001';
  await go(page, /^04 ใบเสร็จรับเงิน/, '4.6 ใบกำกับภาษี');
  const tx = page.getByRole('row').filter({ hasText: TX }).filter({ visible: true }).first();
  const p0 = await prints(page, TX);
  expect(p0.count).toBe(0);

  // the first print: no question, printed once, one line in the history, counted once
  await tx.getByRole('button', { name: 'พิมพ์', exact: true }).click();
  await expect.poll(() => printed(page)).toBe(1);
  await expect(reasonWindow(page)).toHaveCount(0);
  expect(await prints(page, TX)).toEqual({ history: p0.history + 1, count: 1 });
  await expect(tx.getByText('พิมพ์แล้ว 1 ครั้ง')).toBeVisible();

  // again: the reason window must come, and nothing is printed while it is open
  await tx.getByRole('button', { name: 'พิมพ์', exact: true }).click();
  await expect(reasonWindow(page)).toBeVisible();
  await expect(reasonWindow(page)).toContainText('เอกสาร ' + TX + ' พิมพ์แล้ว 1 ครั้ง');
  await page.waitForTimeout(300);
  expect(await printed(page)).toBe(1);
  // "พิมพ์" without a reason is refused
  await reasonWindow(page).getByRole('button', { name: 'พิมพ์', exact: true }).click();
  await expect(reasonWindow(page).getByText('กรุณาเลือกเหตุผลก่อนพิมพ์')).toBeVisible();
  // cancel: not printed, no line left in the history, not counted
  await reasonWindow(page).getByRole('button', { name: 'ยกเลิก', exact: true }).click();
  await expect(page.getByText('ยกเลิกการพิมพ์ซ้ำ', { exact: true }).first()).toBeVisible();
  await expect(reasonWindow(page)).toHaveCount(0);
  await page.waitForTimeout(400);
  expect(await printed(page)).toBe(1);
  expect(await prints(page, TX)).toEqual({ history: p0.history + 1, count: 1 });
  await expect(tx.getByText('พิมพ์แล้ว 1 ครั้ง')).toBeVisible();

  // again, with a reason: printed, one more line in the history, counted twice
  await tx.getByRole('button', { name: 'พิมพ์', exact: true }).click();
  await reasonWindow(page).getByRole('radio', { name: 'ลูกค้าทำเอกสารหาย' }).check();
  await reasonWindow(page).getByRole('button', { name: 'พิมพ์', exact: true }).click();
  await expect.poll(() => printed(page)).toBe(2);
  expect(await prints(page, TX)).toEqual({ history: p0.history + 2, count: 2 });
  await expect(tx.getByText('พิมพ์แล้ว 2 ครั้ง')).toBeVisible();

  // ---- "ส่งลิงก์" of a quotation that was never printed: a link, not a print
  const QT = 'MA-QT261000001';
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  await page.getByText(QT, { exact: true }).filter({ visible: true }).first().click();
  await expect(page.locator('#qPrev')).toContainText(QT);
  const q0 = await prints(page, QT);
  expect(q0.count).toBe(0);
  const share = page.getByRole('button', { name: 'ส่งลิงก์' }).filter({ visible: true }).first();
  const card = page.getByText('ลิงก์เอกสาร ' + QT, { exact: true });
  await share.click();
  await expect(card).toBeVisible();
  await expect(reasonWindow(page)).toHaveCount(0);
  expect(await prints(page, QT)).toEqual(q0);
  expect(await printed(page)).toBe(2);
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).last().click();
  await expect(card).toBeHidden();

  // so the first real print of it asks nothing and is print number 1
  await page.getByRole('button', { name: 'พิมพ์ใบเสนอราคา (ต้นฉบับ + สำเนา)' }).click();
  await expect.poll(() => printed(page)).toBe(3);
  await expect(reasonWindow(page)).toHaveCount(0);
  expect(await prints(page, QT)).toEqual({ history: q0.history + 1, count: 1 });

  // and a link after that asks for no reprint reason and stays at one print
  await share.click();
  await expect(card).toBeVisible();
  await expect(reasonWindow(page)).toHaveCount(0);
  expect(await prints(page, QT)).toEqual({ history: q0.history + 1, count: 1 });
  expect(await printed(page)).toBe(3);
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).last().click();
  await close(page);
});
