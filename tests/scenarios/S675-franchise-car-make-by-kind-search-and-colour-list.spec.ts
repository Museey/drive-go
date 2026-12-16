import { test, expect } from '../support/test';

// New system 2026-12-16 (the team via the owner, NOTES.md "ยี่ห้อรถแยกหมวด รถสันดาป / รถไฟฟ้า และสีรถเลือกได้"):
// the make of a car is a search box whose list has two tabs, รถสันดาป / รถไฟฟ้า, and shows at most 5 makes;
// a Franchise shop opens on รถไฟฟ้า. The colour is typed freely and its list offers the usual colours.
test.use({ dataset: 'franchise-trial' });

test('S675 Franchise: เลือกยี่ห้อรถจากหมวดรถไฟฟ้า / รถสันดาป ค้นหาแสดงไม่เกิน 5 รายการ และเลือกสีรถจากรายการ', async ({ app, page, golden }) => {
  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  await page.getByRole('button', { name: /^02 ข้อมูลลูกค้า/ }).click();
  await page.getByRole('button', { name: '+ เพิ่มลูกค้า' }).filter({ visible: true }).first().click();
  await golden.step('ฟอร์มเพิ่มลูกค้า');

  const field = (label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
  const brand = field('ยี่ห้อรถ');
  const options = page.getByRole('option').filter({ visible: true });
  await expect(brand).toHaveValue('');
  await brand.click();
  await expect(page.getByRole('tab', { name: 'รถไฟฟ้า' })).toHaveAttribute('aria-selected', 'true');
  await expect(options).toHaveText(['BYD (บีวายดี)', 'Tesla (เทสลา)', 'MG (เอ็มจี)', 'NETA (เนต้า)', 'AION (ไอออน)']);
  await golden.step('กดช่องยี่ห้อรถ: หมวดรถไฟฟ้า 5 ยี่ห้อ');
  await golden.screen('make-list-electric');

  await page.getByRole('tab', { name: 'รถสันดาป' }).click();
  await expect(brand).toBeFocused();
  await expect(options).toHaveText(['Toyota (โตโยต้า)', 'Isuzu (อีซูซุ)', 'Honda (ฮอนด้า)', 'Mitsubishi (มิตซูบิชิ)', 'Nissan (นิสสัน)']);
  await golden.step('กดหมวดรถสันดาป');

  await brand.fill('a');
  await expect(options).toHaveCount(5);
  await golden.step('พิมพ์ a ขึ้นไม่เกิน 5 ยี่ห้อ');
  await brand.fill('tes');   // Tesla is in รถไฟฟ้า only: typed on the other tab it is still found
  await expect(options).toHaveText(['Tesla (เทสลา)']);
  await golden.step('พิมพ์ tes ในหมวดรถสันดาป ยังเจอ Tesla');

  await page.getByRole('tab', { name: 'รถไฟฟ้า' }).click();
  await brand.fill('บีวาย');
  await expect(options).toHaveText(['BYD (บีวายดี)']);
  await options.first().click();
  await expect(brand).toHaveValue('BYD (บีวายดี)');
  await expect(options).toHaveCount(0);
  await golden.step('พิมพ์ชื่อไทย เลือก BYD');

  const colour = field('สีรถ');
  await colour.click();
  await expect(options).toHaveCount(8);
  await colour.fill('ขาวม');
  await expect(options).toHaveText(['ขาวมุก']);
  await golden.step('พิมพ์สี ขาวม ขึ้นขาวมุก');
  await options.first().click();
  await expect(colour).toHaveValue('ขาวมุก');

  await field('ชื่อเจ้าของ / ผู้นำมาซ่อม *').fill('ธนา ไฟฟ้า');
  await field('เบอร์โทรติดต่อ').fill('081-555-6677');
  await field('รุ่นรถ').fill('Atto 3');
  await field('ทะเบียน · หมวดอักษร').fill('9กข');
  await field('ทะเบียน · หมวดตัวเลข').fill('5566');
  await golden.step('กรอกลูกค้าและรถครบ');
  await golden.screen('customer-form');

  const before = await app.state();
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last().click();
  await expect(page.getByRole('button', { name: '+ เพิ่มลูกค้า' }).filter({ visible: true }).first()).toBeVisible();
  await golden.step('หลังบันทึกลูกค้าใหม่');
  await golden.stateChange('add-customer', before);
});
