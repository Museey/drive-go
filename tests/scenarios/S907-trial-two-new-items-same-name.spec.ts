// TRIAL ONLY (2026-12-01 UI blocks): block 02 used to find the item it had made by its name (and the label
// "รอเติมข้อมูล"): two different new lines with one name became one item, and once the label was gone another save
// could make it again. Now each line is tied to its own item by the line's id.
import { test, expect } from '../support/test';

const NAME = 'บูชทดลองชื่อซ้ำ';

test('S907 ทดลอง: ใบเสนอราคามีรายการใหม่ชื่อเดียวกัน 2 บรรทัด ได้สินค้า 2 รายการ และไม่สร้างซ้ำหลังป้ายรอเติมข้อมูลหาย', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'trial blocks are only in the new system');
  test.setTimeout(240_000);
  await app.loginAsOwner();

  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('button', { name: '+ สร้างใบเสนอราคาใหม่' }).click();
  const custBox = page.getByPlaceholder('พิมพ์ชื่อ / เบอร์โทร / ทะเบียนรถ');
  await custBox.fill('ปรีชา');
  await custBox.locator('..').getByText('ปรีชา ทองสุข').click();
  await page.getByPlaceholder('1.', { exact: true }).fill('ช่วงล่างมีเสียง');

  const blank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  for (const price of ['450', '620']) {   // e.g. front and rear: two different parts, one name
    await blank.fill(NAME);
    await blank.press('Tab');
    await page.getByRole('button', { name: 'บันทึกเข้าสต๊อก' }).filter({ visible: true }).first().click();
    const row = page.getByRole('row').filter({ hasText: 'รายการใหม่ · จะบันทึกเข้าสต๊อก' }).filter({ visible: true }).last();
    await row.getByRole('spinbutton').last().fill(price);
    await row.getByRole('spinbutton').last().press('Tab');
  }
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByRole('button', { name: 'ยกเลิกเอกสาร' }).filter({ visible: true })).toBeVisible();
  await page.waitForTimeout(1000);
  await app.settle();
  const once = await app.serverDB();
  const made = once.stock.filter((s: any) => s.name === NAME);
  const q = once.quotes[once.quotes.length - 1];
  const qlines = q.items.filter((i: any) => i.name === NAME);
  console.log('S907 saved', JSON.stringify({ made: made.map((s: any) => [s.code, s.pb, s.dgLine]), lines: qlines.map((i: any) => [i.price, i.dgId, i.stockId || '-']) }));
  expect(made.length, 'two lines, two items').toBe(2);
  expect(made.map((s: any) => Number(s.pb)).sort()).toEqual([450, 620]);
  expect(made.map((s: any) => s.dgLine).sort()).toEqual(qlines.map((i: any) => i.dgId).sort());
  expect(new Set(made.map((s: any) => s.code)).size).toBe(2);
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

  // the first item filled in (the grid edit saves it, the label "รอเติมข้อมูล" goes), then saved again
  await page.getByRole('button', { name: /^07 สต๊อกอะไหล่/ }).click();
  await page.getByRole('tab', { name: 'แก้ไขแบบตาราง' }).click();
  await page.getByPlaceholder('ค้นหา รหัส / OEM / ชื่อ / แบรนด์ / หมวด').fill(made[0].code);
  const row = page.locator('.dgg-tbl tbody tr').filter({ has: page.locator(`input[data-k="code"][value="${made[0].code}"]`) });
  await row.getByRole('textbox', { name: 'ราคาขาย A' }).fill('700');
  await page.getByRole('button', { name: /^บันทึกทั้งหมด/ }).click();
  await expect(page.locator('#toast')).toContainText('บันทึกแล้ว 1 รายการ');
  await page.waitForTimeout(1000);
  await app.settle();
  const after = await app.serverDB();
  const now = after.stock.filter((s: any) => s.name === NAME);
  console.log('S907 after the label went', JSON.stringify(now.map((s: any) => [s.code, s.pa, !!s.dgPending])));
  expect(now.find((s: any) => s.id === made[0].id).dgPending, 'label gone').toBeFalsy();
  expect(now.length, 'no item made again').toBe(2);
});
