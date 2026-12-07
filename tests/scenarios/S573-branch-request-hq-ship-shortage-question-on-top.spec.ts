import { test, expect } from '../support/test';
import { legacyGolden, legacyStateChange } from '../support/legacy-golden';
import { hqOwnData } from '../support/hq-own-data';
import type { Page } from '@playwright/test';

test.use({ dataset: 'franchise-trial' });

// Replaces S561 in the new system (owner 2026-12-06, manual defects round 32, item 4): the question shown when HQ's
// stock is not enough opens ON TOP of the request window (it used to open behind it, so HQ had to press ✕ ปิด first).
// HQ answers it with the request window still open. Everything else is S561's:
// replaces S114 in the new system (tests/intentional-changes.json; owner 2026-12-05 rounds 20-21, TEAM-CHANGES.md 5.16
// HQSTOCK v1; owner 2026-12-05 "เขียนเลย"): the central stock is HQ's own stock register (menu 07). The table at the
// franchise centre is read-only (no import, no boxes to type in), so HQ adds its two products in menu 07 with their
// quantity and cost (EN-501 320 at 100, OI-801 20 at 1,000) instead of importing the first branch's register.
// Shipping cuts HQ's real stock (a stock move per line, FIFO) and keeps the shipment's value in HQ's own data.
// The steps before and after are S114's (S92's flow); the data changes of shipping are checked here.
const S92 = 'S92-branch-request-hq-ship-receive.spec.ts';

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

test('S573 ระบบใหม่ (S561 · คำถามของไม่พออยู่บนหน้าต่างใบขอเบิก): สาขาขอเบิกอะไหล่จาก HQ (ข้อมูลของ HQ เอง) HQ ลดจำนวนอนุมัติและจัดส่งเท่าที่คลังมี สาขายืนยันรับของเข้าสต๊อก', async ({ app, page }, testInfo) => {
  test.slow();
  // nothing is imported any more: S92's step at the central stock is compared without its import message
  const golden = legacyGolden(S92, { app, page, testInfo }, { numbers: [["\"messages\": [\n      \"นำเข้า 52 รายการจากทะเบียนสาขา — ตั้งยอดคงคลังตั้งต้นของ HQ ให้แล้ว\"\n    ]","\"messages\": []"],["\"messages\": [\r\n      \"นำเข้า 52 รายการจากทะเบียนสาขา — ตั้งยอดคงคลังตั้งต้นของ HQ ให้แล้ว\"\r\n    ]","\"messages\": []"]] });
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
  await app.settle();
  await app.signature();
  await golden.step('HQ ตั้งคลังกลาง น้ำมันเครื่อง OI-801 เหลือ 20');
  const beforeShip = await app.state();

  await page.getByRole('button', { name: /📦 ใบขอเบิกจากสาขา/ }).click();
  const hqReq = page.getByRole('row').filter({ hasText: 'REQ-6910-0001' });
  await expect(hqReq).toContainText('B001 · สาขาหลัก รังสิต');
  await golden.step('HQ เปิดรายการใบขอเบิกจากสาขา');
  await golden.screen('hq-request-list', { mask: await hqOwnData(page) });

  await hqReq.getByRole('button', { name: 'ตรวจ / อนุมัติ' }).click();
  // The request window is not a recognised pop-up for the flow referee, so check its title here.
  await expect(page.getByText('ใบขอเบิก REQ-6910-0001 — B001 · สาขาหลัก รังสิต')).toBeVisible();
  const enApprove = page.getByRole('row').filter({ hasText: 'EN-501' }).filter({ visible: true }).getByRole('spinbutton');
  await enApprove.fill('40'); await enApprove.press('Tab');
  await golden.step('HQ แก้จำนวนอนุมัติ EN-501 จาก 60 เป็น 40');
  await golden.screen('hq-request-detail', { mask: await hqOwnData(page) });

  await page.getByRole('button', { name: '✔ อนุมัติและจัดส่ง (ตัดคลัง HQ)' }).click();
  await golden.step('กดอนุมัติและจัดส่ง ป๊อปอัพเตือนของไม่พอเปิดอยู่ใต้หน้าต่างใบขอเบิก');
  // S92's two pictures of this step show the warning behind the request window, then the window closed: not compared.
  await onTop(page, 'จัดส่งเท่าที่มี');
  await expect(page.getByText('OI-801 — คงเหลือ 20 / ขอ 30', { exact: false })).toBeVisible();
  await expect(page.getByText('ใบขอเบิก REQ-6910-0001 — B001 · สาขาหลัก รังสิต')).toBeVisible();
  // 2026-12-07: the two pictures of this step are not compared any more, so the question is checked word for word:
  // its title, the one product that is short (EN-501 has enough for the 40 approved), and its two buttons.
  await expect(page.getByRole('heading', { name: 'คลัง HQ ไม่พอจ่ายบางรายการ', exact: true })).toBeVisible();
  await expect(page.getByText('OI-801 — คงเหลือ 20 / ขอ 30 — ยืนยันจัดส่งเท่าที่มี? ระบบจะปรับยอดอนุมัติลงให้เท่าที่จ่ายได้จริง (ไม่ตัดคลังติดลบ)', { exact: true })).toBeVisible();
  await expect(page.locator('#mAsk').getByRole('button', { name: 'ยกเลิก', exact: true })).toBeVisible();
  golden.skip('ปิดหน้าต่างใบขอเบิก เห็นป๊อปอัพคลัง HQ ไม่พอ');   // the request window is not closed first any more

  await page.getByRole('button', { name: 'จัดส่งเท่าที่มี', exact: true }).click();
  await expect(page.getByText('🚚 จัดส่งใบเบิก REQ-6910-0001 แล้ว — รอสาขากดยืนยันรับของเข้าสต๊อก', { exact: true })).toBeVisible();
  await expect(hqReq).toContainText('HQ จัดส่งแล้ว — รอสาขายืนยันรับ');
  // the question and the request window are both closed
  await expect(page.getByRole('heading', { name: 'คลัง HQ ไม่พอจ่ายบางรายการ', exact: true })).toBeHidden();
  await expect(page.getByText('ใบขอเบิก REQ-6910-0001 — B001 · สาขาหลัก รังสิต')).toBeHidden();
  await golden.step('HQ จัดส่งเท่าที่มี');
  // S92's change, but the lines carry HQ's unit costs (and the request says so).
  const shipped = JSON.parse(legacyStateChange(S92, 'ship'));
  const items = shipped['FR.reqs[REQ-6910-0001].items'];
  items.added[0].cost = 100;
  items.added[1].cost = 1000;
  // HQSTOCK v1: shipping cuts HQ's real stock (a move and a FIFO allocation per line, naming the request) and keeps
  // the shipment's value in HQ's own data; B001 is a branch of the company, so it gets the goods at HQ's cost.
  const out = (code: string, n: number, qty: number) => ({ br: '@DB.branches[MA]', cost: 0, date: '2026-10-13', id: `@DB.moves[#${n}]`, qty: -qty,
    ref: 'จัดส่งให้สาขา B001 (ใบเบิกแฟรนไชส์)', refNo: 'REQ-6910-0001', stockId: `@DB.stock[${code}]`, type: 'out', vendorId: '' });
  const alloc = (code: string, n: number, qty: number, cost: number) => ({ back: 0, br: '@DB.branches[MA]', cost, date: '2026-10-13', id: `@DB.fifo.allocs[#${n}]`,
    lotId: `@DB.fifo.lots[#${n}]`, pending: false, qty, ref: 'จัดส่งให้สาขา B001 (ใบเบิกแฟรนไชส์)', refNo: 'REQ-6910-0001', seq: expect.any(Number), stockId: `@DB.stock[${code}]` });
  await golden.stateChange('ship', beforeShip, { 'FR.reqs[REQ-6910-0001].items': items, 'FR.reqs[REQ-6910-0001].costed': [null, true],
    'FR.reqs[REQ-6910-0001].hqCut': [null, true], 'FR.reqs[REQ-6910-0001].kind': [null, 'own'],
    'DB.stock[EN-501].qty': [320, 280], 'DB.stock[OI-801].qty': [20, 0],
    'DB.fifo.lots[#0].left': [320, 280], 'DB.fifo.lots[#1].left': [20, 0],
    'DB.moves': { added: [out('EN-501', 2, 40), out('OI-801', 3, 20)] },
    'DB.fifo.allocs': { added: [alloc('EN-501', 0, 40, 100), alloc('OI-801', 1, 20, 1000)] },
    'DB.dgHqShip': [null, { 'REQ-6910-0001': { branchId: '@FR.branches[B001]', date: '2026-10-13', kind: 'own', markup: 0,
      items: [{ code: 'EN-501', hqCost: 100, price: 100, qty: 40 }, { code: 'OI-801', hqCost: 1000, price: 1000, qty: 20 }] } }] });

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
  const legacy = JSON.parse(legacyStateChange(S92, 'receive'));
  const moves = legacy['DB.moves'];
  moves.added[0].cost = 100;
  moves.added[1].cost = 1000;
  // The lots take HQ's costs (accountant review 4.2) and so does the register (B001 had none of either left).
  const lots = legacy['DB.fifo.lots'];
  lots.added[0].cost = 100;
  lots.added[1].cost = 1000;
  // the lots' running number goes on from HQ's own lots and allocations made in this browser
  lots.added[0].seq = lots.added[1].seq = expect.any(Number);
  await golden.stateChange('receive', beforeReceive, { 'DB.moves': moves, 'DB.fifo.lots': lots,
    'DB.stock[EN-501].cost': [95, 100], 'DB.stock[OI-801].cost': [980, 1000] });
  golden.done();
});
