// Team screen blocks (accepted by the owner 2026-12-02): the front desk (EMP005, S160) may sell but neither add items ("stock.edit" off)
// nor approve. Block 02 used to create the new item of their saved sale whatever their rights. Now (owner 2026-12-01/02):
//   1. no "stock.edit": no "บันทึกเข้าสต๊อก", the new line is for this sale only, no item made;
//   2. "stock.edit" given but no approval right: the new item would go negative, which only the owner and approvers may
//      do (R9-ข): refused as in S160, nothing is saved and no item is left in the register.
import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';


// Replaces S488 in the new system (tests/intentional-changes.json; owner 2026-12-04 round 10, TEAM-CHANGES.md 5.5 item 51 (NEGWARN): the not-enough-stock question's buttons are "กรุณารับเข้าสินค้าก่อน" / "อนุญาตให้ติดลบ" and the refusal starts with "กรุณารับเข้าสินค้าก่อน" (wording only); owner 2026-12-05 "ทำทาง ก"):
// the not-enough-stock question of 4.1 keeps its rule (only the owner or an approver may cut below zero) with new wording:
// the button is "อนุญาตให้ติดลบ" (was "ตัดสต็อก (ยอมติดลบ)") and the refusal reads "กรุณารับเข้าสินค้าก่อน — อะไหล่ 1 รายการมีไม่พอ · อนุญาตให้ติดลบได้เฉพาะเจ้าของหรือผู้มีสิทธิ์อนุมัติเอกสาร". Every other step and expectation is S488's.
const NEW_NAME = 'น้ำยาทดลองหน้าร้าน';

async function signOut(page: Page) {
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).first().click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
}
async function newSale(page: Page) {
  await page.getByRole('button', { name: /04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  const custBox = page.getByPlaceholder('พิมพ์ชื่อลูกค้า / เบอร์โทร / ทะเบียน').filter({ visible: true });
  await custBox.fill('วิภา');
  await custBox.locator('..').getByText('วิภา ศรีสมบูรณ์').click();
  const blank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  await blank.fill('BR-001');
  await page.getByRole('option', { name: /BR-001/ }).click();
  await blank.fill(NEW_NAME);
  await blank.press('Tab');
}

test('S526 ระบบใหม่ (S488 · ข้อความสต๊อกไม่พอแบบใหม่): พนักงานหน้าร้านไม่มีสิทธิ์เพิ่มสินค้าไม่เห็นปุ่มบันทึกเข้าสต๊อก ได้สิทธิ์เพิ่มสินค้าแต่ไม่มีสิทธิ์อนุมัติ ขายรายการใหม่แล้วถูกปฏิเสธ', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'reads what the server holds (app.serverDB): new system only');
  test.setTimeout(300_000);
  await app.loginAsOwner();
  // the front desk (EMP005) as in S160: a login, and their form saved as it is so they may pick products
  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  const staff = page.getByRole('row').filter({ hasText: 'EMP005' });
  await staff.getByRole('button', { name: '+ ออกบัญชี (ตั้งรหัสผ่าน)' }).click();
  await page.locator('input:focus').waitFor();
  await page.keyboard.type('55555555');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).click();
  await expect(staff).toContainText('ใช้งานได้');
  await page.getByRole('button', { name: '09 งานบุคคล' }).click();
  await page.getByRole('row').filter({ hasText: 'EMP005' }).getByRole('button', { name: 'แก้ไข / สิทธิ' }).click();
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last().click();
  await app.settle();
  const emp5 = (await app.state()).DB.emp.find((e: any) => e.code === 'EMP005');
  expect(emp5.perms.stock.edit).toBe(false);
  expect(Object.values(emp5.perms.apv).some(Boolean)).toBe(false);
  await signOut(page);

  // 1. no "stock.edit"
  await app.login('092-111-2233', '55555555');
  await newSale(page);
  await expect(page.getByText('รายการใหม่ · ใช้เฉพาะใบนี้ ไม่เข้าสต๊อก').filter({ visible: true })).toBeVisible();
  expect(await page.getByRole('button', { name: 'บันทึกเข้าสต๊อก' }).filter({ visible: true }).count(), 'not offered').toBe(0);
  expect(await page.getByRole('button', { name: 'เปลี่ยน', exact: true }).filter({ visible: true }).count(), 'no way to change it').toBe(0);
  let newRow = page.getByRole('row').filter({ has: page.locator('input.dg-name') }).filter({ visible: true });
  await newRow.getByRole('spinbutton').last().fill('300');
  await newRow.getByRole('spinbutton').last().press('Tab');
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true })).toBeVisible();
  await app.settle();
  let db = await app.serverDB();
  const sale = db.stockCuts.slice(-1)[0];
  expect(sale.items.map((i: any) => [i.name, i.dgSave, i.stockId || ''])).toContainEqual([NEW_NAME, 'once', '']);
  expect(sale.lines.map((l: any) => l.code)).toEqual(['BR-001']);
  expect(db.stock.filter((s: any) => s.name === NEW_NAME).length, 'an account without the right to add items does not add one by selling').toBe(0);
  await page.getByRole('button', { name: 'กลับไปยังหน้าค้นหาเอกสาร' }).click();
  await signOut(page);

  // the owner gives the front desk "07 · ทะเบียนอะไหล่ · เพิ่ม" (= stock.edit; still no approval right)
  await app.loginAsOwner();
  await page.getByRole('button', { name: '09 งานบุคคล' }).click();
  await page.getByRole('row').filter({ hasText: 'EMP005' }).getByRole('button', { name: 'แก้ไข / สิทธิ' }).click();
  const view = page.getByRole('checkbox', { name: '07 · ทะเบียนอะไหล่ · เข้าดู' });
  if (!(await view.isChecked())) await view.check();
  await page.getByRole('checkbox', { name: '07 · ทะเบียนอะไหล่ · เพิ่ม' }).check();
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last().click();
  await app.settle();
  expect((await app.state()).DB.emp.find((e: any) => e.code === 'EMP005').perms.stock.edit).toBe(true);
  await signOut(page);

  // 2. "บันทึกเข้าสต๊อก" is offered; the sale would take the new item negative: refused as in S160
  await app.login('092-111-2233', '55555555');
  const before = await app.serverDB();
  await newSale(page);
  await page.getByRole('button', { name: 'บันทึกเข้าสต๊อก' }).filter({ visible: true }).click();
  newRow = page.getByRole('row').filter({ has: page.locator('input.dg-name') }).filter({ visible: true });
  await newRow.getByRole('spinbutton').last().fill('300');
  await newRow.getByRole('spinbutton').last().press('Tab');
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByText('กรุณารับเข้าสินค้าก่อน — อะไหล่ 1 รายการมีไม่พอ · อนุญาตให้ติดลบได้เฉพาะเจ้าของหรือผู้มีสิทธิ์อนุมัติ', { exact: false }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'สต๊อกไม่พอ' })).toBeHidden();
  // nothing left behind: no item in the register (here and on the server), the line is as it was
  expect((await app.state()).DB.stock.filter((s: any) => s.name === NEW_NAME).length).toBe(0);
  await expect(page.getByText('รายการใหม่ · จะบันทึกเข้าสต๊อกเมื่อบันทึกเอกสาร').filter({ visible: true })).toBeVisible();
  await page.waitForTimeout(1500);
  await app.settle();
  db = await app.serverDB();
  console.log('S488 refused', JSON.stringify({ toast: await page.locator('#toast').textContent(), cuts: [before.stockCuts.length, db.stockCuts.length] }));
  expect(db.stockCuts.length).toBe(before.stockCuts.length);
  expect(db.stock.filter((s: any) => s.name === NEW_NAME).length).toBe(0);
  expect(db.stock.length).toBe(before.stock.length);
});
