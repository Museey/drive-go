// TRIAL ONLY (2026-12-01 UI blocks, branch claude/zen-goodall-3gbggz): block 02 creates the new item of a saved sale
// whatever the account's rights (the "สร้างในทะเบียนทันที" button of 06 checks "stock.edit", the save does not).
// The front desk (EMP005, S160) may sell but not add items ("stock.edit" off): what the server holds after their sale.
import { test, expect } from '../support/test';

const NEW_NAME = 'น้ำยาทดลองหน้าร้าน';

test('S905 ทดลอง: พนักงานหน้าร้าน (ไม่มีสิทธิ์เพิ่มสินค้า) ขายรายการใหม่แบบบันทึกเข้าสต๊อก สินค้าใหม่ถูกสร้างหรือไม่', async ({ app, page }) => {
  test.skip(process.env.TARGET !== 'new', 'trial blocks are only in the new system');
  test.setTimeout(240_000);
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
  console.log('S905 EMP005 stock rights', JSON.stringify(emp5.perms.stock), 'sale', emp5.perms.sub?.rcptRetail);
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).first().click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
  await app.login('092-111-2233', '55555555');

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
  // fixed 2026-12-01: no "stock.edit" → no "บันทึกเข้าสต๊อก"; the new line is for this sale only
  await expect(page.getByText('รายการใหม่ · ใช้เฉพาะใบนี้ ไม่เข้าสต๊อก').filter({ visible: true })).toBeVisible();
  expect(await page.getByRole('button', { name: 'บันทึกเข้าสต๊อก' }).filter({ visible: true }).count(), 'not offered').toBe(0);
  expect(await page.getByRole('button', { name: 'เปลี่ยน', exact: true }).filter({ visible: true }).count(), 'no way to change it').toBe(0);
  const newRow = page.getByRole('row').filter({ has: page.locator('input.dg-name') }).filter({ visible: true });
  await newRow.getByRole('spinbutton').last().fill('300');
  await newRow.getByRole('spinbutton').last().press('Tab');
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await page.waitForTimeout(1500);
  const ask = (await page.locator('#mAsk.on').count()) ? await page.locator('#mAsk').innerText() : '';
  await app.settle();
  const db = await app.serverDB();
  const made = db.stock.filter((s: any) => s.name === NEW_NAME);
  const sale = db.stockCuts.slice(-1)[0];
  expect(sale.items.map((i: any) => [i.name, i.dgSave])).toContainEqual([NEW_NAME, 'once']);
  console.log('S905 after front desk save', JSON.stringify({ ask, toast: await page.locator('#toast').textContent(), made: made.map((s: any) => [s.code, s.qty, s.pb]),
    sale: db.stockCuts.slice(-1)[0]?.no }));
  expect(made.length, 'an account without the right to add items does not add one by selling').toBe(0);
});
