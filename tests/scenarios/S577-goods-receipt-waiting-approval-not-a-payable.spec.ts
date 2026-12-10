import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// Owner's order 2026-12-06 (round 33, "แก้ 1"): a goods receipt that is still "รออนุมัติ" is not a payable yet. Before the
// fix a receipt saved without approval was listed in 08 › เจ้าหนี้ (ค้างจ่าย) as "รอชำระ", counted in the heading and on
// the home page and could be paid, while the ledger (account 2010) posts a receipt only once it is approved: the payables
// list and the books differed for as long as the receipt waited. Now it joins the payables everywhere on approval.
const num = (s: string | null) => Number(String(s || '').replace(/[^0-9.-]/g, ''));

async function newReceipt(page: Page) {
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
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last().click();
}

test('S577 ระบบใหม่: ใบรับสินค้าที่ยังรออนุมัติยังไม่เป็นเจ้าหนี้ (ทะเบียน ยอดรวม หน้าแรก จ่ายเงินไม่ได้) อนุมัติแล้วจึงเป็นเจ้าหนี้ตรงกับบัญชี', async ({ page, app }) => {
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
  const closeWindow = () => page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

  const home0 = await homeAp(), ledger0 = await ledgerAp();
  await openAp();
  const h0 = await heading();

  // 1 · saved as "รออนุมัติ" (MA-RC261000002, 9,309.00): not a payable in the list, the heading, the home page or the ledger
  await newReceipt(page);
  await app.settle();
  await expect(page.locator('#grNo')).toContainText('MA-RC261000002 · รออนุมัติ');
  await closeWindow();
  let gr = (await app.state()).DB.purchases.find((p: any) => p.no === 'MA-RC261000002');
  expect(gr.posted).toBeFalsy();
  expect(gr.cancelled).toBeFalsy();
  await openAp();
  await expect(apRow('MA-RC261000002')).toHaveCount(0);
  expect(await heading()).toEqual(h0);
  await status.selectOption({ label: 'เลือกทั้งหมด' });
  await expect(apRow('MA-RC261000001')).toHaveCount(1);
  await expect(apRow('MA-RC261000002')).toHaveCount(0);
  await status.selectOption({ label: 'ค้างชำระ' });
  expect(await homeAp()).toBe(home0);
  expect(await ledgerAp()).toBe(ledger0);

  // 2 · it cannot be paid while it waits: not offered in the settle window, and its own pay button is refused
  expect(await page.evaluate(`PP.mode = 'ap', ppOutDocs().some(x => x.no === 'MA-RC261000002')`)).toBe(false);
  await page.evaluate(`payGR(DB.purchases.find(p => p.no === 'MA-RC261000002').id)`);
  await expect(page.getByText('ใบรับสินค้า MA-RC261000002 ยังรออนุมัติ — อนุมัติ (รับเข้าสต๊อก) ก่อน จึงจะบันทึกจ่ายเงินได้')).toBeVisible();
  gr = (await app.state()).DB.purchases.find((p: any) => p.no === 'MA-RC261000002');
  expect(gr.paid).toBeFalsy();

  // 3 · approved: a payable everywhere, the same amount as the ledger takes
  await page.getByText('รายจ่าย / ซื้อสินค้า', { exact: true }).click();
  await page.getByText('MA-RC261000002', { exact: true }).filter({ visible: true }).first().click();
  await expect(page.locator('#grNo')).toContainText('MA-RC261000002');
  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
  await page.getByRole('button', { name: 'ตกลง' }).click();
  await app.settle();
  await closeWindow();
  gr = (await app.state()).DB.purchases.find((p: any) => p.no === 'MA-RC261000002');
  expect(gr.posted).toBe(true);
  await openAp();
  await expect(apRow('MA-RC261000002')).toContainText('9,309.00');
  await expect(apRow('MA-RC261000002')).toContainText('รอชำระ');
  expect(await heading()).toEqual({ total: h0.total + 9309, count: h0.count + 1 });
  expect(await homeAp()).toBe(home0 + 9309);
  expect(await ledgerAp()).toBe(ledger0 + 9309);
  expect(await page.evaluate(`PP.mode = 'ap', ppOutDocs().some(x => x.no === 'MA-RC261000002')`)).toBe(true);
});
