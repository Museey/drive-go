// Team screen blocks (accepted by the owner 2026-12-02): what block 02 does to the data of a sale (04)
// with an item that is not in stock yet. Owner decision 2026-12-02: the new item is cut as any item sold short (R9). No goldens:
// plain checks of what the server holds after each step (the numbers each step should give are in the comments).
import { test, expect } from '../support/test';


// Replaces S484 in the new system (tests/intentional-changes.json; owner 2026-12-04 round 10, TEAM-CHANGES.md 5.5 item 51 (NEGWARN): the not-enough-stock question's buttons are "กรุณารับเข้าสินค้าก่อน" / "อนุญาตให้ติดลบ" and the refusal starts with "กรุณารับเข้าสินค้าก่อน" (wording only); owner 2026-12-05 "ทำทาง ก"):
// the not-enough-stock question of 4.1 keeps its rule (only the owner or an approver may cut below zero) with new wording:
// the button is "อนุญาตให้ติดลบ" (was "ตัดสต็อก (ยอมติดลบ)") and the refusal reads "กรุณารับเข้าสินค้าก่อน — อะไหล่ 1 รายการมีไม่พอ · อนุญาตให้ติดลบได้เฉพาะเจ้าของหรือผู้มีสิทธิ์อนุมัติเอกสาร". Every other step and expectation is S484's.
const NEW_NAME = 'ไส้กรองทดลองใหม่';

test('S524 ระบบใหม่ (S484 · ข้อความสต๊อกไม่พอแบบใหม่): ขายสินค้าในสต๊อก + รายการใหม่ (บันทึกเข้าสต๊อก) ตัดติดลบเมื่อยืนยัน ฉบับแก้ไขไม่ตัดเพิ่ม ยกเลิกแล้วกลับเป็น 0', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'reads what the server holds (app.serverDB): new system only');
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
  // owner 2026-12-02: the new item is sold short as any item (R9): the card of the legacy app asks, the owner may go on
  await expect(page.getByRole('heading', { name: 'สต๊อกไม่พอ' })).toBeVisible();
  await expect(page.locator('#mAsk')).toContainText(NEW_NAME);
  await page.getByRole('button', { name: 'อนุญาตให้ติดลบ' }).click();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true })).toBeVisible();
  await app.settle();
  const saved = await app.serverDB();
  const made = saved.stock.filter((s: any) => s.dgPending);
  const sale = saved.stockCuts[saved.stockCuts.length - 1];
  console.log('S484 saved', JSON.stringify({ made: made.map((s: any) => ({ code: s.code, name: s.name, qty: s.qty, cost: s.cost, pb: s.pb })),
    no: sale.no, items: sale.items.map((i: any) => [i.code, i.name, i.qty, i.stockId ? 'id' : '-', i.dgSave]), lines: sale.lines, br: br(saved).qty }));
  // one new item, cut to -1 at a provisional cost (its register cost, 0) until goods arrive; BR-001 cut by 1
  expect(made.map((s: any) => [s.name, Number(s.qty), Number(s.pb)])).toEqual([[NEW_NAME, -1, 500]]);
  expect(Number(br(saved).qty)).toBe(brStart - 1);
  expect(sale.lines.map((l: any) => l.code)).toEqual(['BR-001', made[0].code]);
  const newId = made[0].id;
  const line = sale.items.find((i: any) => i.name === NEW_NAME);
  expect(line.stockId, 'the sale line was tied to the item before the cut').toBe(newId);
  expect(made[0].dgLine, 'the item remembers the line it came from').toBe(line.dgId);
  // owner 2026-12-02: the saved sale shows the same label as the quotation
  await expect(page.getByText(`เข้าสต๊อกแล้ว · ${made[0].code}`, { exact: true }).filter({ visible: true })).toBeVisible();
  expect(saved.fifo.allocs.filter((a: any) => a.refNo === sale.no && a.stockId === newId).map((a: any) => [a.qty - a.back, a.cost, a.pending]))
    .toEqual([[1, 0, true]]);
  const qtyOfNew = (db: any) => Number(db.stock.find((s: any) => s.id === newId).qty);

  // revision with nothing changed: refused as in the legacy app; then a revision of BR-001 only
  await page.getByRole('button', { name: 'คงหน้าตัดสต็อกขายเดิม' }).click();
  await page.getByRole('button', { name: 'ทำฉบับแก้ไข' }).filter({ visible: true }).click();
  await expect(page.getByRole('button', { name: 'บันทึกฉบับแก้ไข' }).filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'บันทึกฉบับแก้ไข' }).filter({ visible: true }).first().click();
  await page.waitForTimeout(1500);
  // seen 2026-12-01 before the fix: "สต๊อกไม่พอ · ฉบับแก้ไขตัดสต็อกเพิ่ม 1 รายการ … ติดลบ" (block 02 had written the item's id
  // into the saved lines). Fixed: nothing changed, so the system says so, as it does without the blocks
  let ask = (await page.locator('#mAsk.on').count()) ? await page.locator('#mAsk').innerText() : '';
  console.log('S484 ask on revise', JSON.stringify(ask));
  expect(ask, 'a revision that changes nothing asks nothing').toBe('');
  await expect(page.locator('#toast')).toContainText('ยังไม่ได้แก้ไขอะไร — ฉบับแก้ไขต้องต่างจากฉบับเดิม');
  // a real revision: BR-001 × 2; only BR-001 is cut further, the new item is not cut
  await page.getByRole('row').filter({ hasText: 'BR-001' }).filter({ visible: true }).locator('input.saQty').fill('2');
  await page.getByRole('row').filter({ hasText: 'BR-001' }).filter({ visible: true }).locator('input.saQty').press('Tab');
  await page.getByRole('button', { name: 'บันทึกฉบับแก้ไข' }).filter({ visible: true }).first().click();
  await page.waitForTimeout(1500);
  ask = (await page.locator('#mAsk.on').count()) ? await page.locator('#mAsk').innerText() : '';
  console.log('S484 ask on revise ×2', JSON.stringify(ask));
  expect(ask, 'BR-001 has enough stock, the new item is not cut again: nothing to ask').toBe('');
  await app.settle();
  const revised = await app.serverDB();
  const rev = revised.stockCuts.filter((c: any) => String(c.no).startsWith(sale.no));
  console.log('S484 revised', JSON.stringify({ docs: rev.map((c: any) => ({ no: c.no, cancelled: c.cancelled, lines: c.lines })),
    newQty: qtyOfNew(revised), br: br(revised).qty, toast: await page.locator('#toast').textContent(),
    ask: (await page.locator('#mAsk.on').count()) ? await page.locator('#mAsk').innerText() : '' }));
  expect(qtyOfNew(revised), 'stock of the new item after the revisions').toBe(-1);
  expect(Number(br(revised).qty), 'BR-001 after the revision').toBe(brStart - 2);

  // cancel the (revised) sale: BR-001 comes back, the new item back to 0
  expect(revised.stock.filter((s: any) => s.name === NEW_NAME).length, 'the revision makes no second item').toBe(1);
  const cur = rev.filter((c: any) => !c.cancelled).pop();
  expect(cur, 'the revised sale').toBeTruthy();
  {
    if (await page.getByRole('button', { name: 'คงหน้าตัดสต็อกขายเดิม' }).isVisible()) await page.getByRole('button', { name: 'คงหน้าตัดสต็อกขายเดิม' }).click();
    await page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true }).click();
    await page.getByText('ระบุเหตุผลที่ยกเลิก').locator('xpath=following-sibling::input[1]').fill('ทดลอง');
    await page.getByRole('button', { name: 'ยกเลิกและคืนสต๊อก' }).click();
    await page.waitForTimeout(1500);
    await app.settle();
    const cancelled = await app.serverDB();
    console.log('S484 cancelled', JSON.stringify({ newQty: qtyOfNew(cancelled), br: br(cancelled).qty,
      moves: (cancelled.moves || []).filter((m: any) => m.stockId === newId) }));
    expect(qtyOfNew(cancelled), 'stock of the new item after cancelling').toBe(0);
    expect(Number(br(cancelled).qty), 'BR-001 after cancelling').toBe(brStart);
  }
});
