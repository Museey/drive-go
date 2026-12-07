import { test, expect } from '../support/test';

test.use({ dataset: 'prox-trial' });

// Review of the outside team's screen work (2026-12-07, owner's answer ก29): the customer register gave a code to every
// customer without one and saved the shop's data each time the list was drawn (team's round 32), so only looking at the
// register wrote data. Now a customer added by another screen gets the code when it is created (here: a booking from
// DriveGo BOOK accepted into the system), saved with that screen's own save; drawing the register writes nothing.
// (Customers left without a code by older versions still get one at the next login, as before.)
test('S623 ระบบใหม่: ลูกค้าที่รับเข้าจากคิวจอง BOOK ได้รหัสลูกค้าทันทีตอนถูกสร้าง และการเปิดดูทะเบียนลูกค้าไม่บันทึกข้อมูล', async ({ app, page }) => {
  await app.loginAsOwner();
  await page.getByRole('button', { name: /DriveGo ProX · Ecosystem/ }).click();
  await page.getByRole('button', { name: '▶ จำลองลูกค้าจองผ่าน BOOK' }).click();
  const row = page.getByRole('row', { name: /3กท 1731/ });
  await row.waitFor();
  await app.settle();
  const before = (await app.state()).DB;
  expect(before.cust.every((c: any) => /^C\d{5}$/.test(c.code))).toBe(true);
  const last = before.cust.map((c: any) => c.code).sort().at(-1) as string;
  const next = 'C' + String(Number(last.slice(1)) + 1).padStart(5, '0');

  // accepted: the customer is created by the booking, with the next code, in the same save
  await row.getByRole('button', { name: 'รับเข้าระบบ → เปิดใบเสนอราคา' }).click();
  await row.getByRole('button', { name: 'ดูเมนู 03 ›' }).waitFor();
  await app.settle();
  const after = (await app.state()).DB;
  expect(after.cust.length).toBe(before.cust.length + 1);
  const made = after.cust.at(-1);
  expect(made.vehicles[0]).toMatchObject({ plateL: '3กท', plateN: '1731' });
  expect(made.code).toBe(next);

  // the register shows it, and opening the register saves nothing
  const writes: string[] = [];
  page.on('request', r => { if (r.method() !== 'GET' && /\/api\/storage/.test(r.url())) writes.push(r.method() + ' ' + r.url()); });
  await page.getByRole('button', { name: /^02 ข้อมูลลูกค้า/ }).click();
  await expect(page.getByText(next, { exact: true }).filter({ visible: true })).toBeVisible();
  await page.waitForTimeout(1500);
  await app.settle();
  expect(writes).toEqual([]);

  // a customer that has no code (data of an older version, here taken off in the page only): the register still writes nothing
  await page.evaluate(`delete DB.cust.at(-1).code; 0`);
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('button', { name: /^02 ข้อมูลลูกค้า/ }).click();
  await expect(page.getByText('คุณกานต์ ธาราทิพย์').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(next, { exact: true }).filter({ visible: true })).toHaveCount(0);   // no code to show, and none made up
  await page.waitForTimeout(1500);
  await app.settle();
  expect(writes).toEqual([]);
  expect((await app.serverDB()).cust.at(-1).code).toBe(next);   // what the server keeps was not touched
});
