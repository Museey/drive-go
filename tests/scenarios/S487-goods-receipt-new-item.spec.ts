// Team screen blocks (accepted by the owner 2026-12-02): block 02 on 06 (goods receipt): a new item typed
// on the blank line, "สร้างในทะเบียนทันที", then approving the receipt. Stock, register cost and the FIFO lot of the
// new item; plain checks of what the server holds.
import { test, expect } from '../support/test';

const NEW_NAME = 'หลอดไฟหน้าทดลอง';

test('S487 ระบบใหม่: ใบรับสินค้ามีสินค้าใหม่ กดสร้างในทะเบียนทันที แล้วอนุมัติรับเข้า คงเหลือ ต้นทุน และล็อต FIFO ถูกต้อง', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'reads what the server holds (app.serverDB): new system only');
  test.setTimeout(240_000);
  await app.loginAsOwner();

  await page.getByText('รายจ่าย / ซื้อสินค้า', { exact: true }).click();
  await page.getByRole('button', { name: '+ สร้างใบรับสินค้าใหม่' }).click();
  await page.getByPlaceholder('— เลือกผู้ขาย · พิมพ์ค้นหาได้ —').filter({ visible: true }).click();
  await page.keyboard.type('ไทยพาร์ท');
  await page.getByText('หจก. ไทยพาร์ท ซัพพลาย', { exact: true }).filter({ visible: true }).click();
  await page.getByLabel('เลขที่ใบส่งของ/ใบกำกับผู้ขาย').filter({ visible: true }).fill('TP-2610-0999');

  const blank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  const lines = page.getByRole('row').filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  await blank.fill('BR-001');
  await page.getByRole('option', { name: /BR-001/ }).click();
  await lines.nth(0).getByRole('spinbutton').nth(0).fill('2');
  await blank.fill(NEW_NAME);
  await blank.press('Tab');
  await lines.nth(1).getByRole('spinbutton').nth(0).fill('6');
  await lines.nth(1).getByRole('spinbutton').nth(1).fill('240');
  await lines.nth(1).getByRole('spinbutton').nth(1).press('Tab');
  await page.getByRole('button', { name: 'สร้างในทะเบียนทันที' }).filter({ visible: true }).click();
  await page.waitForTimeout(800);
  await app.settle();
  const made = (await app.serverDB()).stock.find((s: any) => s.name === NEW_NAME);
  console.log('S487 made now', JSON.stringify(made && [made.code, made.qty, made.cost, made.pb, made.dgPending]));
  expect(made, 'created at once').toBeTruthy();

  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
  await page.waitForTimeout(1500);
  const ask = (await page.locator('#mAsk.on').count()) ? await page.locator('#mAsk').innerText() : '';
  console.log('S487 ask', JSON.stringify(ask));
  if (await page.getByRole('button', { name: 'ตกลง' }).isVisible()) await page.getByRole('button', { name: 'ตกลง' }).click();
  await app.settle();
  const db = await app.serverDB();
  const it = db.stock.find((s: any) => s.id === made.id);
  const twins = db.stock.filter((s: any) => s.name === NEW_NAME);
  const lots = (db.fifo?.lots || []).filter((l: any) => l && l.stockId === made.id);
  const gr = (db.goodsReceipts || db.grs || db.purchases || []).slice(-1)[0];
  console.log('S487 approved', JSON.stringify({ items: twins.map((s: any) => [s.code, s.qty, s.cost]), lots: lots.map((l: any) => [l.left, l.cost, l.refNo]),
    grKeys: Object.keys(db).filter(k => /gr|receipt|purchase|buy/i.test(k)) }));
  expect(twins.length, 'one item, not two').toBe(1);
  expect(Number(it.qty)).toBe(6);
  expect(Number(it.cost)).toBe(240);
  expect(lots.map((l: any) => [Number(l.left), Number(l.cost)])).toEqual([[6, 240]]);
});
