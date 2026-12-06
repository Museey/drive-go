import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

test.use({ dataset: 'franchise-trial' });

// New behaviour (owner 2026-12-05 "แก้แบบ ก", TEAM-CHANGES.md 5.24 item 10, block COSTLOT v1): a cost typed into the
// product's form after the product already has its opening quantity becomes the cost of its opening lot too.
// Before, the lot kept cost 0: HQ shipped at cost 0 while the branch received at the cost typed, and HQ's register
// cost went back to 0 after the shipment.
async function signOut(page: Page) {
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
}

test('S564 ระบบใหม่: HQ เพิ่มสินค้าพร้อมยอดแต่ยังไม่มีทุน จัดส่งไม่ได้ ใส่ทุนในฟอร์มสินค้าทีหลังแล้วล็อตยอดยกมาใช้ทุนนั้น จัดส่งตัดที่ทุนเดียวกับที่สาขารับ ทุนในทะเบียน HQ ไม่กลับเป็น 0', async ({ app, page }) => {
  test.slow();
  // HQ's register (menu 07): 50 plugs, cost not known yet.
  await app.loginAsOwner();
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '+ เพิ่มสินค้า' }).click();
  await page.getByRole('button', { name: '+ เพิ่มอะไหล่' }).filter({ visible: true }).click();
  await page.getByLabel('รหัสสินค้าของอู่ *').filter({ visible: true }).fill('EV-150');
  await page.getByLabel('ชื่อสินค้า *').filter({ visible: true }).fill('หัวชาร์จ EV Type 2');
  await page.getByLabel('ปริมาณคงคลัง').filter({ visible: true }).fill('50');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await expect.poll(async () => ((await app.state()) as any).DB.stock.length).toBe(1);
  await app.settle();
  await signOut(page);

  // B001 asks for 5.
  await app.login('b001', '1234');
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  await page.getByRole('button', { name: '+ เพิ่มบรรทัดเอง' }).click();
  const line = page.getByRole('table').filter({ hasText: 'จำนวนขอเบิก' }).getByRole('row').nth(1);
  const code = line.getByRole('combobox');
  await code.fill('EV-150'); await code.press('Tab');
  const name = line.getByRole('textbox').first();
  await name.fill('หัวชาร์จ EV Type 2'); await name.press('Tab');
  const qty = line.getByRole('spinbutton');
  await qty.fill('5'); await qty.press('Tab');
  await page.getByRole('button', { name: '📨 ส่งใบขอเบิกไป HQ' }).click();
  const myReq = page.getByRole('row').filter({ hasText: 'REQ-6910-0001' });
  await expect(myReq).toContainText('รอ HQ อนุมัติ');
  await signOut(page);

  // HQ cannot ship before the product has a cost.
  await app.login('hq', '1234');
  await page.getByRole('button', { name: /📦 ใบขอเบิกจากสาขา/ }).click();
  const hqReq = page.getByRole('row').filter({ hasText: 'REQ-6910-0001' });
  const ship = async () => {
    await hqReq.getByRole('button', { name: 'ตรวจ / อนุมัติ' }).click();
    await page.getByRole('button', { name: '✔ อนุมัติและจัดส่ง (ตัดคลัง HQ)' }).click();
  };
  await ship();
  await expect(page.getByText('สินค้า 1 รายการยังไม่มีทุนต่อหน่วย (EV-150) — ใส่ทุนที่ทะเบียนสินค้าของ HQ (เมนู 07) ก่อนจัดส่ง', { exact: true })).toBeAttached();
  await page.getByRole('button', { name: '✕ ปิด' }).click();
  await expect(hqReq).toContainText('รอ HQ อนุมัติ');

  // 800.00 each, typed into the product's form: the opening lot takes it.
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  await page.getByText('EV-150', { exact: true }).filter({ visible: true }).first().click();
  await page.getByRole('spinbutton', { name: 'ราคาซื้อ (ต้นทุน)' }).filter({ visible: true }).fill('800');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await expect.poll(async () => ((await app.state()) as any).DB.stock[0].cost).toBe(800);
  await app.settle();
  const priced = (await app.state()) as any;
  expect(priced.DB.fifo.lots.map((l: any) => ({ src: l.src, qty: l.qty, left: l.left, cost: l.cost }))).toEqual([{ src: 'open', qty: 50, left: 50, cost: 800 }]);

  // Shipped: HQ's stock is cut at 800, the line carries 800, HQ's register cost stays 800.
  await page.getByRole('button', { name: /HQ ศูนย์กลางแฟรนไชส์/ }).click();
  await page.getByRole('button', { name: /📦 ใบขอเบิกจากสาขา/ }).click();
  await ship();
  await expect(hqReq).toContainText('HQ จัดส่งแล้ว — รอสาขายืนยันรับ');
  await app.settle();
  const hq = (await app.state()) as any;
  expect(hq.FR.reqs.find((r: any) => r.no === 'REQ-6910-0001')).toMatchObject({ status: 'shipped', items: [{ code: 'EV-150', qty: 5, apQty: 5, cost: 800 }] });
  expect(hq.DB.stock[0]).toMatchObject({ code: 'EV-150', qty: 45, cost: 800 });
  expect(hq.DB.fifo.allocs.map((a: any) => ({ qty: a.qty, cost: a.cost, refNo: a.refNo }))).toEqual([{ qty: 5, cost: 800, refNo: 'REQ-6910-0001' }]);
  expect(hq.DB.fifo.lots.map((l: any) => ({ left: l.left, cost: l.cost }))).toEqual([{ left: 45, cost: 800 }]);
  await signOut(page);

  // B001 receives at the same cost.
  await app.login('b001', '1234');
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  await myReq.getByRole('button', { name: '✔ ยืนยันรับของเข้าสต๊อก' }).click();
  await page.getByRole('button', { name: 'รับของเข้าสต๊อก', exact: true }).click();
  await expect(myReq).toContainText('รับของเข้าสต๊อกแล้ว');
  await app.settle();
  const after = (await app.state()).DB;
  expect(after.stock.find((s: any) => s.code === 'EV-150')).toMatchObject({ qty: 5, cost: 800 });
});
