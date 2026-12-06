import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';


// Replaces S340 in the new system (tests/intentional-changes.json; owner 2026-12-05 round 31, TEAM-CHANGES.md 5.23 (BARCODE v1): in a document's "เพิ่มรายการ" box, text that arrives at scanner speed (under 40 ms a key) and Enter is a scan; owner 2026-12-05 "ทำทาง ก"):
// the "เพิ่มรายการ" box takes text typed at scanner speed as a barcode scan ("ไม่พบสินค้าที่มีบาร์โค้ดหรือรหัส …" for a new product's name):
// the scenario types at a person's speed (80 ms a key). Every other step and expectation is S340's.
const S340 = 'S340-goods-receipt-lines-find-tick-adjust-cost.spec.ts';
// Parts of the goods receipt window no scenario used (docs/BEHAVIORS.md): "ค้นหาละเอียด" (category and brand filters,
// the search box, "+ เพิ่ม", ✕), a new item and × of a line, the tick boxes and the tick button, "ปรับต้นทุนแถวที่ติ๊ก"
// (direction, the three ways, a quick %, ปิด / ✕ / ยืนยัน) and "ย้อนกลับ".
// Screen blocks (owner 2026-12-02, docs/NOTES.md): a new item is typed on the paper's blank line "เพิ่มรายการ" (the button
// "+ สินค้าใหม่ (ยังไม่มีในสต๊อก)" was removed as a duplicate), "ติ๊กทั้งหมด" / "ล้างที่ติ๊ก" are the tick box in the
// table head, "ค้นหาละเอียด" is "ค้นหาสินค้าละเอียด" under the paper, and the scale button at the end of a line's cost
// (removed as a duplicate, frontend/css/91-dg-paper.css) is ticking that line and pressing "ปรับต้นทุนแถวที่ติ๊ก".
test('S560 ระบบใหม่ (S340 · ยิงบาร์โค้ดในใบรับสินค้า): ใบรับสินค้า: ค้นหาละเอียด เพิ่มสินค้าใหม่ ติ๊กแถว เฉลี่ยส่วนลดท้ายบิลลงต้นทุน ย้อนกลับ แล้วบวกค่าขนส่งเฉพาะแถว', async ({ app, page }, testInfo) => {
  const golden = legacyGolden(S340, { app, page, testInfo });
  test.slow();
  await app.loginAsOwner();
  await page.getByText('รายจ่าย / ซื้อสินค้า', { exact: true }).click();
  await page.getByRole('button', { name: '+ สร้างใบรับสินค้าใหม่' }).click();
  await page.getByPlaceholder('— เลือกผู้ขาย · พิมพ์ค้นหาได้ —').filter({ visible: true }).click();
  await page.keyboard.type('ไทยพาร์ท', { delay: 80 });
  await page.getByText('หจก. ไทยพาร์ท ซัพพลาย', { exact: true }).filter({ visible: true }).click();
  await golden.step('ใบรับสินค้าใหม่ เลือกผู้ขาย หจก. ไทยพาร์ท ซัพพลาย');

  const lines = page.getByRole('row').filter({ has: page.getByRole('button', { name: '×' }) }).filter({ visible: true });
  // สินค้าที่ยังไม่มีในสต๊อก: พิมพ์ชื่อที่บรรทัดว่างบนกระดาษ แล้วกด Enter
  const blank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
  await blank.click();
  await page.keyboard.type('ไส้กรองน้ำมันเครื่อง Hino', { delay: 80 });
  await page.keyboard.press('Enter');
  await expect(lines).toHaveCount(1);
  await golden.step('พิมพ์ชื่อสินค้าใหม่ที่บรรทัดว่าง กด Enter ได้บรรทัดสินค้าใหม่');
  await lines.nth(0).getByPlaceholder('รหัสอู่').fill('FL-901');
  await lines.nth(0).getByPlaceholder('รหัสอู่').press('Tab');
  // (the code box is a combo box: the boxes of the line are OEM, then the name)
  await expect(lines.nth(0).getByRole('textbox').nth(1)).toHaveValue('ไส้กรองน้ำมันเครื่อง Hino');
  await lines.nth(0).getByRole('spinbutton').nth(0).fill('5');
  await lines.nth(0).getByRole('spinbutton').nth(1).fill('240');
  await golden.step('กรอกสินค้าใหม่ FL-901 ไส้กรองน้ำมันเครื่อง Hino 5 ชิ้น ราคา 240');
  await blank.click();
  await page.keyboard.type('บรรทัดเกิน', { delay: 80 });
  await page.keyboard.press('Enter');
  await expect(lines).toHaveCount(2);
  await lines.nth(1).getByRole('button', { name: '×' }).click();
  await expect(lines).toHaveCount(1);
  await golden.step('เพิ่มบรรทัดเกินมา กด × ลบทิ้ง');

  // ค้นหาละเอียด: หมวด → แบรนด์ → คำค้น → + เพิ่ม
  // "ค้นหาละเอียด" is the button "ค้นหาสินค้าละเอียด" under the paper (screen blocks).
  await page.getByRole('button', { name: 'ค้นหาสินค้าละเอียด' }).click();
  const find = page.locator('#mGrFind');
  await golden.step('หน้าต่างค้นหาสินค้าละเอียด');
  await find.getByRole('combobox').nth(0).selectOption('อะไหล่ไฟฟ้า');
  await golden.step('เลือกหมวดอะไหล่ไฟฟ้า');
  const brand = find.getByRole('combobox').nth(1);
  await brand.selectOption((await brand.locator('option', { hasText: 'ไม่ระบุแบรนด์' }).getAttribute('value'))!);
  await golden.step('เลือกแบรนด์ "ไม่ระบุแบรนด์"');
  await find.getByPlaceholder('พิมพ์เพื่อค้นหาสินค้า').pressSequentially('ไดชาร์จ');
  await expect(find.getByRole('row').filter({ hasText: 'EL-101' })).toBeVisible();
  await golden.step('พิมพ์ "ไดชาร์จ" เหลือไดชาร์จ Toyota Revo');
  await find.getByRole('row').filter({ hasText: 'EL-101' }).getByRole('button', { name: '+ เพิ่ม' }).click();
  await golden.step('กด + เพิ่ม ไดชาร์จ EL-101 เข้าใบ');
  await find.getByRole('button', { name: 'ปิด', exact: true }).click();
  await golden.step('ปิดหน้าต่างค้นหาละเอียด');

  // ผ้าเบรกหน้าจากช่องค้นหา ราคาตามบิล 870
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).click();
  await page.keyboard.type('BR-001', { delay: 80 });
  await page.getByRole('option', { name: /^BR-001(?!\d)/ }).filter({ visible: true }).click();
  await lines.nth(2).getByRole('spinbutton').nth(0).fill('10');
  await lines.nth(2).getByRole('spinbutton').nth(1).fill('870');

  // ติ๊ก
  await page.locator('#grItems thead').getByRole('checkbox').check();
  await expect(lines.getByRole('checkbox', { checked: true })).toHaveCount(3);
  await golden.step('ติ๊กช่องหัวตาราง ติ๊กทุกแถว');
  await page.locator('#grItems thead').getByRole('checkbox').uncheck();
  await expect(lines.getByRole('checkbox', { checked: true })).toHaveCount(0);
  await golden.step('เอาติ๊กช่องหัวตารางออก');
  await page.getByRole('button', { name: 'ติ๊กเฉพาะราคาจากบิลนี้' }).click();
  await golden.step('ติ๊กเฉพาะราคาจากบิลนี้ ได้สินค้าใหม่และผ้าเบรก (ไดชาร์จใช้ต้นทุนเดิมในระบบ)');

  // ปรับต้นทุน: เปิดแล้วปิดก่อน
  const adj = page.locator('#mGrAdj');
  await page.getByRole('button', { name: /^ปรับต้นทุนแถวที่ติ๊ก/ }).click();
  await golden.step('หน้าต่างปรับต้นทุน 2 แถวที่ติ๊กไว้');
  await adj.getByRole('button', { name: 'ปิด', exact: true }).last().click();
  await golden.step('กดปิดหน้าต่างปรับต้นทุน');

  // ส่วนลดท้ายบิล 300 บาท เฉลี่ยตามมูลค่า
  await page.getByRole('button', { name: /^ปรับต้นทุนแถวที่ติ๊ก/ }).click();
  await adj.getByText('ลดต้นทุน', { exact: true }).click();
  await golden.step('เลือกลดต้นทุน');
  await adj.getByRole('button', { name: '5%' }).click();
  await golden.step('กดปุ่มลัด 5% เห็นผลก่อนยืนยัน');
  await adj.getByText('จำนวนบาท — ต่อหน่วย').click();
  await golden.step('เปลี่ยนเป็นจำนวนบาทต่อหน่วย');
  await adj.getByText('จำนวนบาท — ทั้งก้อน แล้วเฉลี่ยตามสัดส่วน').click();
  await adj.getByRole('spinbutton').fill('300');
  await expect(adj.getByText('ต้นทุนรวมลดลง')).toBeVisible();
  await golden.step('ลดทั้งก้อน 300 บาท เฉลี่ยตามมูลค่า');
  await golden.screen('adjust-lump');
  await adj.getByText('เปอร์เซ็นต์ (%)').click();
  await adj.getByText('เพิ่มต้นทุน', { exact: true }).click();
  await golden.step('ลองสลับเป็นเปอร์เซ็นต์และเพิ่มต้นทุน');
  await adj.getByText('ลดต้นทุน', { exact: true }).click();
  await adj.getByText('จำนวนบาท — ทั้งก้อน แล้วเฉลี่ยตามสัดส่วน').click();
  await adj.getByRole('spinbutton').fill('300');
  await adj.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  await golden.step('ยืนยันเฉลี่ยส่วนลด 300 บาทลงต้นทุน');

  await page.getByRole('button', { name: 'ย้อนกลับ' }).click();
  await golden.step('กดย้อนกลับ ต้นทุนกลับเป็นค่าก่อนปรับ');

  // ค่าขนส่งของไดชาร์จ 50 บาท/ชิ้น: ติ๊กเฉพาะแถวไดชาร์จ แล้วกดปรับต้นทุนแถวที่ติ๊ก
  // (ปุ่มท้ายช่องต้นทุนของแถวถูกทีมตัดเพราะซ้ำกับวิธีนี้ บล็อกหน้าจอ 2026-12-02)
  await lines.nth(0).getByRole('checkbox').uncheck();
  await lines.nth(2).getByRole('checkbox').uncheck();
  await lines.nth(1).getByRole('checkbox').check();
  await expect(lines.getByRole('checkbox', { checked: true })).toHaveCount(1);
  await page.getByRole('button', { name: /^ปรับต้นทุนแถวที่ติ๊ก/ }).click();
  await golden.step('ติ๊กเฉพาะแถว EL-101 กดปรับต้นทุนแถวที่ติ๊ก');
  await adj.getByRole('button', { name: 'ปิด', exact: true }).first().click();
  await golden.step('กด ✕ ปิด');
  await page.getByRole('button', { name: /^ปรับต้นทุนแถวที่ติ๊ก/ }).click();
  await adj.getByText('จำนวนบาท — ต่อหน่วย').click();
  await adj.getByRole('spinbutton').fill('50');
  await adj.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  await golden.step('บวกค่าขนส่ง 50 บาทต่อชิ้นให้ไดชาร์จ');
  await golden.screen('lines-adjusted');

  const before = await app.state();
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last().click();
  await app.settle();
  await golden.step('บันทึกใบรับสินค้ารออนุมัติ');
  await golden.stateChange('save-gr', before);
  golden.done();
});
