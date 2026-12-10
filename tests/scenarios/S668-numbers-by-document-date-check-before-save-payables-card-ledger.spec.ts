import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// New behaviour (team check on the server 2026-12-09, the owner's answer "ตามแนะนำ" the same day, docs/NOTES.md
// "ผลตรวจของทีมบน server: ข้อตัดสินข้อ 1 2 4 5 8"):
// - item 4: an asset (FA), a payroll period (EX), a warning (WN) and a payment voucher (PV) take the year and month of the
//   document's own date, not of the day it is recorded (October 2569 here; the documents are dated in September);
// - item 2: 00 หน้าแรก "ยอดเจ้าหนี้การค้า" is the ledger's payables (2010): an asset bought on credit counts, and paying it
//   takes it off again;
// - item 5: the payment window's first button reads "ตรวจก่อนบันทึก"; closed after it without the second press, the window
//   asks "ยังไม่ได้บันทึกจ่ายชำระ — ปิดหน้าต่างโดยไม่บันทึกหรือไม่" and nothing is saved until "ยืนยันบันทึกจ่ายชำระ".
// Checked with expect only (no golden).
const num = (s: string | null) => Number(String(s || '').replace(/[^0-9.-]/g, ''));
const goHome = (page: Page) => page.getByRole('button', { name: /Mr\.DriveGo/ }).first().click();
const asked = (page: Page, title: string) => page.locator('div.panel').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
const ASK = 'ยังไม่ได้บันทึกจ่ายชำระ — ปิดหน้าต่างโดยไม่บันทึกหรือไม่';

test('S668 ระบบใหม่ (ผลตรวจของทีม 2026-12-09): เลขที่สินทรัพย์ เงินเดือน ใบเตือน ใบสำคัญจ่ายใช้เดือนของวันที่เอกสาร การ์ดเจ้าหนี้หน้าแรกเท่าบัญชี 2010 และปุ่มตรวจก่อนบันทึกถามก่อนปิด', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  const ap0 = num(await page.locator('#hAp').textContent());

  // 4 · a warning dated 30/09/2569 → MA-WN2609…
  await page.getByRole('button', { name: '09 งานบุคคล' }).click();
  await page.getByRole('tab', { name: 'ใบเตือน', exact: true }).click();
  await page.getByRole('button', { name: '+ สร้างใบเตือนใหม่' }).click();
  await page.getByLabel('พนักงานที่ถูกตักเตือน *').selectOption({ index: 1 });
  await page.getByLabel('วันที่ออกใบเตือน *').fill('2026-09-30');
  await page.getByLabel('รายละเอียดการกระทำผิด *').fill('มาสาย 3 วันติดต่อกัน');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).click();
  await app.settle();
  let db = (await app.state()).DB;
  expect(db.warns.at(-1)).toMatchObject({ no: 'MA-WN260900001', date: '2026-09-30' });

  // 4 · payroll of September 2569 (dated 30/09/2569) → MA-EX2609…
  await page.getByRole('button', { name: /^06 รายจ่าย/ }).click();
  await page.getByText('4 · จ่ายเงินเดือน', { exact: true }).filter({ visible: true }).click();
  const month = page.getByRole('textbox', { name: 'งวดเดือน' }).filter({ visible: true });
  await month.fill('2026-09');
  await month.dispatchEvent('change');
  await page.getByRole('button', { name: 'บันทึกจ่ายเงินเดือนงวดนี้' }).click();
  await asked(page, 'บันทึกเงินเดือน งวด ก.ย. 2569').getByRole('button', { name: 'บันทึก', exact: true }).click();
  await app.settle();
  db = (await app.state()).DB;
  expect(db.payroll.at(-1)).toMatchObject({ month: '2026-09', date: '2026-09-30', payNo: 'MA-EX260900001', ssoNo: 'MA-EX260900002' });

  // 4 · an asset bought on credit dated 15/09/2569 → MA-FA2609…; 2 · the home card counts it (10,000 + VAT 700)
  await page.getByRole('tab', { name: '3 · ซื้อสินทรัพย์' }).click();
  await page.getByRole('button', { name: '+ บันทึกการซื้อสินทรัพย์' }).click();
  const field = (label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
  await field('วันที่ได้มา *').fill('2026-09-15');
  await field('ผู้ขาย').fill('บริษัท อะไหล่ยนต์รุ่งเรือง จำกัด');
  await field('ผู้ขาย').dispatchEvent('change');
  await field('เลขที่ใบกำกับภาษี').fill('IV-6909-0668');
  const line = page.getByRole('row').filter({ has: page.getByPlaceholder('เช่น เครื่องเชื่อม CO2') }).filter({ visible: true }).first();
  await line.getByRole('combobox').selectOption('เครื่องมือช่าง');
  await line.getByPlaceholder('เช่น เครื่องเชื่อม CO2').fill('เครื่องถ่วงล้อรุ่นทดสอบ S668');
  await line.getByRole('spinbutton').nth(0).fill('10000');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last().click();
  await expect(page.locator('#basTbl').getByRole('row').filter({ hasText: 'เครื่องถ่วงล้อรุ่นทดสอบ S668' })).toContainText('ค้างจ่าย');
  await app.settle();
  db = (await app.state()).DB;
  expect(db.assets.find((a: any) => a.name === 'เครื่องถ่วงล้อรุ่นทดสอบ S668')).toMatchObject({ no: 'MA-FA260900001', date: '2026-09-15' });
  await goHome(page);
  await expect.poll(async () => num(await page.locator('#hAp').textContent())).toBe(ap0 + 10700);

  // 5 · pay it: "ตรวจก่อนบันทึก", then the window closed without the second press asks first
  await page.getByText('บัญชี - การเงิน', { exact: true }).click();
  await page.getByRole('tab', { name: 'เจ้าหนี้ (ค้างจ่าย)', exact: true }).click();
  await page.getByRole('button', { name: '+ ชำระเงินเจ้าหนี้' }).click();
  await page.getByRole('button').filter({ hasText: 'บริษัท อะไหล่ยนต์รุ่งเรือง จำกัด' }).filter({ visible: true }).click();
  await page.getByRole('checkbox', { name: 'เลือก MA-FA260900001' }).check();
  await page.getByRole('button', { name: 'เต็มจำนวน' }).first().click();
  await expect(page.getByRole('button', { name: 'บันทึกจ่ายชำระ', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'ตรวจก่อนบันทึก' }).click();
  await expect(page.getByRole('button', { name: 'ยืนยันบันทึกจ่ายชำระ ฿10,700.00' })).toBeVisible();
  const before = (await app.state()).DB;
  await page.keyboard.press('Escape');   /* the card goes; the window stays */
  await page.locator('#mPartPay').getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  const q = asked(page, ASK);
  await expect(q).toBeVisible();
  await q.getByRole('button', { name: 'กลับไปแก้ไข' }).click();
  await expect(page.locator('#mPartPay')).toBeVisible();
  await page.locator('#mPartPay').getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await asked(page, ASK).getByRole('button', { name: 'ปิดโดยไม่บันทึก' }).click();
  await expect(page.locator('#mPartPay')).toBeHidden();
  await app.settle();
  expect((await app.state()).DB.assets).toEqual(before.assets);

  // paid on 13/10/2569: the voucher is of October; the home card is back where it was
  await page.getByRole('button', { name: '+ ชำระเงินเจ้าหนี้' }).click();
  await page.getByRole('button').filter({ hasText: 'บริษัท อะไหล่ยนต์รุ่งเรือง จำกัด' }).filter({ visible: true }).click();
  await page.getByRole('checkbox', { name: 'เลือก MA-FA260900001' }).check();
  await page.getByRole('button', { name: 'เต็มจำนวน' }).first().click();
  await page.getByRole('button', { name: 'ตรวจก่อนบันทึก' }).click();
  await page.getByRole('button', { name: 'ยืนยันบันทึกจ่ายชำระ ฿10,700.00' }).click();
  await expect(page.getByText(/ใบสำคัญจ่าย MA-PV2610\d{5}/).first()).toBeVisible();
  await app.settle();
  await page.locator('#mPartPay').getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await expect(asked(page, ASK)).toHaveCount(0);
  await expect(page.locator('#mPartPay')).toBeHidden();
  await goHome(page);
  await expect.poll(async () => num(await page.locator('#hAp').textContent())).toBe(ap0);
});
