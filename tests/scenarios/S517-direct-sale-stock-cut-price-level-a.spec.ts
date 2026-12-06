import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';


// Replaces S17 in the new system (tests/intentional-changes.json; owner 2026-12-04 round 3, TEAM-CHANGES.md section 5 item 22 (TIER-A): new documents start at price level A; owner 2026-12-05 "ทำทาง ก"):
// a new sale opens at price level A ("ประเภทราคา" shows "ราคาขาย A", checked here); the scenario's figures are level B's,
// so "ราคาขาย B" is chosen before the item is added. Every other step and expectation is S17's.
// The sale takes the only car of the customer by itself (owner 2026-12-05 round 18, TEAM-CHANGES.md 5.14): the data change has "vehIdx": 0 where the legacy app wrote -1.
const S17 = 'S17-direct-sale-stock-cut.spec.ts';
test('S517 ระบบใหม่ (S17 · ระดับราคา A เป็นค่าเริ่มต้น): สร้างใบตัดสต็อกขายตรงใหม่ (ไม่ผ่านใบเสนอราคา) เลขที่เอกสารต่อจากใบล่าสุด แล้วบันทึกรอรับชำระ', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S17, { app, page, testInfo }, { numbers: [["\"vehIdx\": -1","\"vehIdx\": 0"]] });
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await golden.step('หน้า 4.1 ตัดสต็อกสินค้า');

  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  await golden.step('ฟอร์มสร้างข้อมูลใหม่');

  // ลูกค้าเดิม: วิภา ศรีสมบูรณ์ (เลือกจากรายการที่เด้งใต้ช่องค้นหา)
  const custBox = page.getByPlaceholder('พิมพ์ชื่อลูกค้า / เบอร์โทร / ทะเบียน').filter({ visible: true });
  await custBox.fill('วิภา');
  await custBox.locator('..').getByText('วิภา ศรีสมบูรณ์').click();
  await expect(custBox).toHaveValue('วิภา ศรีสมบูรณ์ · 084-847-5030');

  // BR-001 ผ้าเบรกหน้า Toyota Revo (คงเหลือ 19) ราคาขาย B 1,380 บาท × 2
  // new documents start at price level A (owner 2026-12-04): checked here; the scenario's prices are level B's, chosen before the item
  await expect(page.getByRole('combobox', { name: 'ประเภทราคา' }).filter({ visible: true }).locator('option:checked')).toHaveText('ราคาขาย A');
  await page.getByRole('combobox', { name: 'ประเภทราคา' }).filter({ visible: true }).selectOption({ label: 'ราคาขาย B' });
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).fill('BR-001');
  await page.getByRole('option', { name: /BR-001/ }).click();
  // แถว BR-001: ช่องตัวเลขช่องแรกคือประกัน (เดือน) ช่องที่ 2 คือจำนวน
  const row = page.getByRole('row').filter({ hasText: 'BR-001' }).filter({ has: page.getByRole('spinbutton') });
  await row.getByRole('spinbutton').nth(1).fill('2');
  await row.getByRole('spinbutton').nth(1).press('Tab');
  await expect(page.getByText('2,953.20').filter({ visible: true }).first()).toBeVisible();
  await golden.step('เลือกลูกค้าและสินค้า 2 ชิ้นแล้ว');
  await golden.screen('direct-sale-form');

  const before = await app.state();
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true })).toBeVisible();
  await golden.step('หลังบันทึกใบตัดสต็อก');
  await golden.stateChange('direct-sale', before);
  await golden.screen('saved');
  golden.done();
});
