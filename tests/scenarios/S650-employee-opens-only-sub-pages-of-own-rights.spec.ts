import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';
import { startRights } from '../support/change-log';

test.use({ actionTimeout: 20_000 });

// Bug fix (found by a reviewer 2026-12-08; frontend/js/94-dg-ux.js SUBRIGHTS v1): pressing a menu opened its first
// sub-page whatever the employee's rights (03.js NAV_FIRST_SUB), so an employee given menu 06 with the utilities page
// only landed on the goods-receipt register, with the tab bar hidden because only one tab was left. Now each menu opens
// the first sub-page the employee may use, and only those tabs show: the cashier (EMP008) is given one sub-page in each
// of menus 02, 04, 06, 07, 08 and 09.
const ONE: Record<string, string> = { cust: 'custGrade', receipt: 'rcptBilling', buy: 'buyUtil', stock: 'stkCount', acct: 'acctTax', hr: 'hrWarn' };
const SUBS: Record<string, string[]> = {
  cust: ['custList', 'custGrade'], receipt: ['rcptDoc', 'rcptBilling', 'rcptRetail', 'rcptTax'],
  buy: ['buyGr', 'buyUtil', 'buyAsset', 'buyPay', 'buyOffice', 'buyOther'],
  stock: ['stkStock', 'stkClaim', 'stkIssue', 'stkKits', 'stkMove', 'stkCClaim', 'stkCount'],
  acct: ['acctHealth', 'acctAr', 'acctAp', 'acctExp', 'acctAsset', 'acctCap', 'acctTax', 'acctCoa', 'acctFs'],
  hr: ['hrSum', 'hrRec', 'hrLoad', 'hrWarn'],
};
// the rows of the rights table (perms.m) whose page is a sub-page (04.4 ตัดสต็อกสินค้า is the row rcptCut)
const ROW: Record<string, string> = { rcptRetail: 'rcptCut' };

const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name }).filter({ visible: true });
const tab = (page: Page, name: string | RegExp) => page.getByRole('tab', { name }).filter({ visible: true });

test('S650 ระบบใหม่: พนักงานที่มีสิทธิ์หน้าย่อยเดียวของเมนู กดเมนูแล้วเปิดหน้าย่อยที่มีสิทธิ์ ไม่เห็นหน้าย่อยอื่นของเมนูนั้น', async ({ app, page }) => {
  test.slow();
  await app.open();
  await startRights(page, 'EMP008', p => {
    p.tabs = { ...(p.tabs || {}) }; p.sub = { ...(p.sub || {}) }; p.m = { ...(p.m || {}) };
    for (const [menu, subs] of Object.entries(SUBS)) {
      p.tabs[menu] = true;
      for (const k of subs) { p.sub[k] = k === ONE[menu]; p.m[(ROW[k] || k) + '_view'] = k === ONE[menu]; }
    }
  });
  await app.loginAsOwner();
  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  const row = page.getByRole('row').filter({ hasText: 'EMP008' });
  await row.getByRole('button', { name: '+ ออกบัญชี (ตั้งรหัสผ่าน)' }).click();
  await page.locator('input:focus').waitFor();
  await page.keyboard.type('88888888');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).click();
  await expect(row.getByRole('button', { name: 'ตั้งรหัสใหม่' })).toBeVisible();
  await app.settle();
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
  await app.login('092-333-4455', '88888888');

  // 06: the utilities page, not the goods-receipt register (the bug as reported)
  await page.getByRole('button', { name: /^06 / }).click();
  await expect(heading(page, 'ค่าน้ำ ค่าไฟ ค่าโทรศัพท์ และสาธารณูปโภค')).toBeVisible();
  await expect(heading(page, 'ทะเบียนใบรับสินค้า / ซื้อสินค้า')).toHaveCount(0);

  // 02: the summary by star grade; the customer list and its tabs are not there
  await page.getByRole('button', { name: /^02 / }).click();
  await expect(heading(page, 'สรุปลูกค้าตามเกรดดาว')).toBeVisible();
  await expect(heading(page, 'รายชื่อลูกค้าและรถในความดูแล')).toHaveCount(0);
  for (const name of ['รายชื่อลูกค้า', 'แก้ไขแบบตาราง']) await expect(tab(page, name), name).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'พิมพ์ฟอร์มเปล่ารับรถ' }).filter({ visible: true })).toHaveCount(0);

  // 04: the billing notes; not 4.1 ตัดสต็อกสินค้า, and no tabs of the invoice / receipt / withholding pages
  await page.getByRole('button', { name: /^04 / }).click();
  await expect(heading(page, '4.5 ใบวางบิล')).toBeVisible();
  await expect(heading(page, '4.1 ตัดสต็อกสินค้า')).toHaveCount(0);
  for (const name of ['4.1 ตัดสต็อกสินค้า', '4.2 ใบแจ้งหนี้', '4.3 ใบเสร็จรับเงิน', '4.4 ใบหัก ณ ที่จ่าย', '4.6 ใบกำกับภาษี']) await expect(tab(page, name), name).toHaveCount(0);

  // 07: the stock counts, not the stock register
  await page.getByRole('button', { name: /^07 / }).click();
  await expect(heading(page, 'ทะเบียนใบตรวจนับสินค้า')).toBeVisible();
  await expect(tab(page, 'รายการสินค้าและรายงาน')).toHaveCount(0);

  // 08: the tax reports, not the financial health page
  await page.getByRole('button', { name: /^08 / }).click();
  await expect(heading(page, /^สรุปภาษีที่ต้องนำส่ง/)).toBeVisible();
  await expect(heading(page, 'สถานะเงินสดของกิจการ')).toHaveCount(0);
  await expect(tab(page, 'สุขภาพการเงิน')).toHaveCount(0);

  // 09: the warnings, not the monthly summary
  await page.getByRole('button', { name: /^09 / }).click();
  await expect(heading(page, /^ใบเตือนพนักงาน/)).toBeVisible();
  await expect(heading(page, /^สรุปการทำงานรายบุคคล/)).toHaveCount(0);

  // Back to 06 from another menu, and to 04: still only their page.
  await page.getByRole('button', { name: /^06 / }).click();
  await expect(heading(page, 'ค่าน้ำ ค่าไฟ ค่าโทรศัพท์ และสาธารณูปโภค')).toBeVisible();
  await expect(heading(page, 'ทะเบียนใบรับสินค้า / ซื้อสินค้า')).toHaveCount(0);
  await page.getByRole('button', { name: /^04 / }).click();
  await expect(heading(page, '4.5 ใบวางบิล')).toBeVisible();
  await app.settle();
});
