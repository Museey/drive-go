// TRIAL ONLY (2026-12-01 UI blocks, branch claude/zen-goodall-3gbggz): what block 02 does to the data of a sale (04)
// with an item that is not in stock yet. No goldens: the legacy app has no such screen; plain checks of what the
// server holds after each step (the numbers each step should give are in the comments).
import { test, expect } from '../support/test';

const NEW_NAME = 'ไส้กรองทดลองใหม่';

test('S901 ทดลอง: ขายสินค้าในสต๊อก + รายการใหม่ (บันทึกเข้าสต๊อก) แล้วทำฉบับแก้ไขและยกเลิก สต๊อกของรายการใหม่ต้องไม่ขยับ', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'trial blocks are only in the new system');
  test.setTimeout(240_000);
  await app.loginAsOwner();
  const start = await app.serverDB();
  const br = (db: any) => db.stock.find((s: any) => s.code === 'BR-001');
  const brStart = Number(br(start).qty);

  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  const custBox = page.getByPlaceholder('พิมพ์ชื่อลูกค้า / เบอร์โทร / ทะเบียน').filter({ visible: true });
  await custBox.fill('วิภา');
  await custBox.locator('..').getByText('วิภา ศรีสมบูรณ์').click();

  // BR-001 × 1 from the blank line's list
  const blank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  await blank.fill('BR-001');
  await page.getByRole('option', { name: /BR-001/ }).click();
  // the new item: typed on the blank line, Tab, then "บันทึกเข้าสต๊อก" and a price
  await blank.fill(NEW_NAME);
  await blank.press('Tab');
  await page.getByRole('button', { name: 'บันทึกเข้าสต๊อก' }).filter({ visible: true }).click();
  await expect(page.getByText('รายการใหม่ · จะบันทึกเข้าสต๊อกเมื่อบันทึกเอกสาร').filter({ visible: true })).toBeVisible();
  const newRow = page.getByRole('row').filter({ has: page.locator(`input.dg-name`) }).filter({ visible: true });
  const nums = newRow.getByRole('spinbutton');
  await nums.last().fill('500');
  await nums.last().press('Tab');

  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true })).toBeVisible();
  await app.settle();
  const saved = await app.serverDB();
  const made = saved.stock.filter((s: any) => s.dgPending);
  const sale = saved.stockCuts[saved.stockCuts.length - 1];
  console.log('S901 saved', JSON.stringify({ made: made.map((s: any) => ({ code: s.code, name: s.name, qty: s.qty, cost: s.cost, pb: s.pb })),
    no: sale.no, items: sale.items.map((i: any) => [i.code, i.name, i.qty, i.stockId ? 'id' : '-', i.dgSave]), lines: sale.lines, br: br(saved).qty }));
  // one new item, stock 0; the sale cut BR-001 by 1 only
  expect(made.map((s: any) => [s.name, Number(s.qty)])).toEqual([[NEW_NAME, 0]]);
  expect(Number(br(saved).qty)).toBe(brStart - 1);
  expect(sale.lines.map((l: any) => l.code)).toEqual(['BR-001']);
  const newId = made[0].id;
  const qtyOfNew = (db: any) => Number(db.stock.find((s: any) => s.id === newId).qty);

  // revision with nothing changed: the new item was never cut, so its stock must stay 0
  await page.getByRole('button', { name: 'คงหน้าตัดสต็อกขายเดิม' }).click();
  await page.getByRole('button', { name: 'ทำฉบับแก้ไข' }).filter({ visible: true }).click();
  await expect(page.getByRole('button', { name: 'บันทึกฉบับแก้ไข' }).filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'บันทึกฉบับแก้ไข' }).filter({ visible: true }).first().click();
  await page.waitForTimeout(1500);
  // seen 2026-12-01: "สต๊อกไม่พอ · ฉบับแก้ไขตัดสต็อกเพิ่ม 1 รายการ … ติดลบ" although nothing was changed; the owner may go on
  const ask = (await page.locator('#mAsk.on').count()) ? await page.locator('#mAsk').innerText() : '';
  console.log('S901 ask on revise', JSON.stringify(ask));
  expect.soft(ask, 'a revision that changes nothing asks nothing').toBe('');
  if (ask) { await page.getByRole('button', { name: 'ตัดสต็อก (ยอมติดลบ)' }).click(); await page.waitForTimeout(1500); }
  await app.settle();
  const revised = await app.serverDB();
  const rev = revised.stockCuts.filter((c: any) => String(c.no).startsWith(sale.no));
  console.log('S901 revised', JSON.stringify({ docs: rev.map((c: any) => ({ no: c.no, cancelled: c.cancelled, lines: c.lines })),
    newQty: qtyOfNew(revised), br: br(revised).qty, toast: await page.locator('#toast').textContent(),
    ask: (await page.locator('#mAsk.on').count()) ? await page.locator('#mAsk').innerText() : '' }));
  expect.soft(qtyOfNew(revised), 'stock of the new item after a revision that changed nothing').toBe(0);
  expect.soft(Number(br(revised).qty), 'BR-001 after the revision').toBe(brStart - 1);

  // cancel the (revised) sale: BR-001 comes back, the new item stays 0
  const cur = rev.filter((c: any) => !c.cancelled).pop();
  if (cur) {
    if (await page.getByRole('button', { name: 'คงหน้าตัดสต็อกขายเดิม' }).isVisible()) await page.getByRole('button', { name: 'คงหน้าตัดสต็อกขายเดิม' }).click();
    await page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true }).click();
    await page.getByText('ระบุเหตุผลที่ยกเลิก').locator('xpath=following-sibling::input[1]').fill('ทดลอง');
    await page.getByRole('button', { name: 'ยกเลิกและคืนสต๊อก' }).click();
    await page.waitForTimeout(1500);
    await app.settle();
    const cancelled = await app.serverDB();
    console.log('S901 cancelled', JSON.stringify({ newQty: qtyOfNew(cancelled), br: br(cancelled).qty,
      moves: (cancelled.moves || []).filter((m: any) => m.stockId === newId) }));
    expect.soft(qtyOfNew(cancelled), 'stock of the new item after cancelling').toBe(0);
    expect.soft(Number(br(cancelled).qty), 'BR-001 after cancelling').toBe(brStart);
  }
});
