import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// New behaviour (the team's request, the owner's approval of 2026-12-09, docs/NOTES.md "2026-12-09 เงินลงทุน / เงินสด และ
// ขายสินทรัพย์: แยกรับ/จ่ายเงินสดกับเงินโอน"): an entry of 08 → เงินลงทุน / เงินสด that brings money in asks "วิธีรับเงิน",
// one that takes money out "วิธีจ่ายเงิน": "เงินสด" (as before) or "เงินโอน" with "บัญชีธนาคาร *" (the shop's bank accounts
// or typed) and "เลขอ้างอิง" (not required). By transfer the general ledger takes the money to or from the bank (1020), not
// cash (1010); the other side is as before. A transfer without an account is refused. Editing shows what was saved.
// Deposits and withdrawals have no such field. Selling an asset by transfer needs "ธนาคาร / บัญชีที่รับโอน *", which the tax
// invoice and the history show. Explicit assertions only (no golden files of its own).
const KBANK = 'ธนาคารกสิกรไทย 123-4-56789-0 (หจก.เอกหม้อน้ำ)';
const GSB = 'ธนาคารออมสิน 020-1-23456-7';
const toast = (page: Page, text: string) => expect(page.getByText(text, { exact: true }).filter({ visible: true })).toBeVisible();
const money = (s: string) => Number(s.replace(/,/g, '')) || 0;
const r2 = (v: number) => Math.round(v * 100) / 100;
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
    out.push(r2(money(c[3] || '0') - money(c[4] || '0')));
  }
  return out;
}
const form = (page: Page) => page.locator('#mCap');
const field = (page: Page, label: string) => form(page).getByLabel(label, { exact: true });
const choice = (page: Page, label: string) => form(page).getByLabel(label);   // a select's label holds its options' text too
const save = (page: Page) => form(page).getByRole('button', { name: 'บันทึก', exact: true }).click();
async function newEntry(page: Page) {
  await go(page, /^08 บัญชี/, 'เงินลงทุน / เงินสด');
  await page.getByRole('button', { name: '+ บันทึกรายการ' }).click();
}
const capRow = (page: Page, note: string) => page.locator('#capTbl').getByRole('row').filter({ hasText: note });

test('S666 ระบบใหม่: เงินลงทุน / เงินสด และขายสินทรัพย์เลือกรับ/จ่ายด้วยเงินโอนได้ ต้องระบุบัญชีธนาคาร บัญชีแยกประเภทลงเงินฝากธนาคาร', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  const [cash0, bank0] = await balances(page);

  // ---------- the form: money in asks "วิธีรับเงิน", money out "วิธีจ่ายเงิน", deposits neither ----------
  await newEntry(page);
  await expect(choice(page, 'ประเภทรายการ *')).toHaveValue('invest');
  await expect(choice(page, 'วิธีรับเงิน')).toHaveValue('cash');
  await expect(choice(page, 'วิธีรับเงิน').locator('option')).toHaveText(['เงินสด', 'เงินโอน']);
  await expect(field(page, 'บัญชีธนาคาร *')).toBeHidden();
  await choice(page, 'ประเภทรายการ *').selectOption('draw');
  await expect(choice(page, 'วิธีจ่ายเงิน')).toBeVisible();
  await expect(choice(page, 'วิธีรับเงิน')).toHaveCount(0);
  await choice(page, 'ประเภทรายการ *').selectOption('deposit');
  await expect(choice(page, 'วิธีจ่ายเงิน')).toBeHidden();
  await choice(page, 'ประเภทรายการ *').selectOption('withdraw');
  await expect(choice(page, 'วิธีจ่ายเงิน')).toBeHidden();

  // ---------- other income of 5,000.00 by transfer ----------
  await choice(page, 'ประเภทรายการ *').selectOption('other_in');
  await expect(choice(page, 'วิธีรับเงิน')).toBeVisible();
  await choice(page, 'วิธีรับเงิน').selectOption('เงินโอน');
  await expect(field(page, 'บัญชีธนาคาร *')).toHaveAttribute('placeholder', '— เลือกบัญชีธนาคาร · พิมพ์เองได้ —');
  await expect(field(page, 'เลขอ้างอิง')).toBeVisible();
  await expect(page.locator('#shopBankList option')).toHaveCount(3);
  await field(page, 'จำนวนเงิน (บาท) *').fill('5000');
  await field(page, 'รายละเอียด').fill('ดอกเบี้ยเงินฝากประจำ');
  // no account: refused, nothing saved
  await save(page);
  await toast(page, 'เลือกหรือกรอกบัญชีธนาคารก่อน');
  await app.settle();
  expect((await app.state()).DB.capital.some((x: any) => x.note === 'ดอกเบี้ยเงินฝากประจำ')).toBe(false);
  await field(page, 'บัญชีธนาคาร *').fill(KBANK);
  await field(page, 'เลขอ้างอิง').fill('INT-6910-01');
  await save(page);
  await expect(capRow(page, 'ดอกเบี้ยเงินฝากประจำ')).toContainText(`เงินโอน · ${KBANK}`);
  await app.settle();
  let db = (await app.state()).DB;
  expect(db.capital.find((x: any) => x.note === 'ดอกเบี้ยเงินฝากประจำ'))
    .toMatchObject({ type: 'other_in', amt: 5000, acc: '4030', method: 'trans', bank: KBANK, ref: 'INT-6910-01' });
  expect(await balances(page)).toEqual([cash0, r2(bank0 + 5000)]);

  // ---------- a loan repaid by transfer from a typed account, no reference ----------
  await newEntry(page);
  await choice(page, 'ประเภทรายการ *').selectOption('repay');
  await choice(page, 'วิธีจ่ายเงิน').selectOption('เงินโอน');
  await field(page, 'จำนวนเงิน (บาท) *').fill('3000');
  await field(page, 'รายละเอียด').fill('ผ่อนเงินกู้งวดตุลาคม');
  await field(page, 'บัญชีธนาคาร *').fill(GSB);
  await save(page);
  await expect(capRow(page, 'ผ่อนเงินกู้งวดตุลาคม')).toContainText(`เงินโอน · ${GSB}`);
  await app.settle();
  db = (await app.state()).DB;
  expect(db.capital.find((x: any) => x.note === 'ผ่อนเงินกู้งวดตุลาคม')).toMatchObject({ type: 'repay', amt: 3000, method: 'trans', bank: GSB, ref: '' });
  expect(await balances(page)).toEqual([cash0, r2(bank0 + 5000 - 3000)]);

  // ---------- in cash: as before (no method kept) ----------
  await newEntry(page);
  await field(page, 'จำนวนเงิน (บาท) *').fill('1000');
  await field(page, 'รายละเอียด').fill('เจ้าของเติมเงินสดหน้าร้าน');
  await save(page);
  await app.settle();
  db = (await app.state()).DB;
  const cashIn = db.capital.find((x: any) => x.note === 'เจ้าของเติมเงินสดหน้าร้าน');
  expect(cashIn).toMatchObject({ type: 'invest', amt: 1000 });
  expect(cashIn).not.toHaveProperty('method');
  await expect(capRow(page, 'เจ้าของเติมเงินสดหน้าร้าน')).not.toContainText('เงินโอน');
  expect(await balances(page)).toEqual([r2(cash0 + 1000), r2(bank0 + 2000)]);

  // ---------- editing shows what was saved; changed to cash, the money moves back to cash ----------
  await go(page, /^08 บัญชี/, 'เงินลงทุน / เงินสด');
  await capRow(page, 'ผ่อนเงินกู้งวดตุลาคม').getByRole('button', { name: 'แก้ไข' }).click();
  await expect(choice(page, 'วิธีจ่ายเงิน')).toHaveValue('trans');
  await expect(field(page, 'บัญชีธนาคาร *')).toHaveValue(GSB);
  await expect(field(page, 'เลขอ้างอิง')).toHaveValue('');
  await form(page).getByRole('contentinfo').getByRole('button', { name: 'ปิด', exact: true }).click();
  await capRow(page, 'ดอกเบี้ยเงินฝากประจำ').getByRole('button', { name: 'แก้ไข' }).click();
  await expect(choice(page, 'วิธีรับเงิน')).toHaveValue('trans');
  await expect(field(page, 'บัญชีธนาคาร *')).toHaveValue(KBANK);
  await expect(field(page, 'เลขอ้างอิง')).toHaveValue('INT-6910-01');
  await choice(page, 'วิธีรับเงิน').selectOption('เงินสด');
  await expect(field(page, 'บัญชีธนาคาร *')).toBeHidden();
  await save(page);
  await expect(capRow(page, 'ดอกเบี้ยเงินฝากประจำ')).not.toContainText('เงินโอน');
  await app.settle();
  db = (await app.state()).DB;
  const edited = db.capital.find((x: any) => x.note === 'ดอกเบี้ยเงินฝากประจำ');
  expect(edited).toMatchObject({ type: 'other_in', amt: 5000, acc: '4030' });
  for (const k of ['method', 'bank', 'ref']) expect(edited).not.toHaveProperty(k);
  expect(await balances(page)).toEqual([r2(cash0 + 1000 + 5000), r2(bank0 - 3000)]);

  // ---------- an asset sold by transfer: 40,000.00 + VAT = 42,800.00 to the bank ----------
  await go(page, /^06 รายจ่าย/, '3 · ซื้อสินทรัพย์');
  await page.locator('#basTbl').getByRole('row').filter({ hasText: 'เครื่องเติมน้ำยาแอร์อัตโนมัติ' }).getByRole('button', { name: 'แก้ไข' }).click();
  await page.getByRole('button', { name: 'ขายสินทรัพย์' }).click();
  await page.getByLabel('ผู้ซื้อ (จากทะเบียนลูกค้า)').fill('บริษัท ขนส่งไทยรุ่งเรือง จำกัด');
  await page.getByLabel('ราคาขาย (ก่อน VAT)').fill('40000');
  await expect(page.getByLabel('ธนาคาร / บัญชีที่รับโอน *')).toBeHidden();
  await page.getByLabel('วิธีรับเงิน').filter({ visible: true }).selectOption('เงินโอน');
  await expect(page.getByLabel('ธนาคาร / บัญชีที่รับโอน *')).toHaveAttribute('placeholder', '— เลือกบัญชีธนาคาร · พิมพ์เองได้ —');
  // no account: refused, not sold
  await page.getByRole('button', { name: 'บันทึกการขาย' }).click();
  await toast(page, 'เลือกหรือกรอกบัญชีธนาคารก่อน');
  await app.settle();
  expect((await app.state()).DB.assets.find((x: any) => x.no === 'MA-FA241200001')).not.toHaveProperty('sale');
  await page.getByRole('button', { name: 'ขายสินทรัพย์' }).click();
  await page.getByLabel('ผู้ซื้อ (จากทะเบียนลูกค้า)').fill('บริษัท ขนส่งไทยรุ่งเรือง จำกัด');
  await page.getByLabel('ราคาขาย (ก่อน VAT)').fill('40000');
  await page.getByLabel('วิธีรับเงิน').filter({ visible: true }).selectOption('เงินโอน');
  await page.getByLabel('ธนาคาร / บัญชีที่รับโอน *').fill(KBANK);
  await page.getByRole('button', { name: 'บันทึกการขาย' }).click();
  await expect(page.getByText(/^บันทึกการขาย MA-FA241200001 แล้ว · ใบกำกับภาษี MA-TX2610\d{5} · กำไร [\d,]+\.\d\d บาท$/)).toBeVisible();
  await app.settle();
  db = (await app.state()).DB;
  const a = db.assets.find((x: any) => x.no === 'MA-FA241200001');
  expect(a.sale).toMatchObject({ gross: 42800, method: 'เงินโอน', bank: KBANK });
  // the tax invoice "รับชำระโดย" and the history name the account
  await expect(page.locator('#printStage')).toContainText(`เงินโอน · ${KBANK} วันที่ 13/10/2569`);
  expect(db.audit.find((x: any) => x.kind === 'asset' && x.act === 'save' && /^ขายสินทรัพย์ MA-FA241200001/.test(x.note)).note)
    .toContain(`42,800.00 บาท (เงินโอน · ${KBANK})`);
  expect(await balances(page)).toEqual([r2(cash0 + 6000), r2(bank0 - 3000 + 42800)]);
});
