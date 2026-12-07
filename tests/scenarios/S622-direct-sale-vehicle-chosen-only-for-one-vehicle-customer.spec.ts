import { test, expect } from '../support/test';

// Review of the outside team's screen work (2026-12-07): in the direct sale (4.1, a sale without a quotation) the vehicle
// was chosen for the user from the text typed in the customer box, matched loosely against the plates — "2039" typed to
// find a customer picked the car whose plate has 2039, and a phone number or a name holding the same digits picked a car
// the user never looked at. Now the car is chosen for the user only when the customer has exactly one; a customer with
// several keeps "ไม่ระบุ" until the user chooses, and the question before saving without a car stays.
// Trial data: บริษัท ผักสดเดลิเวอรี่ จำกัด has four cars (… ฆด 2039 is the fourth), ร้านวัสดุก่อสร้างเจริญชัย has one (2กค 2413).
test('S622 ระบบใหม่: ใบตัดสต็อกขายตรง เลือกรถให้เองเฉพาะลูกค้าที่มีรถคันเดียว ลูกค้าที่มีหลายคันคง "ไม่ระบุ" แม้ค้นด้วยทะเบียน และยังถามก่อนบันทึกโดยไม่ระบุรถ', async ({ app, page }) => {
  await app.loginAsOwner();
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  const custBox = page.getByPlaceholder('พิมพ์ชื่อลูกค้า / เบอร์โทร / ทะเบียน').filter({ visible: true });
  const veh = page.getByRole('combobox', { name: 'รถของลูกค้า' }).filter({ visible: true });
  const chosen = () => veh.evaluate((s: HTMLSelectElement) => s.options[s.selectedIndex].text);
  const choose = async (word: string, name: string) => {
    await expect(async () => {
      await custBox.fill(word);
      await custBox.locator('..').getByText(name).first().click({ timeout: 2000 });
    }).toPass();
  };

  // found by the plate of the fourth car: the customer is chosen, the car is not
  await choose('2039', 'บริษัท ผักสดเดลิเวอรี่ จำกัด');
  await expect(custBox).toHaveValue(/ผักสดเดลิเวอรี่/);
  await expect(veh.getByRole('option')).toHaveCount(5);
  expect(await chosen()).toBe('ไม่ระบุ');

  // a customer with one car: that car
  await choose('เจริญชัย', 'ร้านวัสดุก่อสร้างเจริญชัย');
  await expect(veh.getByRole('option')).toHaveCount(2);
  expect(await chosen()).toContain('2413');

  // back to the customer with four cars, by name: "ไม่ระบุ" again
  await choose('ผักสด', 'บริษัท ผักสดเดลิเวอรี่ จำกัด');
  await expect(veh.getByRole('option')).toHaveCount(5);
  expect(await chosen()).toBe('ไม่ระบุ');

  // saving without a car is still asked about; "กลับไปเลือกรถ" saves nothing
  await page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true }).fill('BR-001');
  await page.getByRole('option', { name: /BR-001/ }).click();
  const before = (await app.state()).DB.stockCuts.length;
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByText('ยังไม่ได้เลือกรถของลูกค้า')).toBeVisible();
  await expect(page.getByText(/ลูกค้ารายนี้มีรถ 4 คัน แต่ช่อง "รถของลูกค้า" ยังเป็น "ไม่ระบุ"/)).toBeVisible();
  await page.getByRole('button', { name: 'กลับไปเลือกรถ' }).click();
  await app.settle();
  expect((await app.state()).DB.stockCuts.length).toBe(before);

  // the user chooses the car: saved with it, no question
  await veh.selectOption({ index: 4 });
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true })).toBeVisible();
  await app.settle();
  const db = (await app.state()).DB;
  expect(db.stockCuts.length).toBe(before + 1);
  expect(db.stockCuts.at(-1)).toMatchObject({ vehIdx: 3 });
});
