import { test, expect } from '../support/test';
import { hqOwnData } from '../support/hq-own-data';
import type { Page } from '@playwright/test';

test.use({ dataset: 'franchise-trial' });

// Has its own goldens since 2026-12-08 (recorded from the new system, owner's decision in docs/NOTES.md): the replaced
// scenario's goldens are no longer read. What follows says what changed on purpose from it.
// Replaces S561 in the new system (owner 2026-12-06, manual defects round 32, item 4): the question shown when HQ's
// stock is not enough opens ON TOP of the request window (it used to open behind it, so HQ had to press ✕ ปิด first).
// HQ answers it with the request window still open. Everything else is S561's:
// replaces S114 in the new system (tests/intentional-changes.json; owner 2026-12-05 rounds 20-21, TEAM-CHANGES.md 5.16
// HQSTOCK v1; owner 2026-12-05 "เขียนเลย"): the central stock is HQ's own stock register (menu 07). The table at the
// franchise centre is read-only (no import, no boxes to type in), so HQ adds its two products in menu 07 with their
// quantity and cost (EN-501 320 at 100, OI-801 20 at 1,000) instead of importing the first branch's register.
// Shipping cuts HQ's real stock (a stock move per line, FIFO) and keeps the shipment's value in HQ's own data.

async function signOut(page: Page) {
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
}

// The question is on top of the request window: the point at the middle of its button belongs to the pop-up.
async function onTop(page: Page, button: string) {
  const b = page.getByRole('button', { name: button, exact: true }).filter({ visible: true });
  await expect(b).toBeVisible();
  expect(await b.evaluate((el: HTMLElement) => {
    const r = el.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!top && !!top.closest('#mAsk');
  }), `the pop-up with "${button}" is on top of the request window`).toBe(true);
}

test('S573 ระบบใหม่ (S561 · คำถามของไม่พออยู่บนหน้าต่างใบขอเบิก): สาขาขอเบิกอะไหล่จาก HQ (ข้อมูลของ HQ เอง) HQ ลดจำนวนอนุมัติและจัดส่งเท่าที่คลังมี สาขายืนยันรับของเข้าสต๊อก', async ({ app, page, golden }) => {
  test.slow();
  await app.open();
  await app.login('b001', '1234');
  await golden.step('หัวหน้าสาขา B001 เข้าสู่ระบบ');

  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  await golden.step('เปิดแท็บเบิกสินค้าจาก HQ');
  const before = await app.state();

  await page.getByRole('button', { name: '+ เพิ่มบรรทัดเอง' }).click();
  await page.getByRole('button', { name: '+ เพิ่มบรรทัดเอง' }).click();
  // Draft lines: product code (with a suggestion list), name, unit, quantity — no labels.
  const lines = page.getByRole('table').filter({ hasText: 'จำนวนขอเบิก' }).getByRole('row');
  const fillLine = async (n: number, code: string, qty: string) => {
    const code_ = lines.nth(n).getByRole('combobox');
    await code_.fill(code); await code_.press('Tab');
    const qty_ = lines.nth(n).getByRole('spinbutton');
    await qty_.fill(qty); await qty_.press('Tab');
  };
  await fillLine(1, 'EN-501', '60');
  await fillLine(2, 'OI-801', '30');
  await expect(lines.nth(1).getByRole('textbox').first()).toHaveValue('กรองน้ำมันเครื่อง Toyota');
  await page.getByLabel('หมายเหตุถึง HQ (ถ้ามี)').fill('ขอด่วนภายในสัปดาห์นี้');
  await golden.step('กรอกใบขอเบิก 2 รายการ');
  await golden.screen('branch-draft');

  await page.getByRole('button', { name: '📨 ส่งใบขอเบิกไป HQ' }).click();
  const myReq = page.getByRole('row').filter({ hasText: 'REQ-6910-0001' });
  await expect(myReq).toContainText('รอ HQ อนุมัติ');
  await golden.step('ส่งใบขอเบิกไป HQ แล้ว');
  await golden.stateChange('submit', before);

  await signOut(page);
  await app.login('hq', '1234');
  await golden.step('HQ เข้าสู่ระบบ เห็นใบขอเบิกรออนุมัติ 1 ใบ');

  // HQ's central stock is its own register (menu 07): two products with their quantity and cost.
  await page.getByRole('button', { name: '🏭 คลังกลาง HQ (Min-Max)' }).click();
  await expect(page.getByText('คลังกลางยังว่าง — เพิ่มสินค้าและรับสินค้าเข้าที่เมนู 07 ของ HQ').filter({ visible: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '⇪ นำเข้ารายการจากทะเบียนสาขาที่เปิดอยู่' }).filter({ visible: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'เปิดทะเบียนสินค้าของ HQ (เมนู 07)' }).click();
  for (const [code, name, cost, qty] of [['EN-501', 'กรองน้ำมันเครื่อง Toyota', '100', '320'], ['OI-801', 'น้ำมันเครื่องดีเซล 5W-30 (6 ลิตร)', '1000', '20']]) {
    await page.getByRole('tab', { name: '+ เพิ่มสินค้า' }).click();
    await page.getByRole('button', { name: '+ เพิ่มอะไหล่' }).filter({ visible: true }).click();
    await page.getByLabel('รหัสสินค้าของอู่ *').filter({ visible: true }).fill(code);
    await page.getByLabel('ชื่อสินค้า *').filter({ visible: true }).fill(name);
    await page.getByLabel('ราคาซื้อ (ต้นทุน)').filter({ visible: true }).fill(cost);
    await page.getByLabel('ปริมาณคงคลัง').filter({ visible: true }).fill(qty);
    await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
    await expect.poll(async () => ((await app.state()) as any).DB.stock.some((s: any) => s.code === code)).toBe(true);
  }
  await page.getByRole('button', { name: /HQ ศูนย์กลางแฟรนไชส์/ }).click();
  await page.getByRole('button', { name: '🏭 คลังกลาง HQ (Min-Max)' }).click();
  const central = page.locator('#frHqStockTbl');
  // read-only copy of HQ's register: quantity and cost of the two products, nothing to type in
  await expect(central.getByRole('row').filter({ hasText: 'OI-801' }).getByRole('spinbutton').first()).toHaveValue('20');
  await expect(central.getByRole('spinbutton', { name: 'ทุนต่อหน่วย OI-801' })).toHaveValue('1000');
  await expect(central.getByRole('spinbutton', { name: 'ทุนต่อหน่วย EN-501' })).toHaveValue('100');
  for (const box of await central.getByRole('spinbutton').all()) await expect(box).toBeDisabled();
  await golden.step('HQ ตั้งคลังกลาง น้ำมันเครื่อง OI-801 เหลือ 20');
  const beforeShip = await app.state();

  await page.getByRole('button', { name: /📦 ใบขอเบิกจากสาขา/ }).click();
  const hqReq = page.getByRole('row').filter({ hasText: 'REQ-6910-0001' });
  await expect(hqReq).toContainText('B001 · สาขาหลัก รังสิต');
  await golden.step('HQ เปิดรายการใบขอเบิกจากสาขา');
  await hqOwnData(page);   // HQ's own name, badge and bell (decision Q3)
  await golden.screen('hq-request-list');

  await hqReq.getByRole('button', { name: 'ตรวจ / อนุมัติ' }).click();
  // The request window is not a recognised pop-up for the flow referee, so check its title here.
  await expect(page.getByText('ใบขอเบิก REQ-6910-0001 — B001 · สาขาหลัก รังสิต')).toBeVisible();
  const enApprove = page.getByRole('row').filter({ hasText: 'EN-501' }).filter({ visible: true }).getByRole('spinbutton');
  await enApprove.fill('40'); await enApprove.press('Tab');
  await golden.step('HQ แก้จำนวนอนุมัติ EN-501 จาก 60 เป็น 40');
  await hqOwnData(page);   // HQ's own name, badge and bell (decision Q3)
  await golden.screen('hq-request-detail');

  await page.getByRole('button', { name: '✔ อนุมัติและจัดส่ง (ตัดคลัง HQ)' }).click();
  await golden.step('กดอนุมัติและจัดส่ง ป๊อปอัพเตือนของไม่พอเปิดอยู่บนหน้าต่างใบขอเบิก');
  await onTop(page, 'จัดส่งเท่าที่มี');
  await expect(page.getByText('OI-801 — คงเหลือ 20 / ขอ 30', { exact: false })).toBeVisible();
  await expect(page.getByText('ใบขอเบิก REQ-6910-0001 — B001 · สาขาหลัก รังสิต')).toBeVisible();
  // The question word for word:
  // its title, the one product that is short (EN-501 has enough for the 40 approved), and its two buttons.
  await expect(page.getByRole('heading', { name: 'คลัง HQ ไม่พอจ่ายบางรายการ', exact: true })).toBeVisible();
  await expect(page.getByText('OI-801 — คงเหลือ 20 / ขอ 30 — ยืนยันจัดส่งเท่าที่มี? ระบบจะปรับยอดอนุมัติลงให้เท่าที่จ่ายได้จริง (ไม่ตัดคลังติดลบ)', { exact: true })).toBeVisible();
  await expect(page.locator('#mAsk').getByRole('button', { name: 'ยกเลิก', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'จัดส่งเท่าที่มี', exact: true }).click();
  await expect(page.getByText('🚚 จัดส่งใบเบิก REQ-6910-0001 แล้ว — รอสาขากดยืนยันรับของเข้าสต๊อก', { exact: true })).toBeVisible();
  await expect(hqReq).toContainText('HQ จัดส่งแล้ว — รอสาขายืนยันรับ');
  // the question and the request window are both closed
  await expect(page.getByRole('heading', { name: 'คลัง HQ ไม่พอจ่ายบางรายการ', exact: true })).toBeHidden();
  await expect(page.getByText('ใบขอเบิก REQ-6910-0001 — B001 · สาขาหลัก รังสิต')).toBeHidden();
  await golden.step('HQ จัดส่งเท่าที่มี');
  // The lines carry HQ's unit costs (and the request says so). HQSTOCK v1: shipping cuts HQ's real stock (a move and a FIFO
  // allocation per line, naming the request) and keeps the shipment's value in HQ's own data; B001 is a branch of the
  // company, so it gets the goods at HQ's cost.
  await golden.stateChange('ship', beforeShip);

  await signOut(page);
  await app.login('b001', '1234');
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  await expect(myReq).toContainText('HQ จัดส่งแล้ว — รอสาขายืนยันรับ');
  await golden.step('สาขา B001 เห็นใบเบิกที่ HQ จัดส่งแล้ว');
  const beforeReceive = await app.state();

  await myReq.getByRole('button', { name: '✔ ยืนยันรับของเข้าสต๊อก' }).click();
  await golden.step('กดยืนยันรับของ');
  await page.getByRole('button', { name: 'รับของเข้าสต๊อก', exact: true }).click();
  await expect(myReq).toContainText('รับของเข้าสต๊อกแล้ว');
  await golden.step('รับของเข้าสต๊อกสาขาแล้ว');
  await golden.screen('branch-received');
  // The lots take HQ's costs (accountant review 4.2) and so does the register (B001 had none of either left).
  await golden.stateChange('receive', beforeReceive);
});
