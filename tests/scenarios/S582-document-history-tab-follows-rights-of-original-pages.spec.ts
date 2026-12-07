import { test, expect } from '../support/test';
import { storageApi } from '../support/storage-api';
import { startRights } from '../support/change-log';

test.use({ actionTimeout: 20_000 });

// New behaviour (check of the outside team's work, docs/TEAM-RETURN-2026-12-06.md ก10, 2026-12-07): the tab
// "ประวัติเอกสาร" of a menu lists a document only for someone who may open the page that document is made on (the same
// rights the menu and its sub-pages use). The owner sees goods receipts, expenses and assets at menu 06; the cashier,
// given menu 06 with the utilities and office-supplies pages only, sees those expenses and nothing else; at menu 07,
// with the stock register and the kits only, there is no history tab at all.
test('S582 ระบบใหม่: แท็บประวัติเอกสารแสดงเฉพาะเอกสารของหน้าย่อยที่ผู้ใช้มีสิทธิ์เปิด ไม่มีสิทธิ์สักหน้าไม่มีแท็บ', async ({ app, page }) => {
  test.slow();
  // The cashier (EMP008): menu 06 with the utilities and office pages only, menu 07 with the stock register and the kits only.
  await app.open();
  await startRights(page, 'EMP008', p => {
    p.tabs = { ...(p.tabs || {}), buy: true, stock: true, acct: false };
    p.sub = { ...(p.sub || {}) };
    for (const k of ['buyGr', 'buyAsset', 'buyPay', 'buyOther', 'acctExp', 'acctAsset', 'acctCap', 'stkClaim', 'stkCClaim', 'stkIssue', 'stkCount', 'stkMove']) p.sub[k] = false;
    p.sub.buyUtil = true; p.sub.buyOffice = true; p.sub.stkStock = true; p.sub.stkKits = true;
  });
  await app.loginAsOwner();
  const state = (await app.state()) as any;
  const gr = state.DB.purchases.find((g: any) => g.no).no as string;
  const histTab = page.getByRole('tab', { name: /^ประวัติ/ }).filter({ visible: true });
  const pane = page.locator('.dg-hist').filter({ visible: true });
  const search = pane.getByPlaceholder('ค้นหา เลขที่เอกสาร / ชื่อลูกค้า ผู้ขาย / ผู้สร้าง');
  const rows = pane.locator('tbody tr');

  // The owner: the goods receipt is in the history of menu 06.
  await page.getByRole('button', { name: /^06 / }).click();
  await histTab.click();
  await search.fill(gr);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('ใบรับสินค้า');

  const data = (await storageApi(page).read('garage.v22')).data;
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

  // Menu 06: the history has the expenses of their two pages, and no goods receipt or asset.
  await page.getByRole('button', { name: /^06 / }).click();
  await histTab.click();
  await search.fill('');
  await expect(rows.first()).toBeVisible();
  const utilCats: string[] = await page.evaluate('UTIL_CATS.concat(OFFICE_CATS)');
  const mine = data.expenses.filter((x: any) => x.no && utilCats.includes(x.cat)).map((x: any) => x.no);
  expect(mine.length).toBeGreaterThan(0);
  await expect(rows).toHaveCount(mine.length);
  await search.fill(mine[0]);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('ค่าใช้จ่ายกิจการ');
  for (const no of [gr, data.assets.find((a: any) => a.no).no]) {
    await search.fill(no);
    await expect(rows, no).toHaveCount(0);
  }
  await search.fill('');
  await expect(pane.getByText('ใบรับสินค้า')).toHaveCount(0);
  await expect(pane.getByText('ทะเบียนสินทรัพย์')).toHaveCount(0);

  // Menu 07: none of its documents' pages is theirs, so there is no history tab.
  await page.getByRole('button', { name: /^07 / }).click();
  await expect(page.getByRole('tab').filter({ visible: true }).first()).toBeVisible();
  await expect(histTab).toHaveCount(0);
  await app.settle();
});
