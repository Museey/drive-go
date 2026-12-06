// Team screen blocks (accepted by the owner 2026-12-02): block 04, 07 → "แก้ไขแบบตาราง".
// A duplicate code stops the whole save; a price change is saved and logged; a cost change on an item with stock
// (what it does to the FIFO lots and the stock value) is recorded. Plain checks of what the server holds.
import { test, expect } from '../support/test';
import { uiName } from '../support/approved-renames.mjs';

test('S486 ระบบใหม่: แก้ไขสินค้าแบบตาราง รหัสซ้ำบันทึกไม่ได้ แก้ราคาบันทึกได้ แก้ต้นทุนของสินค้าที่มีของ', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'reads what the server holds (app.serverDB): new system only');
  test.setTimeout(240_000);
  await app.loginAsOwner();
  const start = await app.serverDB();
  const codeOf = (db: any, id: string) => db.stock.find((s: any) => s.id === id);
  const [a, b] = start.stock;   // two items of the trial data

  await page.getByRole('button', { name: uiName(/^07 สต๊อกอะไหล่/) }).click();
  await page.getByRole('tab', { name: 'แก้ไขแบบตาราง' }).click();
  const q = page.getByPlaceholder('ค้นหา รหัส / OEM / ชื่อ / แบรนด์ / หมวด');
  const rowOf = (code: string) => page.locator('.dgg-tbl tbody tr').filter({ has: page.locator(`input[data-k="code"][value="${code}"]`) });

  // 1. duplicate code: nothing saved
  await q.fill(a.code);
  await rowOf(a.code).getByRole('textbox', { name: 'รหัสสินค้า (อู่)' }).fill(b.code);
  await page.getByRole('button', { name: /^บันทึกทั้งหมด/ }).click();
  await expect(page.locator('#toast')).toContainText('ยังบันทึกไม่ได้');
  console.log('S486 duplicate', JSON.stringify(await page.locator('#toast').textContent()));
  await page.getByRole('button', { name: 'ยกเลิกการแก้ไข' }).click();
  await app.settle();
  expect(codeOf(await app.serverDB(), a.id).code).toBe(a.code);

  // 2. price B
  await q.fill(a.code);
  const pb = rowOf(a.code).getByRole('textbox', { name: 'ราคาขาย B' });
  await pb.fill(String(Number(a.pb) + 111));
  await page.getByRole('button', { name: /^บันทึกทั้งหมด/ }).click();
  await expect(page.locator('#toast')).toContainText('บันทึกแล้ว 1 รายการ');
  await page.waitForTimeout(1000);
  await app.settle();
  const priced = await app.serverDB();
  expect(Number(codeOf(priced, a.id).pb)).toBe(Number(a.pb) + 111);
  const audit = (priced.audit || priced.auditLog || []).filter((x: any) => JSON.stringify(x).includes('แก้ไขแบบตาราง'));
  console.log('S486 audit', JSON.stringify(audit.slice(-1)));

  // 3. cost of an item with stock, where the cell can be typed in
  await q.fill('');
  const costCells = page.locator('.dgg-tbl tbody input[data-k="cost"]');
  const n = await costCells.count();
  console.log('S486 cost cells typable on page 1', n, 'of', await page.locator('.dgg-tbl tbody tr').count(), 'rows');
  if (n) {
    let k = 0, id: string | null = null;
    for (; k < n; k++) {   // the first typable cost of an item that has stock
      id = await costCells.nth(k).locator('xpath=ancestor::tr').getAttribute('data-id');
      if (Number(codeOf(priced, id!).qty) > 0) break;
    }
    console.log('S486 typable cost with stock', k < n ? 'yes' : 'none on page 1');
    if (k >= n) return;
    const before = codeOf(priced, id!);
    const lots0 = (priced.fifo?.lots || []).filter((l: any) => l && l.stockId === id);
    console.log('S486 lots before', JSON.stringify(lots0.map((l: any) => [l.left, l.cost, l.refNo])));
    await costCells.nth(k).fill(String(Number(before.cost) + 100));
    await page.getByRole('button', { name: /^บันทึกทั้งหมด/ }).click();
    await page.waitForTimeout(1500);
    await app.settle();
    const after = await app.serverDB();
    const it = codeOf(after, id!);
    const lots = (after.fifo?.lots || []).filter((l: any) => l && l.stockId === id);
    console.log('S486 cost', JSON.stringify({ code: it.code, qty: it.qty, before: before.cost, typed: Number(before.cost) + 100, saved: it.cost,
      lots: lots.map((l: any) => [l.left, l.cost]), toast: await page.locator('#toast').textContent(), keys: Object.keys(after).filter(k => /fifo|lot/i.test(k)) }));
  }
});
