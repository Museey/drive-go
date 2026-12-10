import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';


// Replaces S160 in the new system (tests/intentional-changes.json; owner 2026-12-04 round 10, TEAM-CHANGES.md 5.5 item 51 (NEGWARN): the not-enough-stock question's buttons are "กรุณารับเข้าสินค้าก่อน" / "อนุญาตให้ติดลบ" and the refusal starts with "กรุณารับเข้าสินค้าก่อน" (wording only); owner 2026-12-05 "ทำทาง ก"):
// the not-enough-stock question of 4.1 keeps its rule (only the owner or an approver may cut below zero) with new wording:
// the button is "อนุญาตให้ติดลบ" (was "ตัดสต็อก (ยอมติดลบ)") and the refusal reads "กรุณารับเข้าสินค้าก่อน — อะไหล่ 1 รายการมีไม่พอ · อนุญาตให้ติดลบได้เฉพาะเจ้าของหรือผู้มีสิทธิ์อนุมัติเอกสาร". Every other step and expectation is S160's.
// New behaviour (task 3.6, decision R9-ข = จ, owner's answer 2026-10-25 "ใช้สิทธิ์อนุมัติที่มีอยู่"):
// selling more than is in stock ("ตัดสต็อก (ยอมติดลบ)") takes the owner or a staff member with
// at least one approval right. The front desk (EMP005, no approval right) is refused and nothing
// is saved; the head technician (EMP001, approves quotations only) may. What was sold short is
// costed at the register cost until goods arrive, then the bill takes the new lot's cost (R9-ก,
// as the legacy app does), and the register cost becomes the average cost of what is left (F4).
// Neither employee sees costs (task 3.9: the server sends them none and works out the costs of their saves), so
// what they did is read from the server.
async function sellBrakePads(page: Page, qty: string) {
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  const custBox = page.getByPlaceholder('พิมพ์ชื่อลูกค้า / เบอร์โทร / ทะเบียน').filter({ visible: true });
  await custBox.fill('วิภา');
  await custBox.locator('..').getByText('วิภา ศรีสมบูรณ์').click();
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).fill('BR-001');
  await page.getByRole('option', { name: /BR-001/ }).click();
  const row = page.getByRole('row').filter({ hasText: 'BR-001' }).filter({ has: page.getByRole('spinbutton') });
  await row.getByRole('spinbutton').nth(1).fill(qty);
  await row.getByRole('spinbutton').nth(1).press('Tab');
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
}
async function signOut(page: Page) {
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).first().click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
}
const brakePads = (db: any) => db.stock.find((s: any) => s.code === 'BR-001');

test('S523 ระบบใหม่ (S160 · ข้อความสต๊อกไม่พอแบบใหม่): ขายเกินของที่มี (ยอมติดลบ) ได้เฉพาะเจ้าของหรือผู้มีสิทธิ์อนุมัติเอกสาร ต้นทุนชั่วคราวแก้เมื่อของเข้า', async ({ app, page }) => {
  await app.loginAsOwner();

  // The owner gives the front desk (no approval right) and the head technician (approves quotations) a login.
  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  for (const [code, pass] of [['EMP005', '55555555'], ['EMP001', '11111111']]) {
    const staff = page.getByRole('row').filter({ hasText: code });
    await staff.getByRole('button', { name: '+ ออกบัญชี (ตั้งรหัสผ่าน)' }).click();
    await page.locator('input:focus').waitFor();
    await page.keyboard.type(pass);
    await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).click();
    await expect(staff).toContainText('ใช้งานได้');
  }
  // The front desk's table of rights lets them open 04.1 and cut stock, but the fixture's older
  // rights do not let them pick products (sub.rcptRetail); saving their form as it is brings them in line.
  await page.getByRole('button', { name: '09 งานบุคคล' }).click();
  await page.getByRole('row').filter({ hasText: 'EMP005' }).getByRole('button', { name: 'แก้ไข / สิทธิ' }).click();
  await expect(page.getByRole('checkbox', { name: '04.1 · ตัดสต็อกสินค้า · เข้าดู' })).toBeChecked();
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last().click();
  await app.settle();
  const emp5 = (await app.state()).DB.emp.find((e: any) => e.code === 'EMP005');
  expect(emp5.perms.sub.rcptRetail).toBe(true);
  expect(Object.values(emp5.perms.apv).some(Boolean)).toBe(false);
  await signOut(page);

  // The front desk sells 25 brake pads; 19 are in stock: refused, nothing is cut or saved.
  await app.login('092-111-2233', '55555555');
  const start = await app.serverDB();
  expect(brakePads(start)).toMatchObject({ qty: 19, cost: 850 });
  await sellBrakePads(page, '25');
  await expect(page.getByText('กรุณารับเข้าสินค้าก่อน — อะไหล่ 1 รายการมีไม่พอ · อนุญาตให้ติดลบได้เฉพาะเจ้าของหรือผู้มีสิทธิ์อนุมัติเอกสาร', { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'สต๊อกไม่พอ' })).toBeHidden();
  const refused = await app.serverDB();
  expect(refused.stockCuts.length).toBe(start.stockCuts.length);
  expect(brakePads(refused).qty).toBe(19);
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await signOut(page);

  // The head technician holds an approval right: asked, and may go negative.
  await app.login('081-555-1234', '11111111');
  await sellBrakePads(page, '25');
  await expect(page.getByRole('heading', { name: 'สต๊อกไม่พอ' })).toBeVisible();
  await page.getByRole('button', { name: 'อนุญาตให้ติดลบ' }).click();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true })).toBeVisible();
  const sold = await app.serverDB();
  const sale = sold.stockCuts.find((c: any) => !start.stockCuts.some((b: any) => b.id === c.id));
  expect(sale).toMatchObject({ no: 'MA-SA261000015', sellerName: 'ศักดิ์ชัย มั่นคง (หัวหน้าช่าง)' });
  expect(brakePads(sold)).toMatchObject({ qty: -6, cost: 850 });
  const allocs = (db: any) => db.fifo.allocs.filter((a: any) => a.refNo === 'MA-SA261000015')
    .map((a: any) => ({ qty: a.qty - a.back, cost: a.cost, pending: a.pending }));
  // 19 from the lot at 850, 6 sold short at the register cost for now.
  expect(allocs(sold)).toEqual([{ qty: 19, cost: 850, pending: false }, { qty: 6, cost: 850, pending: true }]);
  await page.getByRole('button', { name: 'กลับไปยังหน้าค้นหาเอกสาร' }).click();
  await signOut(page);

  // Goods arrive: 10 at 870. The six sold short take the new lot's cost; 4 are left at 870.
  await app.loginAsOwner();
  await page.getByText('รายจ่าย / ซื้อสินค้า', { exact: true }).click();
  await page.getByRole('button', { name: '+ สร้างใบรับสินค้าใหม่' }).click();
  await page.getByPlaceholder('— เลือกผู้ขาย · พิมพ์ค้นหาได้ —').filter({ visible: true }).click();
  await page.keyboard.type('ไทยพาร์ท');
  await page.getByText('หจก. ไทยพาร์ท ซัพพลาย', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).click();
  await page.keyboard.type('BR-001');
  await page.getByRole('option', { name: /^BR-001(?!\d)/ }).filter({ visible: true }).click();
  const grLine = page.getByRole('row').filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  await grLine.getByRole('spinbutton').nth(0).fill('10');
  await grLine.getByRole('spinbutton').nth(1).fill('870');
  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
  await page.getByRole('button', { name: 'ตกลง' }).click();
  await app.settle();
  const received = (await app.state()).DB;
  expect(allocs(received)).toEqual([{ qty: 19, cost: 850, pending: false }, { qty: 6, cost: 870, pending: false }]);
  expect(brakePads(received)).toMatchObject({ qty: 4, cost: 870 });
});
