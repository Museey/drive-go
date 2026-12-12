import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// New behaviour (the owner 2026-12-12, a real shop's problem, docs/NOTES.md "ประวัติเลขไมล์ของรถ", docs/INCIDENTS.md 2026-12-12):
// - saving a quote or a stock cut for a car: no mileage → refused, lower than the car's last visit → refused,
//   the same → asked "ใช้เลขไมล์เดิมถูกต้องหรือไม่" (ยืนยัน / แก้ไข), higher → saved and the car's "เลขไมล์ล่าสุด" follows;
// - the visits of a car, numbered, with their mileage: under the car in the customer window, in 01 › ค้นหาแบบพิเศษ
//   (with each part's warranty end) and in the 03 / 04 lists.
// Checked with expect only (no golden).
const say = (page: Page, text: string | RegExp) => expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
const ask = (page: Page) => page.locator('#mAsk');

test('S670 ระบบใหม่ (เจ้าของแจ้ง 2026-12-12): รถมีประวัติการเข้ารับบริการตามเลขไมล์ บันทึกเอกสารต้องกรอกเลขไมล์มากกว่าครั้งก่อน เท่าเดิมต้องยืนยัน และแสดงในข้อมูลลูกค้า 01 ค้นหาแบบพิเศษ และรายการ 03 / 04', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();

  // 03: a new quote for ปรีชา ทองสุข's MG4 (1กข 3021) starts with the car's 55004, the same as MA-QT261000003 (13/10/2569)
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('button', { name: '+ สร้างใบเสนอราคาใหม่' }).click();
  const custBox = page.getByPlaceholder('พิมพ์ชื่อ / เบอร์โทร / ทะเบียนรถ');
  await custBox.fill('ปรีชา');
  await custBox.locator('..').getByText('ปรีชา ทองสุข').click();
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).fill('EL-118');
  await page.getByRole('option', { name: /EL-118/ }).click();
  await expect(page.getByRole('option', { name: /EL-118/ })).toBeHidden();
  const qMile = page.locator('#qMile');
  await expect(qMile).toHaveValue('55004');
  const saveQuote = () => page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();

  // the same mileage: asked · "แก้ไข" goes back to the box, nothing saved
  await saveQuote();
  await expect(ask(page).getByText('ใช้เลขไมล์เดิมถูกต้องหรือไม่')).toBeVisible();
  await expect(ask(page).getByText('เลขไมล์ 55,004 กม. เท่ากับครั้งก่อน (13/10/2569 · MA-QT261000003)')).toBeVisible();
  await ask(page).getByRole('button', { name: 'แก้ไข' }).click();
  await expect(ask(page)).toBeHidden();
  await expect(qMile).toBeFocused();
  expect((await app.serverDB()).quotes.some((q: { no: string }) => q.no === 'MA-QT261000005')).toBe(false);

  // lower: refused · empty: refused
  await qMile.fill('50000');
  await saveQuote();
  await say(page, 'เลขไมล์ต้องมากกว่าครั้งก่อน — ครั้งก่อน 55,004 กม. (13/10/2569 · MA-QT261000003)');
  await qMile.fill('');
  await saveQuote();
  await say(page, 'กรุณากรอกเลขไมล์ของรถ');
  expect((await app.serverDB()).quotes.some((q: { no: string }) => q.no === 'MA-QT261000005')).toBe(false);

  // higher: saved, and the car's "เลขไมล์ล่าสุด" follows
  await qMile.fill('58000');
  await saveQuote();
  await say(page, '✓ บันทึกเอกสารแล้ว · MA-QT261000005');
  await expect(ask(page)).toBeHidden();
  let db = await app.serverDB();
  expect(db.quotes.find((q: { no: string }) => q.no === 'MA-QT261000005')).toMatchObject({ mile: '58000' });
  expect(db.cust.find((c: { name: string }) => c.name === 'ปรีชา ทองสุข').vehicles[0].mile).toBe('58000');

  // the 03 list: the mileage under the plate
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await page.getByRole('tab', { name: /ค้นหาข้อมูล/ }).click();
  await expect(page.getByRole('row').filter({ hasText: 'MA-QT261000005' }).filter({ visible: true })).toContainText('เลขไมล์ 58,000 กม.');

  // 04 › 4.1: a direct sale for the same car starts with its new 58000, the same as MA-QT261000005: asked before the payment window
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  const saCust = page.getByPlaceholder('พิมพ์ชื่อลูกค้า / เบอร์โทร / ทะเบียน').filter({ visible: true });
  await saCust.fill('ปรีชา');
  await saCust.locator('..').getByText('ปรีชา ทองสุข').click();
  const mile = page.getByRole('spinbutton', { name: 'เลขไมล์' }).filter({ visible: true });
  await expect(mile).toHaveValue('58000');
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).fill('BR-001');
  await page.getByRole('option', { name: /BR-001/ }).click();
  // แถว BR-001: ช่องตัวเลขช่องแรกคือประกัน (เดือน)
  const row = page.getByRole('row').filter({ hasText: 'BR-001' }).filter({ has: page.getByRole('spinbutton') });
  await row.getByRole('spinbutton').nth(0).fill('6');
  await page.getByRole('button', { name: 'ชำระเงิน', exact: true }).filter({ visible: true }).first().click();
  await expect(ask(page).getByText('เลขไมล์ 58,000 กม. เท่ากับครั้งก่อน (13/10/2569 · MA-QT261000005)')).toBeVisible();
  await ask(page).getByRole('button', { name: 'แก้ไข' }).click();
  await expect(ask(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'ตัดสต็อกและบันทึกรับชำระ' }).filter({ visible: true })).toHaveCount(0);

  // "บันทึก / รอรับชำระ": the same mileage, "ยืนยัน" saves it
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(ask(page).getByText('ใช้เลขไมล์เดิมถูกต้องหรือไม่')).toBeVisible();
  await ask(page).getByRole('button', { name: 'ยืนยัน' }).click();
  await say(page, 'บันทึกข้อมูลสำเร็จ');
  db = await app.serverDB();
  expect(db.stockCuts.find((c: { no: string }) => c.no === 'MA-SA261000015')).toMatchObject({ mile: '58000' });

  // the 04 list: the mileage after the plate under the customer
  await page.locator('#mSaleDone').getByRole('button', { name: 'กลับไปยังหน้าค้นหาเอกสาร' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'MA-SA261000015' }).filter({ visible: true })).toContainText('1กข 3021 สมุทรสาคร · เลขไมล์ 58,000 กม.');

  // the customer window: the car's visits, the latest on top
  await page.getByRole('button', { name: '02 ข้อมูลลูกค้า' }).click();
  await page.getByPlaceholder('ค้นหา ยี่ห้อ / ทะเบียน / ชื่อลูกค้า / เบอร์โทร').fill('ปรีชา');
  await page.getByRole('textbox', { name: 'ค้นหาข้อมูล' }).filter({ visible: true }).first().press('Enter');
  await page.getByRole('row').filter({ hasText: 'ปรีชา ทองสุข' }).getByRole('button', { name: 'แก้ไข' }).click();
  const form = page.locator('#mCust');
  await expect(form.getByRole('heading', { name: 'แก้ไขลูกค้า · ปรีชา ทองสุข' })).toBeVisible();
  const visits = form.getByText('เข้ารับบริการ 4 ครั้ง · ครั้งล่าสุด 13/10/2569 · เลขไมล์ 58,000 กม.');
  await expect(visits).toBeVisible();
  await visits.click();
  const rows = form.locator('.mh-box tbody tr');
  await expect(rows).toHaveText([
    /^4\s*13\/10\/2569\s*58,000\s*MA-SA261000015/,
    /^3\s*13\/10\/2569\s*58,000\s*MA-QT261000005/,
    /^2\s*13\/10\/2569\s*55,004\s*MA-QT261000003/,
    /^1\s*10\/10\/2569\s*-\s*MA-SA261000003/,
  ]);
  await form.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

  // 01 › ค้นหาแบบพิเศษ: visit number, mileage and the part's warranty
  await page.getByRole('button', { name: /^01 ลูกค้าสัมพันธ์/ }).click();
  await page.getByRole('tab', { name: /ค้นหาแบบพิเศษ/ }).click();
  const plate = page.getByRole('textbox', { name: 'ทะเบียนรถ' });
  await plate.fill('1กข 3021');
  await plate.press('Enter');
  const hist = page.locator('#crmPlatePane tbody tr');
  await expect(hist.first()).toContainText(/^4\s*13\/10\/2569\s*58,000/);
  await expect(hist.first()).toContainText('ผ้าเบรกหน้า Toyota Revo');
  await expect(hist.first()).toContainText('ประกัน 6 เดือน ถึง 13/04/2570 · ยังอยู่ในประกัน');
  await expect(hist.nth(1)).toContainText(/^1\s*10\/10\/2569\s*-/);
});
