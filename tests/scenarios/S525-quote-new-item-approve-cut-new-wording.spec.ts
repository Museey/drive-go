// Team screen blocks (accepted by the owner 2026-12-02): a quotation (03) with an item that is not in
// stock yet, saved with "บันทึกเข้าสต๊อก", saved again, approved and cut in 4.1 (R9, owner 2026-12-02). Plain checks of what the server holds.
import { test, expect } from '../support/test';


// Replaces S485 in the new system (tests/intentional-changes.json; owner 2026-12-04 round 10, TEAM-CHANGES.md 5.5 item 51 (NEGWARN): the not-enough-stock question's buttons are "กรุณารับเข้าสินค้าก่อน" / "อนุญาตให้ติดลบ" and the refusal starts with "กรุณารับเข้าสินค้าก่อน" (wording only); owner 2026-12-05 "ทำทาง ก"):
// the not-enough-stock question of 4.1 keeps its rule (only the owner or an approver may cut below zero) with new wording:
// the button is "อนุญาตให้ติดลบ" (was "ตัดสต็อก (ยอมติดลบ)") and the refusal reads "กรุณารับเข้าสินค้าก่อน — อะไหล่ 1 รายการมีไม่พอ · อนุญาตให้ติดลบได้เฉพาะเจ้าของหรือผู้มีสิทธิ์อนุมัติเอกสาร". Every other step and expectation is S485's.
const NEW_NAME = 'ยางรองแท่นเครื่องทดลอง';

test('S525 ระบบใหม่ (S485 · ข้อความสต๊อกไม่พอแบบใหม่): ใบเสนอราคามีรายการใหม่ (บันทึกเข้าสต๊อก) บันทึกซ้ำไม่สร้างซ้ำ ตัดที่ 4.1 ติดลบเมื่อยืนยัน รับของเข้าแล้วต้นทุนบิลถูกแก้', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'reads what the server holds (app.serverDB): new system only');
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
  console.log('S485 saved', JSON.stringify({ no: q.no, made: made.map((s: any) => [s.code, s.name, s.qty, s.cost, s.pa, s.pb, s.pc]),
    items: q.items.map((i: any) => [i.type, i.code, i.name, i.qty, i.price, i.stockId ? 'id' : '-', i.dgSave]) }));
  expect(made.map((s: any) => [s.name, Number(s.qty)])).toEqual([[NEW_NAME, 0]]);
  const newId = made[0].id;
  // fixed 2026-12-01: the quotation's line keeps no stock id; the item remembers the line
  const qline = q.items.find((i: any) => i.name === NEW_NAME);
  expect(qline.stockId || '', 'the quotation line is not tied to the stock item').toBe('');
  expect(made[0].dgLine).toBe(qline.dgId);
  await expect(page.getByText(`เข้าสต๊อกแล้ว · ${made[0].code}`, { exact: true }).filter({ visible: true })).toBeVisible();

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
  console.log('S485 ask on cut', JSON.stringify(ask));
  // owner 2026-12-02: sold short as any item (R9): the legacy card asks, the owner goes on
  expect(ask).toContain(NEW_NAME);
  await page.getByRole('button', { name: 'อนุญาตให้ติดลบ' }).click();
  await page.waitForTimeout(1500);
  await app.settle();
  const cut = await app.serverDB();
  const sale = cut.stockCuts[cut.stockCuts.length - 1];
  const it = cut.stock.find((s: any) => s.id === newId);
  console.log('S485 cut', JSON.stringify({ sale: sale.no, lines: sale.lines, newQty: it.qty, toast: await page.locator('#toast').textContent() }));
  expect(Number(it.qty), 'stock of the new item after cutting the quotation').toBe(-1);
  expect(sale.lines.map((l: any) => l.code)).toEqual(['EL-118', it.code]);
  expect(cut.stock.filter((s: any) => s.name === NEW_NAME).length, 'cutting makes no second item').toBe(1);
  const allocs = (db: any) => db.fifo.allocs.filter((a: any) => a.refNo === sale.no && a.stockId === newId)
    .map((a: any) => [a.qty - a.back, a.cost, a.pending]);
  // sold short at the provisional cost (the register cost of a new item: 0)
  expect(allocs(cut)).toEqual([[1, 0, true]]);
  // the quotation's own line is still as it was saved
  expect(cut.quotes.find((x: any) => x.id === q.id).items.find((i: any) => i.name === NEW_NAME).stockId || '').toBe('');

  // goods arrive (06): 3 at 240. The one sold short takes the new lot's cost (R9-ก); 2 are left
  await page.getByRole('button', { name: 'กลับไปยังหน้าค้นหาเอกสาร' }).click();
  await page.getByText('รายจ่าย / ซื้อสินค้า', { exact: true }).click();
  await page.getByRole('button', { name: '+ สร้างใบรับสินค้าใหม่' }).click();
  await page.getByPlaceholder('— เลือกผู้ขาย · พิมพ์ค้นหาได้ —').filter({ visible: true }).click();
  await page.keyboard.type('ไทยพาร์ท');
  await page.getByText('หจก. ไทยพาร์ท ซัพพลาย', { exact: true }).filter({ visible: true }).click();
  await page.getByLabel('เลขที่ใบส่งของ/ใบกำกับผู้ขาย').filter({ visible: true }).fill('TP-2610-0902');
  const grBlank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  await grBlank.fill(it.code);
  await page.getByRole('option', { name: new RegExp(it.code) }).click();
  const grLine = page.getByRole('row').filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  await grLine.getByRole('spinbutton').nth(0).fill('3');
  await grLine.getByRole('spinbutton').nth(1).fill('240');
  await grLine.getByRole('spinbutton').nth(1).press('Tab');
  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
  await page.waitForTimeout(1500);
  if (await page.getByRole('button', { name: 'ตกลง' }).isVisible()) await page.getByRole('button', { name: 'ตกลง' }).click();
  await app.settle();
  const received = await app.serverDB();
  console.log('S485 received', JSON.stringify({ allocs: allocs(received), item: received.stock.find((s: any) => s.id === newId) }));
  expect(allocs(received)).toEqual([[1, 240, false]]);
  expect(Number(received.stock.find((s: any) => s.id === newId).qty)).toBe(2);
});
