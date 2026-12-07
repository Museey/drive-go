import { test, expect } from '../support/test';

// Review of the outside team's screen work (2026-12-07, timers): two of the screen blocks swept the whole page on a timer
// (every 1.5 s: the car's plate under the customer's name in the document registers; every 2 s: the magnifier and its
// hint on the search boxes). They now run when the page's content changes instead. This scenario holds what the user
// sees from the two: the plate under the name in a register (also after the rows are drawn again) and the hint of a
// search box (also in a window opened later). It passes before and after the change.
// Trial data: MA-QT261000001 is สมชาย ใจดี's, who has one car (1ขฆ 2975).
test('S630 ระบบใหม่: ทะเบียนเอกสารแสดงทะเบียนรถใต้ชื่อลูกค้า และช่องค้นหามีคำแนะนำรูปแว่นขยาย ทั้งตอนเปิดหน้าและหลังวาดรายการใหม่', async ({ app, page }) => {
  await app.loginAsOwner();
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  const row = page.getByRole('row').filter({ hasText: 'MA-QT261000001' }).filter({ visible: true }).first();
  await expect(row).toContainText('สมชาย ใจดี');
  await expect(row).toContainText(/1ขฆ\s*2975/);

  // the rows drawn again: another page of the program and back, then the register searched
  await page.getByRole('button', { name: /^00 Mr\.DriveGo/ }).click();
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  await expect(row).toContainText(/1ขฆ\s*2975/);
  const search = page.getByTitle('พิมพ์คำค้น แล้วกด Enter หรือกดรูปแว่นขยายเพื่อค้นหา', { exact: false }).filter({ visible: true }).first();
  await expect(search).toBeVisible();
  await search.fill('MA-QT261000001');
  await search.press('Enter');
  await expect(page.getByRole('row').filter({ hasText: /MA-QT2610\d+/ }).filter({ visible: true })).toHaveCount(1);
  await expect(row).toContainText(/1ขฆ\s*2975/);

  // a window opened later: its customer box has the hint of a pick list
  await page.getByRole('tab', { name: '+ สร้างใบเสนอราคาใหม่' }).click();
  await page.getByRole('button', { name: '+ สร้างใบเสนอราคาใหม่' }).click();
  const cust = page.getByPlaceholder('พิมพ์ชื่อ / เบอร์โทร / ทะเบียนรถ').filter({ visible: true }).first();
  await expect(cust).toHaveAttribute('title', /^พิมพ์เพื่อค้นหา แล้วเลือกจากรายการ/);
});
