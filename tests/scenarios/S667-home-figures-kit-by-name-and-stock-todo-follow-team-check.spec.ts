import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// Team check on the server, 2026-12-09 (docs/INCIDENTS.md, items 1, 2, 3, 7). Before the fixes:
// 1 · once menu 04 had been opened, the home page's revenue card and "สรุปภาษีประจำงวด" counted only counter sales
//     (the sub-tab 4.1 left a filter on), so a repair sale from a quotation and its tax invoice were missing until a reload;
// 2 · the home card "ยอดเจ้าหนี้การค้า" stayed at the bill's full total after a part payment;
// 3 · 07 › รายการสินค้าค้างทำ named the last sale, not the vendor claim that took the stock below zero (an issue and a
//     vendor claim are stored as "out" with a plus sign);
// 7 · a parts kit typed by name in the "เพิ่มรายการ" row of 4.1 or a quotation became a new item instead of the kit.
const num = (s: string | null) => Number(String(s || '').replace(/[^0-9.-]/g, ''));

const goHome = (page: Page) => page.getByRole('button', { name: /Mr\.DriveGo/ }).first().click();
const go04 = (page: Page) => page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
const closeWindow = (page: Page) => page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
const taxRow = (page: Page, label: string) => page.locator('#taxTbl').getByRole('row').filter({ hasText: label }).first().getByRole('cell').nth(1);

test('S667 ระบบใหม่ (ผลตรวจของทีม 2026-12-09): หน้าแรกนับรายได้และภาษีขายครบหลังเปิดเมนู 04 ยอดเจ้าหนี้ลดหลังจ่ายบางส่วน รายการสินค้าค้างทำชี้ใบเคลมที่ทำให้สต๊อกติดลบ และพิมพ์ชื่อชุดอะไหล่ในช่องเพิ่มรายการได้ชุด', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();

  // 1 · revenue and output VAT on the home page after menu 04 was opened
  await go04(page);
  await page.getByRole('button', { name: /ใบเสนอราคาที่รอตัดสต็อก/ }).click();
  await page.locator('#mCutPick').getByText('MA-QT261000003').click();
  await page.locator('#mSale').getByRole('button', { name: 'บันทึก / รอรับชำระ' }).click();
  await page.locator('#mSaleDone').getByRole('button', { name: 'ออกใบกำกับภาษี' }).click();
  await page.locator('#mTaxDoc').getByRole('row').filter({ hasText: 'MA-SA261000015' }).first().getByRole('radio').check();
  await page.locator('#mTaxDoc').getByRole('button', { name: 'บันทึก', exact: true }).first().click();
  await expect(page.locator('#mTaxDoc')).toContainText('ใบกำกับภาษี MA-TX261000004');
  await app.settle();
  await page.locator('#mTaxDoc').getByRole('button', { name: 'ปิด', exact: true }).click();
  await closeWindow(page);
  await expect(page.locator('#mSale')).toBeHidden();
  await page.getByText('บัญชี - การเงิน', { exact: true }).click();
  await page.getByRole('tab', { name: 'รายงานภาษี' }).click();
  const report = (label: string) => page.locator('#taxSumTbl').getByRole('row').filter({ hasText: label }).first().getByRole('cell').nth(1);
  const base = num(await report('ยอดขายที่ต้องเสียภาษี (ก่อน VAT)').textContent()), vat = num(await report('ภาษีขาย').textContent());
  expect([base, vat]).toEqual([57285, 4009.95]);
  await goHome(page);
  expect(num(await taxRow(page, 'ยอดขาย / รายได้ก่อน VAT').textContent())).toBe(base);
  expect(num(await taxRow(page, 'ภาษีขาย (VAT จากใบกำกับภาษีที่ออก)').textContent())).toBe(vat);
  await expect(page.locator('#hRevCnt')).toHaveText('14');

  // 2 · a credit goods receipt paid in part: the home card shows what is still owed, as 08 › เจ้าหนี้ does
  await page.getByText('รายจ่าย / ซื้อสินค้า', { exact: true }).click();
  await page.getByRole('button', { name: '+ สร้างใบรับสินค้าใหม่' }).click();
  await page.getByPlaceholder('— เลือกผู้ขาย · พิมพ์ค้นหาได้ —').filter({ visible: true }).click();
  await page.keyboard.type('ไทยพาร์ท');
  await page.locator('#grVendorList').getByText('หจก. ไทยพาร์ท ซัพพลาย', { exact: true }).click();
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).click();
  await page.keyboard.type('BR-001');
  await page.getByRole('option', { name: /^BR-001(?!\d)/ }).filter({ visible: true }).click();
  const line = page.getByRole('row').filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  await line.getByRole('spinbutton').nth(0).fill('10');
  await line.getByRole('spinbutton').nth(1).fill('870');
  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
  await page.getByRole('button', { name: 'ตกลง' }).click();
  await app.settle();
  await closeWindow(page);
  await goHome(page);
  await expect(page.locator('#hAp')).toHaveText('9,309');
  await page.getByText('บัญชี - การเงิน', { exact: true }).click();
  await page.getByRole('tab', { name: 'เจ้าหนี้ (ค้างจ่าย)' }).click();
  await page.getByRole('button', { name: '+ ชำระเงินเจ้าหนี้' }).click();
  await page.getByRole('button').filter({ hasText: 'หจก. ไทยพาร์ท ซัพพลาย' }).filter({ visible: true }).click();
  await page.getByRole('checkbox', { name: 'เลือก MA-RC261000002' }).check();
  await page.getByRole('button', { name: 'เงินสด แตะเพื่อเพิ่ม' }).filter({ visible: true }).click();
  await page.getByRole('textbox', { name: 'จำนวนเงินที่จ่ายจริง เงินสด' }).fill('3000');
  await page.getByRole('button', { name: 'ตรวจก่อนบันทึก' }).click();
  await page.getByRole('button', { name: 'ยืนยันบันทึกจ่ายชำระ ฿3,000.00' }).click();
  await app.settle();
  await closeWindow(page);
  await expect(page.locator('#apSumTot')).toHaveText('6,309');
  await goHome(page);
  await expect(page.locator('#hAp')).toHaveText('6,309');

  // 3 · a vendor claim takes EL-101 below zero: รายการสินค้าค้างทำ names the claim
  await go04(page);
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).fill('EL-101');
  await page.getByRole('option', { name: /EL-101/ }).click();
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true }).first()).toBeVisible();
  await app.settle();
  await page.getByRole('button', { name: 'กลับไปยังหน้าค้น' }).click();
  await page.getByText('รายการสินค้าคงคลัง', { exact: true }).click();
  await page.getByRole('tab', { name: 'เคลมผู้ขาย' }).click();
  await page.getByRole('button', { name: '+ สร้างใบเคลมใหม่' }).click();
  await page.getByPlaceholder('— เลือกผู้ขาย · พิมพ์ค้นหาได้ —').filter({ visible: true }).click();
  await page.keyboard.type('รุ่งเรือง');
  await page.getByText('บริษัท อะไหล่ยนต์รุ่งเรือง จำกัด', { exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('พิมพ์เลขที่ใบ / ชื่อผู้ขาย').filter({ visible: true }).click();
  await page.keyboard.type('MA-RC');
  await page.getByText('MA-RC261000001', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('row').filter({ hasText: 'EL-101' }).getByRole('button', { name: '+ เคลมชิ้นนี้' }).click();
  await page.getByRole('button', { name: 'เสร็จ — กลับไปที่ใบเคลม' }).click();
  const claim = page.getByRole('row').filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  await claim.getByRole('spinbutton').fill('25');
  await claim.getByPlaceholder('เช่น ชำรุดจากการผลิต / ผิดรุ่น / แตกหักระหว่างขนส่ง').fill('เสีย');
  await page.getByLabel('สถานะการเคลม').filter({ visible: true }).selectOption({ label: 'ส่งเคลมแล้ว' });
  await page.getByRole('button', { name: 'อนุมัติเอกสาร' }).click();
  await page.getByRole('button', { name: 'ยืนยันอนุมัติ' }).click();
  await page.getByRole('button', { name: 'ตกลง' }).click();
  await app.settle();
  await closeWindow(page);
  await page.getByRole('tab', { name: 'ทะเบียนอะไหล่' }).click();
  await page.getByRole('tab', { name: /รายการสินค้าค้างทำ/ }).filter({ visible: true }).first().click();
  const todo = page.getByRole('row').filter({ hasText: 'EL-101' }).filter({ visible: true });
  await expect(todo).toContainText('MA-CL261000001');
  await expect(todo).toContainText('สต๊อกติดลบ');

  // 7 · a parts kit by name in the "เพิ่มรายการ" row: 4.1 (the whole name + Enter) and a quotation (pick from the list)
  await page.getByRole('tab', { name: 'ชุดอะไหล่ซ่อมบำรุง' }).click();
  await page.getByRole('button', { name: '+ สร้างชุดอะไหล่' }).click();
  const editor = page.locator('#mPartsKit');
  await editor.getByLabel('ชื่อชุดอะไหล่').fill('ชุดเปลี่ยนผ้าเบรกหน้า Revo');
  for (const [code, name] of [['BR-001', /BR-001 · ผ้าเบรกหน้า Toyota Revo/], ['BR-025', /BR-025 · น้ำมันเบรก DOT4/]] as const) {
    await editor.getByRole('combobox', { name: 'ค้นหาสินค้าเร็ว' }).fill(code);
    await page.getByRole('option', { name }).click();
  }
  await editor.getByLabel(/ราคาขายต่อชุด/).fill('2500');
  await editor.getByRole('button', { name: 'บันทึกชุดอะไหล่' }).click();
  await page.getByRole('button', { name: 'ตกลง' }).click();
  await editor.getByRole('button', { name: 'ปิด', exact: true }).first().click();

  await go04(page);
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  const add = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  await add.fill('ชุดเปลี่ยนผ้าเบรกหน้า Revo');
  await expect(page.getByRole('option', { name: /ชุดอะไหล่ ชุดเปลี่ยนผ้าเบรกหน้า Revo 2 รายการ · 2,500.00 บาท/ })).toBeVisible();
  await add.press('Enter');
  const kitLine = page.locator('#saItems').getByRole('row').filter({ hasText: 'ชุดเปลี่ยนผ้าเบรกหน้า Revo' });
  await expect(kitLine).toHaveCount(1);
  await expect(kitLine).toContainText('ชุดอะไหล่');
  await expect(page.getByText('บันทึกเข้าสต๊อก')).toHaveCount(0);
  await closeWindow(page);

  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('button', { name: '+ สร้างใบเสนอราคาใหม่' }).filter({ visible: true }).click();
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).fill('ผ้าเบรกหน้า Revo');
  await page.getByRole('option', { name: /ชุดอะไหล่ ชุดเปลี่ยนผ้าเบรกหน้า Revo/ }).click();
  await expect(page.locator('#qItems').getByRole('row').filter({ hasText: 'ชุดเปลี่ยนผ้าเบรกหน้า Revo' })).toContainText('ชุดอะไหล่');
});
