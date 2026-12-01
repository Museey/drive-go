// TRIAL ONLY (2026-12-01 UI blocks, branch claude/zen-goodall-3gbggz): a quotation (03) with an item that is not in
// stock yet, saved with "บันทึกเข้าสต๊อก", saved again, approved and cut in 4.1. Plain checks of what the server holds.
import { test, expect } from '../support/test';

const NEW_NAME = 'ยางรองแท่นเครื่องทดลอง';

test('S902 ทดลอง: ใบเสนอราคามีรายการใหม่ (บันทึกเข้าสต๊อก) บันทึกซ้ำไม่สร้างซ้ำ อนุมัติแล้วตัดสต็อกที่ 4.1', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'trial blocks are only in the new system');
  test.setTimeout(240_000);
  await app.loginAsOwner();

  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('button', { name: '+ สร้างใบเสนอราคาใหม่' }).click();
  const custBox = page.getByPlaceholder('พิมพ์ชื่อ / เบอร์โทร / ทะเบียนรถ');
  await custBox.fill('ปรีชา');
  await custBox.locator('..').getByText('ปรีชา ทองสุข').click();
  await page.getByPlaceholder('1.', { exact: true }).fill('เครื่องสั่น');

  const blank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  await blank.fill('EL-118');
  await page.getByRole('option', { name: /EL-118/ }).click();
  await blank.fill(NEW_NAME);
  await blank.press('Tab');
  await page.getByRole('button', { name: 'บันทึกเข้าสต๊อก' }).filter({ visible: true }).click();
  const newRow = page.getByRole('row').filter({ hasText: 'รายการใหม่ · จะบันทึกเข้าสต๊อก' }).filter({ visible: true });
  await newRow.getByRole('spinbutton').last().fill('1200');
  await newRow.getByRole('spinbutton').last().press('Tab');

  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true })).toBeVisible();
  await page.waitForTimeout(1000);
  await app.settle();
  const once = await app.serverDB();
  const made = once.stock.filter((s: any) => s.dgPending);
  const q = once.quotes[once.quotes.length - 1];
  console.log('S902 saved', JSON.stringify({ no: q.no, made: made.map((s: any) => [s.code, s.name, s.qty, s.cost, s.pa, s.pb, s.pc]),
    items: q.items.map((i: any) => [i.type, i.code, i.name, i.qty, i.price, i.stockId ? 'id' : '-', i.dgSave]) }));
  expect(made.map((s: any) => [s.name, Number(s.qty)])).toEqual([[NEW_NAME, 0]]);
  const newId = made[0].id;
  // fixed 2026-12-01: the quotation's line keeps no stock id; the item remembers the line
  const qline = q.items.find((i: any) => i.name === NEW_NAME);
  expect(qline.stockId || '', 'the quotation line is not tied to the stock item').toBe('');
  expect(made[0].dgLine).toBe(qline.dgId);
  await expect(page.getByText(`เข้าสต๊อกแล้ว · ${made[0].code} · ใบนี้ไม่ตัดสต็อก`).filter({ visible: true })).toBeVisible();

  // save again: still one
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await page.waitForTimeout(1000);
  await app.settle();
  const twice = await app.serverDB();
  expect(twice.stock.filter((s: any) => s.name === NEW_NAME).length, 'saved twice, one item').toBe(1);

  // approve, then cut it in 4.1
  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
  await expect(page.getByRole('button', { name: 'อนุมัติเอกสาร' })).toBeHidden();
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: /^ใบเสนอราคาที่รอตัดสต็อก/ }).click();
  await page.getByRole('cell', { name: q.no, exact: true }).filter({ visible: true }).last().click();
  await expect(page.getByText(`รายการมาจากใบเสนอราคา ${q.no}`, { exact: false }).filter({ visible: true })).toBeVisible();
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await page.waitForTimeout(1500);
  const ask = (await page.locator('#mAsk.on').count()) ? await page.locator('#mAsk').innerText() : '';
  console.log('S902 ask on cut', JSON.stringify(ask));
  if (ask) { await page.locator('#mAsk.on button').last().click(); await page.waitForTimeout(1500); }
  await app.settle();
  const cut = await app.serverDB();
  const sale = cut.stockCuts[cut.stockCuts.length - 1];
  const it = cut.stock.find((s: any) => s.id === newId);
  console.log('S902 cut', JSON.stringify({ sale: sale.no, lines: sale.lines, newQty: it.qty, toast: await page.locator('#toast').textContent() }));
  // fixed 2026-12-01: until the accountant answers, a sale cuts only items that were in stock before (EL-118);
  // the new item stays 0 and has no cut at cost 0
  expect(Number(it.qty), 'stock of the new item after cutting the quotation').toBe(0);
  expect(sale.lines.map((l: any) => l.code)).toEqual(['EL-118']);
  expect(cut.stock.filter((s: any) => s.name === NEW_NAME).length, 'cutting makes no second item').toBe(1);
});
