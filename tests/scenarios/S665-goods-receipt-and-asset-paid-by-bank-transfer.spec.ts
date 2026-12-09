import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// New behaviour (a customer's request, the owner's approval of 2026-12-09, docs/NOTES.md "2026-12-09 ใบรับสินค้าและซื้อสินทรัพย์:
// แยกจ่ายเงินสดกับเงินโอน"): "เงื่อนไขชำระ" of a goods receipt and of an asset purchase is เงินสด · เงินโอน · เครดิต.
// เงินโอน asks for the account the money leaves from ("บัญชีที่โอนออก", the shop's bank accounts or typed) and a reference
// (not required). Paid at once by transfer, the payment is a transfer from that account: the payment voucher says so and the
// general ledger takes it from the bank (1020), not cash (1010). Saved as paid by transfer without an account is refused.
// A receipt meant to be paid by transfer but not paid yet: "ชำระเงิน" in 08 เจ้าหนี้ opens with that transfer filled in.
// Once paid, the method is locked in the form (it is changed by cancelling the payment in its history).
// Explicit assertions only (no golden files of its own).
const KBANK = 'ธนาคารกสิกรไทย 123-4-56789-0 (หจก.เอกหม้อน้ำ)';
const BBL = 'ธนาคารกรุงเทพ 789-0-12345-6 (หจก.เอกหม้อน้ำ)';
const visible = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
const toast = (page: Page, text: string) => expect(page.getByText(text, { exact: true }).filter({ visible: true })).toBeVisible();
const close = (page: Page) => page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
const money = (s: string) => Number(s.replace(/,/g, '')) || 0;
async function go(page: Page, menu: RegExp, item: string) {
  const sub = page.getByRole('tab', { name: item, exact: true });
  if (!(await sub.isVisible())) await page.getByRole('button', { name: menu }).click();
  await sub.click();
}
/* the trial balance's balances (debit − credit) of cash 1010 and the bank 1020, as 08 ผังบัญชี shows them */
async function balances(page: Page) {
  await go(page, /^08 บัญชี/, 'ผังบัญชี');
  const out: number[] = [];
  for (const code of ['1010', '1020']) {
    const row = page.locator('#tbTbl').getByRole('row').filter({ has: page.getByRole('cell', { name: code, exact: true }) });
    const c = (await row.count()) ? await row.getByRole('cell').allTextContents() : [];
    out.push(Math.round((money(c[3] || '0') - money(c[4] || '0')) * 100) / 100);
  }
  return out;
}
const less = (v: number, by: number) => Math.round((v - by) * 100) / 100;
async function newReceipt(page: Page, qty: string) {
  await go(page, /^06 รายจ่าย/, '1 · ซื้อสินค้า');
  await page.getByRole('button', { name: '+ สร้างใบรับสินค้าใหม่' }).click();
  await page.getByPlaceholder('— เลือกผู้ขาย · พิมพ์ค้นหาได้ —').filter({ visible: true }).click();
  await page.keyboard.type('ไทยพาร์ท');
  await page.locator('#grVendorList').getByText('หจก. ไทยพาร์ท ซัพพลาย', { exact: true }).click();
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).click();
  await page.keyboard.type('BR-001');
  await page.getByRole('option', { name: /^BR-001(?!\d)/ }).filter({ visible: true }).click();
  const line = page.getByRole('row').filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  await line.getByRole('spinbutton').nth(0).fill(qty);
  await line.getByRole('spinbutton').nth(1).fill('870');
}
const approve = async (page: Page) => {
  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
  await page.getByRole('button', { name: 'ตกลง' }).click();
};
const printed = async (page: Page, texts: string[]) => {
  await page.emulateMedia({ media: 'print' });
  for (const text of texts) await expect(page.locator('#printStage').getByText(text, { exact: true }).first()).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
};

test('S665 ระบบใหม่: ใบรับสินค้าและการซื้อสินทรัพย์เลือกจ่ายด้วยเงินโอนได้ ใบสำคัญจ่ายบอกบัญชีที่โอนออก บัญชีแยกประเภทลงเงินฝากธนาคาร', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  const [cash0, bank0] = await balances(page);

  // ---------- a goods receipt paid at once by transfer: 10 × 870 + VAT = 9,309.00 ----------
  await newReceipt(page, '10');
  const term = page.getByLabel('เงื่อนไขชำระ').filter({ visible: true });
  await expect(term.locator('option')).toHaveText(['เงินสด', 'เงินโอน', 'เครดิต']);
  await expect(visible(page, 'บัญชีที่โอนออก')).toHaveCount(0);   // shown with เงินโอน only
  await term.selectOption('เงินโอน');
  await expect(visible(page, 'บัญชีที่โอนออก')).toHaveAttribute('placeholder', '— เลือกบัญชีธนาคาร · พิมพ์เองได้ —');
  await expect(visible(page, 'เลขอ้างอิง')).toBeVisible();
  await page.getByLabel('สถานะการชำระ').filter({ visible: true }).selectOption('ชำระแล้ว');
  // paid by transfer, no account: refused, nothing saved
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await toast(page, 'เลือกหรือกรอกบัญชีที่โอนจ่ายก่อน');
  await app.settle();
  expect((await app.state()).DB.purchases.some((g: any) => g.no === 'MA-RC261000002')).toBe(false);
  // the account from the shop's bank accounts (the list the vendor payment uses), and a reference
  await expect(page.locator('#shopBankList option')).toHaveCount(3);
  await visible(page, 'บัญชีที่โอนออก').fill(KBANK);
  await visible(page, 'เลขอ้างอิง').fill('KB6910130001');
  await approve(page);   // saved (paid) and approved: in stock and in the ledger
  await expect(page.getByText('เลขที่ MA-RC261000002 · รับเข้าสต๊อกแล้ว', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'พิมพ์ใบสำคัญจ่าย' }).filter({ visible: true })).toBeVisible();
  await app.settle();
  let db = (await app.state()).DB;
  expect(db.purchases.find((g: any) => g.no === 'MA-RC261000002')).toMatchObject({
    term: 'cash', paid: true, posted: true, payDate: '2026-10-13', payMethod: 'trans', payBank: KBANK, payRef: 'KB6910130001',
    payments: [{ amt: 9309, date: '2026-10-13', method: 'trans', bank: KBANK, ref: 'KB6910130001', atOnce: true, pvNo: 'MA-PV261000001' }] });
  expect(db.audit.filter((a: any) => a.kind === 'gr' && a.act === 'pay').map((a: any) => a.note))
    .toEqual([`จ่ายเงิน 9,309.00 บาท (เงินโอน · ${KBANK}) · ใบสำคัญจ่าย MA-PV261000001`]);
  // paid: the method is locked in the form
  await expect(term).toHaveValue('trans');
  await expect(term).toBeDisabled();
  await expect(visible(page, 'บัญชีที่โอนออก')).toBeDisabled();
  await expect(visible(page, 'เลขอ้างอิง')).toBeDisabled();
  // the printed receipt and the voucher
  await page.getByRole('button', { name: 'พิมพ์ใบรับสินค้า' }).filter({ visible: true }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#printStage')).toContainText(`เงื่อนไขการชำระเงิน เงินโอน · ${KBANK}`);
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: 'พิมพ์ใบสำคัญจ่าย' }).filter({ visible: true }).click();
  await printed(page, ['ใบสำคัญจ่าย', 'MA-PV261000001', '9,309.00', `เงินโอน · ${KBANK} · อ้างอิง KB6910130001`]);
  await close(page);
  // the register's column "เงื่อนไข"
  const grRow = (no: string) => page.locator('#grTbl').getByRole('row').filter({ hasText: no });
  await expect(grRow('MA-RC261000002').getByRole('cell', { name: 'เงินโอน', exact: true })).toBeVisible();
  // the ledger: out of the bank, not the cash
  expect(await balances(page)).toEqual([cash0, less(bank0, 9309)]);

  // ---------- to be paid by transfer, not paid yet: 2 × 870 + VAT = 1,861.80, paid in 08 ----------
  await newReceipt(page, '2');
  await term.selectOption('เงินโอน');
  await visible(page, 'บัญชีที่โอนออก').fill(BBL);
  await approve(page);
  await app.settle();
  db = (await app.state()).DB;
  const planned = db.purchases.find((g: any) => g.no === 'MA-RC261000003');
  expect(planned).toMatchObject({ term: 'cash', paid: false, posted: true, payMethod: 'trans', payBank: BBL, payRef: '' });
  expect(planned.payments ?? []).toEqual([]);
  await expect(term).toBeEnabled();   // nothing paid: still open
  await close(page);
  await expect(grRow('MA-RC261000003').getByRole('cell', { name: 'เงินโอน', exact: true })).toBeVisible();

  await go(page, /^08 บัญชี/, 'เจ้าหนี้ (ค้างจ่าย)');
  await page.locator('#aApTbl').getByRole('row').filter({ hasText: 'MA-RC261000003' }).getByRole('button', { name: 'ชำระเงิน' }).click();
  await expect(page.getByRole('checkbox', { name: 'เลือก MA-RC261000003' })).toBeChecked();
  const from = page.getByLabel('โอนจากบัญชีร้าน *').filter({ visible: true });
  await expect(from).toHaveCount(1);
  await expect(from.locator('option:checked')).toHaveText(BBL);
  await page.getByLabel('เลขอ้างอิง / เลขที่สลิป').filter({ visible: true }).fill('BBL0001');
  await page.getByRole('button', { name: 'บันทึกจ่ายชำระ' }).click();
  await page.getByRole('button', { name: 'ยืนยันบันทึกจ่ายชำระ ฿1,861.80' }).click();
  await expect(page.getByText('ใบสำคัญจ่าย MA-PV261000002')).toBeVisible();
  await close(page);
  await app.settle();
  expect((await app.state()).DB.purchases.find((g: any) => g.no === 'MA-RC261000003')).toMatchObject({
    paid: true, payMethod: 'trans', payBank: BBL, payments: [expect.objectContaining({ amt: 1861.8, method: 'trans', bank: BBL, ref: 'BBL0001', pvNo: 'MA-PV261000002' })] });
  expect(await balances(page)).toEqual([cash0, less(bank0, 9309 + 1861.8)]);
  // paid in 08: the form now has it locked too
  await go(page, /^06 รายจ่าย/, '1 · ซื้อสินค้า');
  await grRow('MA-RC261000003').getByText('MA-RC261000003', { exact: true }).click();
  await expect(term).toHaveValue('trans');
  await expect(term).toBeDisabled();
  await close(page);

  // ---------- an asset bought by transfer: 20,000 + VAT = 21,400.00 ----------
  await go(page, /^06 รายจ่าย/, '3 · ซื้อสินทรัพย์');
  await page.getByRole('button', { name: '+ บันทึกการซื้อสินทรัพย์' }).click();
  const field = (label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
  await field('ผู้ขาย').fill('ร้านยางเจริญยนต์');
  await field('ผู้ขาย').dispatchEvent('change');
  await field('เลขที่ใบกำกับภาษี').fill('TT-6910-0099');
  const yTerm = page.getByLabel('เงื่อนไขชำระ').filter({ visible: true });
  await expect(yTerm.locator('option')).toHaveText(['เงินสด', 'เงินโอน', 'เครดิต']);
  await yTerm.selectOption('เงินโอน');
  await expect(field('ครบกำหนดชำระ')).toHaveValue('ชำระทันที');
  await expect(field('บัญชีที่โอนออก')).toHaveAttribute('placeholder', '— เลือกบัญชีธนาคาร · พิมพ์เองได้ —');
  const line = page.getByRole('row').filter({ has: page.getByPlaceholder('เช่น เครื่องเชื่อม CO2') }).filter({ visible: true }).first();
  await line.getByRole('combobox').selectOption('เครื่องมือช่าง');
  await line.getByPlaceholder('เช่น เครื่องเชื่อม CO2').fill('เครื่องเติมลมไนโตรเจน');
  await line.getByRole('spinbutton').nth(0).fill('20000');
  await line.getByRole('spinbutton').nth(2).fill('1');
  await line.getByRole('spinbutton').nth(2).press('Tab');
  const save = page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last();
  await save.click();
  await toast(page, 'เลือกหรือกรอกบัญชีที่โอนจ่ายก่อน');
  await field('บัญชีที่โอนออก').fill('ธนาคารออมสิน 020-1-23456-7');   // typed, not one of the shop's
  await save.click();
  await expect(page.getByRole('row').filter({ hasText: 'เครื่องเติมลมไนโตรเจน' }).filter({ visible: true })).toBeVisible();
  await app.settle();
  db = (await app.state()).DB;
  const asset = db.assets.find((a: any) => a.name === 'เครื่องเติมลมไนโตรเจน');
  expect(asset).toMatchObject({ term: 'cash', paid: true, payMethod: 'trans', payBank: 'ธนาคารออมสิน 020-1-23456-7', payRef: '', method: 'sl',
    payments: [{ amt: 21400, method: 'trans', bank: 'ธนาคารออมสิน 020-1-23456-7', ref: '', atOnce: true, pvNo: 'MA-PV261000003' }] });
  expect(db.audit.filter((a: any) => a.kind === 'asset' && a.act === 'pay').map((a: any) => a.note))
    .toEqual(['จ่ายเงิน 21,400.00 บาท (เงินโอน · ธนาคารออมสิน 020-1-23456-7) · ใบสำคัญจ่าย MA-PV261000003']);
  await page.getByRole('row').filter({ hasText: 'เครื่องเติมลมไนโตรเจน' }).filter({ visible: true }).getByRole('button', { name: 'แก้ไข' }).click();
  await expect(yTerm).toHaveValue('trans');
  await expect(yTerm).toBeDisabled();
  await expect(field('บัญชีที่โอนออก')).toHaveValue('ธนาคารออมสิน 020-1-23456-7');
  await expect(field('บัญชีที่โอนออก')).toBeDisabled();
  await page.getByRole('button', { name: 'พิมพ์ใบสำคัญจ่าย' }).click();
  await printed(page, ['MA-PV261000003', '21,400.00', 'เงินโอน · ธนาคารออมสิน 020-1-23456-7']);
  await close(page);
  expect(await balances(page)).toEqual([cash0, less(bank0, 9309 + 1861.8 + 21400)]);
});
