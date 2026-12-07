import { test, expect } from '../support/test';
import { hqOwnData } from '../support/hq-own-data';
import { storageApi } from '../support/storage-api';

test.use({ dataset: 'franchise-trial' });

// Replaces S113 in the new system (tests/intentional-changes.json; owner 2026-12-05 rounds 20-21, TEAM-CHANGES.md 5.16
// HQSTOCK v1 and HQWHERE v1; owner 2026-12-05 "เขียนเลย"): the central stock is HQ's own stock register (menu 07).
// The table at the franchise centre is a read-only copy of it: no import from a branch's register, no "+ เพิ่มสินค้า",
// no boxes to type in, no delete button. HQ adds a product with its quantity, Min, Max and cost in menu 07 and the
// table shows it; the table "สินค้าอยู่ที่ไหน" below shows where the product is in the chain.
// S113's steps (import 52 items, add by two questions, type in the table, delete a row) no longer exist, so this
// scenario has its own expectations instead of S91's.
test('S562 ระบบใหม่ (S113 · คลังกลาง = ทะเบียนสินค้าของ HQ): คลังกลางว่างและแก้ในตารางไม่ได้ HQ เพิ่มสินค้าพร้อมยอด Min Max และทุนที่เมนู 07 แล้วตารางคลังกลางและตารางสินค้าอยู่ที่ไหนแสดงตาม', async ({ app, page }) => {
  await app.loginAsOwner();
  await hqOwnData(page);
  await page.getByRole('button', { name: '🏭 คลังกลาง HQ (Min-Max)' }).click();
  await expect(page.getByText('คลังกลางยังว่าง — เพิ่มสินค้าและรับสินค้าเข้าที่เมนู 07 ของ HQ').filter({ visible: true })).toBeVisible();
  const before = (await app.state()) as any;
  expect(before.DB.stock).toEqual([]);

  // nothing to import, add or type at the franchise centre
  await expect(page.getByRole('button', { name: '⇪ นำเข้ารายการจากทะเบียนสาขาที่เปิดอยู่' }).filter({ visible: true })).toHaveCount(0);
  await expect(page.locator('#v-fr, body').first().getByRole('button', { name: '+ เพิ่มสินค้า', exact: true }).filter({ visible: true })).toHaveCount(0);

  // HQ's register (menu 07): a cable, 100 metres at 1,250.00, Min 20, Max 200
  await page.getByRole('button', { name: 'เปิดทะเบียนสินค้าของ HQ (เมนู 07)' }).click();
  await page.getByRole('tab', { name: '+ เพิ่มสินค้า' }).click();
  await page.getByRole('button', { name: '+ เพิ่มอะไหล่' }).filter({ visible: true }).click();
  await page.getByLabel('รหัสสินค้าของอู่ *').filter({ visible: true }).fill('EV-140');
  await page.getByLabel('ชื่อสินค้า *').filter({ visible: true }).fill('สายไฟแรงสูง EV (เมตร)');
  await page.getByLabel('ราคาซื้อ (ต้นทุน)').filter({ visible: true }).fill('1250');
  await page.getByLabel('ปริมาณคงคลัง').filter({ visible: true }).fill('100');
  await page.getByLabel('Min — จุดสั่งซื้อ (เตือนสีเหลือง)').filter({ visible: true }).fill('20');
  await page.getByLabel('Max — ระดับสูงสุด (เตือนสีแดงอ่อน)').filter({ visible: true }).fill('200');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await expect.poll(async () => ((await app.state()) as any).DB.stock.length).toBe(1);
  await app.settle();

  const after = (await app.state()) as any;
  const item = after.DB.stock[0];
  expect(item).toMatchObject({ code: 'EV-140', name: 'สายไฟแรงสูง EV (เมตร)', qty: 100, min: 20, max: 200, cost: 1250 });
  // the opening quantity is a stock move and a FIFO lot at that cost
  expect(after.DB.moves.filter((m: any) => m.stockId === item.id).map((m: any) => ({ type: m.type, qty: m.qty }))).toEqual([{ type: 'in', qty: 100 }]);
  expect(after.DB.fifo.lots.filter((l: any) => l.stockId === item.id).map((l: any) => ({ qty: l.qty, left: l.left, cost: l.cost })))
    .toEqual([{ qty: 100, left: 100, cost: 1250 }]);
  // the copy the branches read: the same product, quantity, Min and Max
  expect(after.FR.hqStock.filter((h: any) => h.code === 'EV-140')).toHaveLength(1);
  expect(after.FR.hqStock.find((h: any) => h.code === 'EV-140')).toMatchObject({ name: 'สายไฟแรงสูง EV (เมตร)', qty: 100, min: 20, max: 200 });

  // back at the franchise centre: one row, read-only
  await page.getByRole('button', { name: /HQ ศูนย์กลางแฟรนไชส์/ }).click();
  await page.getByRole('button', { name: '🏭 คลังกลาง HQ (Min-Max)' }).click();
  const table = page.locator('#frHqStockTbl');
  const row = table.getByRole('row').filter({ hasText: 'EV-140' });
  await expect(table.getByRole('row')).toHaveCount(2);
  await expect(row).toContainText('สายไฟแรงสูง EV (เมตร)');
  const boxes = row.getByRole('spinbutton');
  await expect(boxes).toHaveCount(4);
  for (const [i, value] of ['100', '20', '200', '1250'].entries()) {
    await expect(boxes.nth(i)).toHaveValue(value);
    await expect(boxes.nth(i)).toBeDisabled();
  }
  await expect(row.getByRole('button')).toHaveCount(0);

  // 2026-12-07 (S91's goldens are not used here, so the screen is checked word for word): what the pane says about
  // itself, its one button, and no way to type: the copy carries no cost for the branches.
  await expect(page.getByText('คลังกลางใช้ทะเบียนสินค้าของ HQ (เมนู 07) — เพิ่มสินค้า รับสินค้าเข้า แก้ Min / Max และดูบัตรสินค้าได้ที่เมนู 07 · เมื่อจัดส่งใบเบิก ระบบตัดสต็อกของ HQ อัตโนมัติ · แถวสีส้ม = ต่ำกว่าจุด Min', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'เปิดทะเบียนสินค้าของ HQ (เมนู 07)' })).toBeVisible();
  await expect(page.getByText('คลังกลางยังว่าง — เพิ่มสินค้าและรับสินค้าเข้าที่เมนู 07 ของ HQ')).toBeHidden();
  await expect(table.getByRole('textbox')).toHaveCount(0);
  expect(after.FR.hqStock.find((h: any) => h.code === 'EV-140')).not.toHaveProperty('cost');
  expect(after.FR.hqLive).toBe(true);

  // where the product is: HQ 100, no branch has it, nothing on its way, 100 in the chain, nothing sent yet
  const whereTable = page.getByRole('table').filter({ hasText: 'รวมทั้งเครือ' });
  await expect(page.getByRole('heading', { name: 'สินค้าอยู่ที่ไหน — HQ และแต่ละสาขา' })).toBeVisible();
  // B002 has never been opened, so it has no data of its own to read: its column is marked ⚠ (the screen has no
  // legend for the mark: reported 2026-12-07)
  await expect(whereTable.locator('thead th')).toHaveText(['รหัสสินค้า', 'ชื่อสินค้า', 'หน่วย', 'HQ', 'B001', 'B002 ⚠', 'ระหว่างจัดส่ง', 'รวมทั้งเครือ', 'กระจายสะสม']);
  const where = whereTable.getByRole('row').filter({ hasText: 'EV-140' });
  await expect(where.getByRole('cell').nth(3)).toHaveText('100');
  await expect(where).toContainText('สายไฟแรงสูง EV (เมตร)');
  await expect(where.getByRole('cell')).toHaveText(['EV-140', 'สายไฟแรงสูง EV (เมตร)', 'ชิ้น', '100', '–', '–', '–', '100', '–']);
  await expect(page.getByRole('button', { name: 'รีเฟรชตอนนี้' })).toBeVisible();

  // What a branch's session reads of the central stock: the product and its quantity, Min and Max, no cost.
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
  await app.login('b001', '1234');
  const seen = (await storageApi(page).read('franchise.v22')).data.hqStock;
  expect(seen).toEqual([{ id: expect.any(String), code: 'EV-140', name: 'สายไฟแรงสูง EV (เมตร)', unit: 'ชิ้น', qty: 100, min: 20, max: 200 }]);
});
