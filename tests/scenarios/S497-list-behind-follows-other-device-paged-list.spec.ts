import { test, expect, type Page } from '../support/test';
import { heard, secondDevice } from '../support/live';


// Replaces S240 in the new system (tests/intentional-changes.json; owner 2026-12-04, TEAM-CHANGES.md 5.2 item 36 and 5.7: registers show 10 rows a page behind one search card; owner 2026-12-05 "ทำทาง ก"):
// the customer list shows 10 rows a page, so the list is set to "50 รายการ" a page before its rows are used
// (the customers of the scenario must be on the screen together). Every other step and expectation is the replaced scenario's.
// New behaviour (task 3.10, decision Q8, answer "อื่น ๆ"): a list on the screen follows what another device saves,
// without a reload. While a window is open over it, nothing behind changes; once it is closed the list is drawn
// again with the latest data, in the same place.
const row = (p: Page, name: string) => p.getByRole('row').filter({ hasText: name }).filter({ visible: true });
async function grade(p: Page, name: string, stars: string) {
  await row(p, name).getByTitle(stars).click();
  await p.getByRole('button', { name: 'เปลี่ยนเกรด' }).click();
}

test('S497 ระบบใหม่ (S240 · รายชื่อลูกค้าแบ่งหน้า): อีกเครื่องเปลี่ยนเกรดลูกค้า รายชื่อลูกค้าบนเครื่องนี้เปลี่ยนตามทันที ระหว่างเปิดหน้าต่างอยู่รอให้ปิดก่อน', async ({ app, page, browser }) => {
  test.slow();
  await app.loginAsOwner();
  await page.getByRole('button', { name: '02 ข้อมูลลูกค้า' }).click();
  await page.getByRole('combobox', { name: 'แสดง', exact: true }).filter({ visible: true }).selectOption('50 รายการ');
  await expect(row(page, 'นภาพร บุญรอด')).toContainText('ลูกค้าขาจร');

  const other = await secondDevice(browser, page);
  await other.app.loginAsOwner();
  await other.page.getByRole('button', { name: '02 ข้อมูลลูกค้า' }).click();
  await other.page.getByRole('combobox', { name: 'แสดง', exact: true }).filter({ visible: true }).selectOption('50 รายการ');
  await grade(other.page, 'นภาพร บุญรอด', '4 ดาว · ลูกค้าประจำ');
  await expect(row(other.page, 'นภาพร บุญรอด')).toContainText('ลูกค้าประจำ');
  await other.app.settle();
  // This device's list follows at once.
  await expect(row(page, 'นภาพร บุญรอด')).toContainText('ลูกค้าประจำ');

  // A window open here: the list behind waits until it is closed.
  await row(page, 'วิภา ศรีสมบูรณ์').getByRole('button', { name: 'แก้ไข' }).click();
  const custWindow = page.locator('#mCust');
  await expect(custWindow).toBeVisible();
  await grade(other.page, 'นภาพร บุญรอด', '5 ดาว · ลูกค้าคนสำคัญ (VIP)');
  await other.app.settle();
  await expect.poll(() => page.evaluate(() => (window as any).storage.live.waiting)).toBe(true);
  await expect(row(page, 'นภาพร บุญรอด')).toContainText('ลูกค้าประจำ');
  await custWindow.getByRole('button', { name: /^(ปิด|✕)$/ }).first().click();
  await expect(custWindow).toBeHidden();
  await expect(row(page, 'นภาพร บุญรอด')).toContainText('VIP');
  await heard(page);
  expect(((await app.state()) as any).DB.cust.find((c: any) => c.name === 'นภาพร บุญรอด').stars).toBe(5);
  await other.context.close();
});
