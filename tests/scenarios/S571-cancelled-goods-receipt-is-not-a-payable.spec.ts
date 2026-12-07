import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// Owner's order 2026-12-06 (round 32): a goods receipt that was cancelled is not a payable. Before the fix a receipt saved
// as "รออนุมัติ" and then cancelled stayed in 08 › เจ้าหนี้ (ค้างจ่าย) as "รอชำระ" and in the heading total (the home page
// and the ledger already left it out). Also here: an approved receipt is a payable everywhere (list, heading, home page,
// ledger account 2010), and a receipt with a payment recorded on it, in part too, cannot be cancelled until the payment is
// cancelled (before the fix only a receipt paid in full was refused: cancelling one paid in part took its payment out of
// the ledger while the payment voucher stayed).
const num = (s: string | null) => Number(String(s || '').replace(/[^0-9.-]/g, ''));

async function newReceipt(page: Page, button: 'บันทึก' | 'อนุมัติเอกสาร') {
  await page.getByText('รายจ่าย / ซื้อสินค้า', { exact: true }).click();
  await page.getByRole('button', { name: '+ สร้างใบรับสินค้าใหม่' }).click();
  await page.getByPlaceholder('— เลือกผู้ขาย · พิมพ์ค้นหาได้ —').filter({ visible: true }).click();
  await page.keyboard.type('ไทยพาร์ท');
  await page.locator('#grVendorList').getByText('หจก. ไทยพาร์ท ซัพพลาย', { exact: true }).click();
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).click();
  await page.keyboard.type('BR-001');
  await page.getByRole('option', { name: /^BR-001(?!\d)/ }).filter({ visible: true }).click();
  const line = page.getByRole('row').filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  await line.getByRole('spinbutton').nth(0).fill('10');
  await line.getByRole('spinbutton').nth(1).fill('870');
  if (button === 'บันทึก') await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last().click();
  else {
    await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
    await page.getByRole('button', { name: 'ตกลง' }).click();
  }
}

test('S571 ระบบใหม่: ใบรับสินค้าที่ยกเลิกแล้วไม่เป็นเจ้าหนี้ค้างจ่าย (ทะเบียน ยอดรวม หน้าแรก บัญชีแยกประเภท) ใบที่อนุมัติแล้วเป็นเจ้าหนี้ และใบที่บันทึกจ่ายบางส่วนแล้วยกเลิกไม่ได้จนกว่าจะยกเลิกรายการจ่าย', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  const ledgerAp = async () => Number(await page.evaluate(`(PKG_LEDGER.balances('2099-12-31').find(b => b.code === '2010') || { credit: 0 }).credit`));
  const homeAp = async () => num(await page.evaluate(`renderHome(); document.getElementById('hAp').textContent`) as string);
  const openAp = async () => {
    await page.getByText('บัญชี - การเงิน', { exact: true }).click();
    await page.getByRole('tab', { name: 'เจ้าหนี้ (ค้างจ่าย)' }).click();
  };
  const heading = async () => ({ total: num(await page.locator('#apSumTot').textContent()), count: num(await page.locator('#apSumCnt').textContent()) });
  const apRow = (no: string) => page.locator('#aApTbl').getByRole('row').filter({ hasText: no });
  const status = page.getByLabel('สถานะเจ้าหนี้').filter({ visible: true });
  const cancelCard = (no: string) => page.getByRole('heading', { name: 'ยกเลิกใบรับสินค้า ' + no, exact: true }).locator('xpath=ancestor::div[.//button][1]');
  const openReceipt = async (no: string) => {
    await page.getByText('รายจ่าย / ซื้อสินค้า', { exact: true }).click();
    await page.getByText(no, { exact: true }).filter({ visible: true }).first().click();
    await expect(page.getByRole('button', { name: 'พิมพ์ใบรับสินค้า' })).toBeVisible();
  };
  const closeWindow = () => page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

  const home0 = await homeAp(), ledger0 = await ledgerAp();
  await openAp();
  const h0 = await heading();

  // 1 · a receipt saved as "รออนุมัติ" (MA-RC261000002, 9,309.00), then cancelled: not a payable anywhere
  await newReceipt(page, 'บันทึก');
  await app.settle();
  await expect(page.locator('#grNo')).toContainText('MA-RC261000002');
  await page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true }).click();
  await cancelCard('MA-RC261000002').getByRole('textbox').fill('บันทึกผิดผู้ขาย');
  await cancelCard('MA-RC261000002').getByRole('button', { name: 'ยืนยันยกเลิก', exact: true }).click();
  await app.settle();
  await closeWindow();
  await expect(page.getByRole('row').filter({ hasText: 'MA-RC261000002' }).filter({ visible: true })).toContainText('ยกเลิก');
  await openAp();
  await expect(apRow('MA-RC261000001')).toHaveCount(0);   // (paid in the trial data: not in "ค้างชำระ")
  await expect(apRow('MA-RC261000002')).toHaveCount(0);
  expect(await heading()).toEqual(h0);
  await status.selectOption({ label: 'เลือกทั้งหมด' });
  await expect(apRow('MA-RC261000001')).toHaveCount(1);
  await expect(apRow('MA-RC261000002')).toHaveCount(0);
  await status.selectOption({ label: 'ค้างชำระ' });
  expect(await homeAp()).toBe(home0);
  expect(await ledgerAp()).toBe(ledger0);

  // 2 · an approved receipt (MA-RC261000003, 9,309.00) is a payable: list, heading, home page, ledger 2010
  await newReceipt(page, 'อนุมัติเอกสาร');
  await app.settle();
  await closeWindow();
  await openAp();
  await expect(apRow('MA-RC261000003')).toContainText('9,309.00');
  await expect(apRow('MA-RC261000003')).toContainText('รอชำระ');
  expect(await heading()).toEqual({ total: h0.total + 9309, count: h0.count + 1 });
  expect(await homeAp()).toBe(home0 + 9309);
  expect(await ledgerAp()).toBe(ledger0 + 9309);

  // 3 · 1,000.00 paid on it in cash: it cannot be cancelled while the payment stands
  await page.getByRole('button', { name: '+ ชำระเงินเจ้าหนี้' }).click();
  await page.getByRole('button').filter({ hasText: 'หจก. ไทยพาร์ท ซัพพลาย' }).filter({ visible: true }).click();
  await page.getByRole('checkbox', { name: 'เลือก MA-RC261000003' }).check();
  await page.getByRole('button', { name: 'เงินสด แตะเพื่อเพิ่ม' }).filter({ visible: true }).click();
  await page.getByRole('textbox', { name: 'จำนวนเงินที่จ่ายจริง เงินสด' }).fill('1000');
  await page.getByRole('button', { name: 'บันทึกจ่ายชำระ' }).click();
  await page.getByRole('button', { name: 'ยืนยันบันทึกจ่ายชำระ ฿1,000.00' }).click();
  await expect(page.getByText('ใบสำคัญจ่าย MA-PV261000001')).toBeVisible();
  await app.settle();
  await closeWindow();
  await expect(apRow('MA-RC261000003')).toContainText('ชำระบางส่วน');
  await expect(apRow('MA-RC261000003')).toContainText('8,309.00');
  expect(await ledgerAp()).toBe(ledger0 + 8309);

  await openReceipt('MA-RC261000003');
  await page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true }).click();
  await expect(page.getByText('ใบนี้บันทึกจ่ายเงินเจ้าหนี้แล้ว ยกเลิกไม่ได้ — ต้องแก้รายการจ่ายที่หน้า 08 · เจ้าหนี้ ก่อน').filter({ visible: true })).toBeVisible();
  await expect(cancelCard('MA-RC261000003')).toHaveCount(0);
  await closeWindow();
  let gr = (await app.state()).DB.purchases.find((p: any) => p.no === 'MA-RC261000003');
  expect(gr.cancelled).toBeFalsy();
  expect(gr.posted).toBe(true);

  // 4 · the payment is cancelled first, then the receipt: no payable is left, the ledger is back where it was
  await openAp();
  await apRow('MA-RC261000003').getByRole('button', { name: 'ประวัติชำระ' }).click();
  const history = page.locator('div.sheet').filter({ has: page.getByRole('heading', { name: 'ประวัติการชำระเงิน · MA-RC261000003' }) });
  await history.getByRole('button', { name: 'ยกเลิกรายการ', exact: true }).click();
  const voidCard = page.getByRole('heading', { name: 'ยกเลิกรายการชำระ 1,000.00 บาท', exact: true }).locator('xpath=ancestor::div[.//button][1]');
  await voidCard.getByRole('textbox').fill('จ่ายผิดใบ');
  await voidCard.getByRole('button', { name: 'ยกเลิกรายการ', exact: true }).click();
  await expect(history).toContainText('ยกเลิกแล้ว');
  await history.getByRole('button', { name: 'ปิด', exact: true }).click();
  await app.settle();
  await expect(apRow('MA-RC261000003')).toContainText('9,309.00');
  expect(await ledgerAp()).toBe(ledger0 + 9309);

  await openReceipt('MA-RC261000003');
  await page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true }).click();
  await cancelCard('MA-RC261000003').getByRole('textbox').fill('รับของผิดรุ่น คืนผู้ขาย');
  await cancelCard('MA-RC261000003').getByRole('button', { name: 'ยืนยันยกเลิก', exact: true }).click();
  await app.settle();
  await closeWindow();
  gr = (await app.state()).DB.purchases.find((p: any) => p.no === 'MA-RC261000003');
  expect(gr).toMatchObject({ cancelled: true, posted: false });
  await openAp();
  await expect(apRow('MA-RC261000003')).toHaveCount(0);
  expect(await heading()).toEqual(h0);
  await status.selectOption({ label: 'เลือกทั้งหมด' });
  await expect(apRow('MA-RC261000003')).toHaveCount(0);
  expect(await homeAp()).toBe(home0);
  expect(await ledgerAp()).toBe(ledger0);
});
