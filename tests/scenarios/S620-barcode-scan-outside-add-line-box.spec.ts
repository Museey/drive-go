import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// Fix 2026-12-07 (docs/TEAM-RETURN-2026-12-06.md ก21, bug 11; SCANGUARD v1 in frontend/js/91-dg-paper.js).
// A barcode scanner types the code at machine speed and presses Enter. Before the fix a scan made while the cursor was
// in a line's quantity or price typed the digits into that box, and the Enter went on to the next box / pressed the
// button that had the focus (Save). Now a scan in a document window only ever adds a line or +1: the box under the
// cursor keeps its value and no button is pressed. Outside a document window a number box keeps its value too, and
// text boxes (the product form's "บาร์โค้ด") still take the scan.
// The test browser's clock is frozen, so the scenario sets the time each key press carries itself:
// 5 ms a key for the scanner, 90 ms a key for a person.
const keys = async (page: Page, text: string, gap: number) => {
  for (const ch of text) {
    await page.evaluate(`__keyTime += ${gap}`);
    await page.keyboard.press(ch);
  }
};
const scan = async (page: Page, code: string) => {
  await keys(page, code, 5);
  await page.evaluate(`__keyTime += 5`);
  await page.keyboard.press('Enter');
};

test('S620 ระบบใหม่: ยิงบาร์โค้ดขณะเคอร์เซอร์อยู่ช่องจำนวน ช่องราคา หรือปุ่มบันทึก ได้แค่เพิ่มบรรทัด / จำนวน +1 ค่าในช่องไม่เปลี่ยนและเอกสารไม่ถูกบันทึก', async ({ page, app }) => {
  test.slow();
  await app.loginAsOwner();
  await page.evaluate(`window.__keyTime = 1000000; Object.defineProperty(Event.prototype, 'timeStamp', { configurable: true, get() { return window.__keyTime; } })`);
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  await page.getByText('MA-QT261000001', { exact: true }).filter({ visible: true }).first().click();
  await expect(page.locator('#qPrev')).toContainText('MA-QT261000001');
  await page.waitForTimeout(400);

  // a product that is not on the paper yet, with a code a scanner can send (digits only, as on a box)
  const code = await page.evaluate(`(() => {
    const s = DB.stock.find(x => !Q.items.some(it => it.stockId === x.id) && priceByTier(x, Q.tier || 'A') > 0);
    s.barcode = '8850123456789';
    return s.code;
  })()`) as string;
  const paper = () => page.evaluate(`(() => ({
    lines: Q.items.map(it => [it.code || '', Number(it.qty), Number(it.price)]),
    open: document.getElementById('mQuoteEdit').classList.contains('on'),
    saved: JSON.stringify(DB.quotes.find(q => q.id === Q.id).items.map(it => [it.code || '', Number(it.qty)])),
  }))()`) as Promise<{ lines: [string, number, number][]; open: boolean; saved: string }>;
  const p0 = await paper();
  const n0 = p0.lines.length;

  // 1 · the cursor in the first line's quantity: the scan adds the product as a new line, the quantity is not touched
  const qty = page.locator('#qItems .qqty').first();
  const qty0 = await qty.inputValue();
  await qty.click();
  await scan(page, '8850123456789');
  await expect.poll(async () => (await paper()).lines.length).toBe(n0 + 1);
  let p = await paper();
  expect(p.lines.slice(0, n0)).toEqual(p0.lines);
  expect(p.lines[n0][0]).toBe(code);
  expect(p.lines[n0][1]).toBe(1);
  await expect(page.locator('#qItems .qqty').first()).toHaveValue(qty0);
  await expect(page.getByText('เพิ่ม ' + code, { exact: false }).first()).toBeVisible();

  // 2 · the cursor in the first line's price: the same product again = +1, the price is not touched
  const price = page.locator('#qItems .qprice').first();
  const price0 = await price.inputValue();
  await price.click();
  await scan(page, '8850123456789');
  await expect.poll(async () => (await paper()).lines[n0][1]).toBe(2);
  p = await paper();
  expect(p.lines.slice(0, n0)).toEqual(p0.lines);
  await expect(page.locator('#qItems .qprice').first()).toHaveValue(price0);

  // 3 · the focus on the save button: the scan's Enter does not press it (still open, nothing saved), the line gets +1
  await page.waitForTimeout(300);           // (a scan leaves the cursor in the add-line box 200 ms later, ready for the next one)
  const save = page.locator('#mQuoteEdit .pkg-side-tools .pkg-side-btn.s-save').filter({ visible: true }).first();
  await save.focus();
  await expect(save).toBeFocused();
  await scan(page, '8850123456789');
  await expect.poll(async () => (await paper()).lines[n0][1]).toBe(3);
  // a scanner that sends Enter twice: the second one is dropped as well
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  p = await paper();
  expect(p.open).toBe(true);
  expect(p.saved).toBe(p0.saved);
  expect(p.lines.slice(0, n0)).toEqual(p0.lines);

  // 4 · a code no product has, scanned in the quantity: refused with the message of the add-line box, the quantity stays
  await page.locator('#qItems .qqty').first().click();
  await scan(page, '9999000011112');
  await expect(page.getByText('ไม่พบสินค้าที่มีบาร์โค้ดหรือรหัส "9999000011112"', { exact: false }).first()).toBeVisible();
  await expect(page.locator('#qItems .qqty').first()).toHaveValue(qty0);
  expect((await paper()).lines.length).toBe(n0 + 1);

  // 5 · a person typing a quantity (slower than a scanner) is not a scan
  await page.locator('#qItems .qqty').first().click();
  await page.keyboard.press('Control+a');
  await keys(page, '1250', 90);
  await page.evaluate(`__keyTime += 90`);
  await page.keyboard.press('Tab');
  expect((await paper()).lines[0][1]).toBe(1250);
  expect((await paper()).lines.length).toBe(n0 + 1);
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await page.getByRole('button', { name: 'ปิดโดยไม่บันทึก' }).click();
  expect(await page.evaluate(`JSON.stringify(DB.quotes.find(q => q.no === 'MA-QT261000001').items.map(it => [it.code || '', Number(it.qty)]))`)).toBe(p0.saved);

  // 6 · the product form (07): a scan in a number box leaves the number alone and saves nothing; the box "บาร์โค้ด" takes it
  await page.getByRole('button', { name: /^07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  const kw = page.getByPlaceholder('พิมพ์คำค้น: รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์');
  await kw.fill(code);
  await kw.press('Enter');
  await page.getByText(code, { exact: true }).filter({ visible: true }).first().click();
  const bc = page.getByLabel('บาร์โค้ด').filter({ visible: true });
  await expect(bc).toBeVisible();
  const num = page.locator('.modal.on input[type=number]:enabled').filter({ visible: true }).first();
  const num0 = await num.inputValue();
  await num.click();
  await scan(page, '8850999000111');
  await page.waitForTimeout(300);
  await expect(num).toHaveValue(num0);
  await expect(bc).toBeVisible();          // the form is still open
  await bc.click();
  await page.keyboard.press('Control+a');
  await scan(page, '8850999000111');
  await expect(bc).toHaveValue('8850999000111');
});
