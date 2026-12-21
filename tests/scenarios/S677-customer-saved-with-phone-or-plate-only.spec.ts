import { test, expect } from '../support/test';

// New behaviour (team via the owner 2026-12-16: "ไม่บังคับชื่อลูกค้า ... ลูกค้าบางคนไม่ให้ข้อมูล"; NOTES.md
// "ชื่อลูกค้าไม่บังคับ ถ้ามีเบอร์โทรหรือทะเบียนรถ", frontend/CHANGES.md 233): the customer form saves a customer who
// gives no name when it has a phone number or a car plate. The customer is named "ลูกค้า <phone>", or
// "ลูกค้า ทะเบียน <plate>" without a phone, and is found by that name, the phone or the plate. With no name, no phone and
// no plate the form is not saved and says what to fill in. A phone that is not a phone still stops the save (S471) and
// the name box stays empty.
test('S677 ระบบใหม่: บันทึกลูกค้าที่ไม่ให้ชื่อได้ ถ้ามีเบอร์โทรหรือทะเบียนรถ ระบบตั้งชื่อเป็น ลูกค้า ตามด้วยเบอร์โทรหรือทะเบียน', async ({ app, page, golden }) => {
  await app.loginAsOwner();
  await page.getByRole('button', { name: '02 ข้อมูลลูกค้า' }).click();
  const add = page.getByRole('button', { name: '+ เพิ่มลูกค้า' });
  const save = page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last();
  const field = (label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
  const name = field('ชื่อเจ้าของ / ผู้นำมาซ่อม');
  const count = async () => ((await app.state()).DB.cust as unknown[]).length;
  const start = await count();

  await add.click();
  await page.waitForTimeout(400);
  await save.click();
  await expect(page.getByText('กรอกชื่อ เบอร์โทร หรือทะเบียนรถอย่างน้อยหนึ่งอย่างก่อนบันทึก', { exact: true }).filter({ visible: true }).last()).toBeVisible();
  await golden.step('กดบันทึกโดยไม่กรอกอะไร');
  expect(await count()).toBe(start);

  await field('เบอร์โทรติดต่อ').fill('12');
  await save.click();
  await expect(page.getByText('เบอร์โทรไม่ถูกต้อง — กรอกเลข 9-10 หลัก', { exact: true }).filter({ visible: true }).last()).toBeVisible();
  await expect(name).toHaveValue('');
  await golden.step('เบอร์โทรไม่ถูกต้อง ชื่อยังว่าง');
  expect(await count()).toBe(start);

  await field('เบอร์โทรติดต่อ').fill('089-111-2222');
  await golden.screen('form-phone-only');
  let before = await app.state();
  await save.click();
  await expect(add).toBeVisible();
  await golden.step('บันทึกลูกค้าที่มีแค่เบอร์โทร');
  await golden.stateChange('add-by-phone', before);

  await add.click();
  await page.waitForTimeout(400);
  await field('ทะเบียน · หมวดอักษร').fill('2ขข');
  await field('ทะเบียน · หมวดตัวเลข').fill('5678');
  before = await app.state();
  await save.click();
  await expect(add).toBeVisible();
  await golden.step('บันทึกลูกค้าที่มีแค่ทะเบียนรถ');
  await golden.stateChange('add-by-plate', before);

  const search = page.getByPlaceholder('ค้นหา ยี่ห้อ / ทะเบียน / ชื่อลูกค้า / เบอร์โทร');
  await search.fill('089-111-2222');
  await search.press('Enter');
  await expect(page.getByRole('row').filter({ hasText: 'ลูกค้า 089-111-2222' })).toHaveCount(1);
  await golden.step('ค้นหาเบอร์โทร เจอลูกค้า 089-111-2222');

  await search.fill('2ขข 5678');
  await search.press('Enter');
  const found = page.getByRole('row').filter({ hasText: 'ลูกค้า ทะเบียน 2ขข 5678' });
  await expect(found).toHaveCount(1);
  await found.scrollIntoViewIfNeeded();
  await golden.step('ค้นหาทะเบียน เจอลูกค้า ทะเบียน 2ขข 5678');
  await golden.screen('found-by-plate');
});
