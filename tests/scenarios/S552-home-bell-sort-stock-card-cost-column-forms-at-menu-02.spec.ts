import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';


// Replaces S453 in the new system (tests/intentional-changes.json; owner 2026-12-04, TEAM-CHANGES.md 5.2 item 37 (FORMS v1): "พิมพ์ฟอร์มเปล่า" stays at menu 02 only, the buttons of the other pages are gone; item 36: one search card, Enter instead of "ค้นหาข้อมูล"; owner 2026-12-05 "ทำทาง ก"):
// this page's "พิมพ์ฟอร์มเปล่า" button is gone (the blank forms are printed from menu 02 only): the scenario checks the button
// is not on the page and leaves that step out; "ค้นหาข้อมูล" presses are Enter in the search box. Every other step and expectation is S453's.
// Replaces S301 in the new system (tests/intentional-changes.json, task 3.6, frontend/CHANGES.md 36): the stock card's
// table "ความเคลื่อนไหวทั้งหมด" has the column "ทุนต่อหน่วย" from FIFO (as S161), so its header row is
// "วันที่ ประเภท อ้างอิง จำนวน ทุนต่อหน่วย" with the columns narrower. That header is checked by its text and left
// out of the picture; every step and the rest of each screen are S301's.
const S301 = 'S301-home-bell-sort-rows-forms-sidebar.spec.ts';

test('S552 ระบบใหม่ (S453 · พิมพ์ฟอร์มเปล่าเหลือที่เมนู 02): หน้าแรก กระดิ่งเอกสารรออนุมัติ เรียงตามหัวคอลัมน์ เปิดใบรับสินค้าและบัตรสินค้า (มีคอลัมน์ทุนต่อหน่วย) พิมพ์แบบฟอร์มเปล่า และพับเมนูข้าง', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S301, { app, page, testInfo });
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  // ---- the bell
  const bell = page.getByTitle('เอกสารรอการอนุมัติ');
  await bell.click();
  const list = page.getByRole('table').filter({ has: page.getByRole('cell', { name: 'แสดงข้อมูล', exact: true }) }).filter({ visible: true });
  const numberHeader = list.getByRole('row').first().getByRole('cell', { name: /^เลขที่เอกสาร/ });
  await expect(list.getByRole('row')).toHaveCount(3);
  await golden.step('กดกระดิ่ง เปิดรายงานเอกสารรอการอนุมัติ');
  const order = async () => (await list.getByRole('row').allInnerTexts()).slice(1).map(t => t.split('\t')[3]?.trim());
  expect(await order()).toEqual(['MA-QT261000002', 'MA-IV261000001']);
  await numberHeader.click();
  expect(await order()).toEqual(['MA-IV261000001', 'MA-QT261000002']);
  await golden.step('กดหัวคอลัมน์เลขที่เอกสาร เรียงน้อยไปมาก');
  await numberHeader.click();
  expect(await order()).toEqual(['MA-QT261000002', 'MA-IV261000001']);
  await golden.step('กดอีกครั้ง เรียงมากไปน้อย');
  await numberHeader.click();
  expect(await order()).toEqual(['MA-QT261000002', 'MA-IV261000001']);
  await golden.step('กดครั้งที่สาม กลับไปเรียงแบบแนะนำ');
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await expect(list).toBeHidden();
  await golden.step('ปิดรายงานด้วยปุ่ม ✕');

  // ---- a goods receipt of this month, from the home page table
  const panel = (title: string) => page.locator('div.panel').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
  await panel('ยอดซื้อสินค้า / เจ้าหนี้ประจำงวด').getByRole('row').filter({ hasText: 'MA-RC261000001' }).click();
  await expect(page.getByText('ใบรับสินค้า MA-RC261000001').filter({ visible: true }).first()).toBeVisible();
  await golden.step('กดแถว MA-RC261000001 ในตารางซื้อสินค้าเดือนนี้');
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await golden.step('ปิดใบรับสินค้า');

  // ---- a slow-moving item, from the home page table
  await panel('Dead stock — ไม่เคลื่อนไหวเกินกำหนด').getByRole('row').filter({ hasText: 'CO-415' }).click();
  await golden.step('กดแถว CO-415 ในตาราง Dead stock เปิดบัตรสินค้า');
  // The movements table: its header has the FIFO cost column; still no movement of CO-415.
  const moves = page.getByRole('table').filter({ visible: true }).filter({ hasText: 'ยังไม่มีความเคลื่อนไหว' });
  const movesHeader = moves.getByRole('row').first();
  await expect(movesHeader.locator('th, td')).toHaveText(['วันที่', 'ประเภท', 'อ้างอิง', 'จำนวน', 'ทุนต่อหน่วย']);
  await expect(moves.getByRole('row')).toHaveCount(2);
  // No screenshot of the stock card: in CI it comes out two ways run to run (about 600 pixels, S321 S343, P4 / CI 2026-11-10);
  // its text is checked by the step.
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await golden.step('ปิดบัตรสินค้า');

  // ---- blank forms
  // "พิมพ์ฟอร์มเปล่า" is at menu 02 only (owner 2026-12-04): this page has no such button any more; the legacy step is left out
  await expect(page.getByRole('button', { name: 'พิมพ์แบบฟอร์มเปล่า' }).filter({ visible: true })).toHaveCount(0);
  golden.skip('กดพิมพ์แบบฟอร์มเปล่า');
  golden.skip('ปิดหน้าต่างแบบฟอร์มเปล่า');

  // ---- fold the side menu and open it again
  await page.getByTitle('พับเมนู', { exact: true }).click();
  await expect(page.getByTitle('เปิดเมนูกลับ', { exact: true })).toBeVisible();
  await golden.step('กดพับเมนูข้าง');
  await golden.screen('side-menu-folded');
  await page.getByTitle('เปิดเมนูกลับ', { exact: true }).click();
  await expect(page.getByTitle('พับเมนู', { exact: true })).toBeVisible();
  await golden.step('กดเปิดเมนูข้างกลับ');
  golden.done();
});
