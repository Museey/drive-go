import { test, expect } from '../support/test';
import { LINK, fetchFile } from '../support/files';

// New behaviour (a shop asked 2026-12-01, owner "ทำแบบ ก ครับ"; frontend/CHANGES.md 186): the parts register shows a
// picture column, but the form of a new part had no place for one (the legacy form shows "รูปอะไหล่" only for a part
// already saved). The new-part form now has the picture button "อัปโหลดรูป" at its top (where a saved part's form has
// it), and the box "รูปอะไหล่" once a picture is chosen: the picture is kept until the part is saved and goes with it
// (as a file on the server, its link in the part, as S190). Texts are the existing ones. The rest of the form is the
// legacy one (S483 compares it with S35's screens).
test('S482 ระบบใหม่: เพิ่มอะไหล่ใหม่พร้อมรูปในฟอร์มเดียว รูปบันทึกไปพร้อมรายการ', async ({ app, page }) => {
  await app.loginAsOwner();
  await page.getByText('รายการสินค้าคงคลัง', { exact: true }).click();
  const count = (await app.state() as any).DB.stock.length;

  await page.getByRole('button', { name: '+ เพิ่มอะไหล่' }).filter({ visible: true }).click();
  const form = page.locator('#mStock');
  await expect(form.getByRole('button', { name: 'อัปโหลดรูป', exact: true })).toBeVisible();
  await expect(form.getByText('รูปอะไหล่', { exact: true })).toBeHidden();
  // Of the tools only the picture: a part not saved has no card, more menu or delete.
  await expect(form.getByRole('button', { name: 'บัตรสินค้า' })).toBeHidden();
  await expect(form.getByRole('button', { name: 'ลบสินค้า' })).toBeHidden();
  await form.getByLabel('รหัสสินค้าของอู่').fill('NP-482');
  await form.getByLabel('ชื่อสินค้า').fill('ไส้กรองน้ำมันเครื่อง ทดสอบรูป');

  await form.getByRole('button', { name: 'อัปโหลดรูป', exact: true }).click();
  const win = page.locator('#mImg');
  await expect(win.getByText('NP-482 — ไส้กรองน้ำมันเครื่อง ทดสอบรูป')).toBeVisible();
  await expect(win.getByText('ยังไม่มีรูปสินค้า')).toBeVisible();
  const chooser = page.waitForEvent('filechooser');
  await win.getByText('อัปโหลดรูปใหม่ / เปลี่ยนรูป').click();
  await (await chooser).setFiles('tests/assets/S52-fuel-system-cleaner.png');
  await expect(win.getByRole('button', { name: 'ลบรูป' })).toBeVisible();
  await app.settle();
  expect((await app.state() as any).DB.stock.length).toBe(count);   // nothing saved before the part is
  await win.getByRole('button', { name: 'ปิด', exact: true }).last().click();
  await expect(form.getByText('รูปอะไหล่', { exact: true })).toBeVisible();
  await expect(form.locator('#mStockImgWrap img')).toBeVisible();
  await expect(form.getByRole('button', { name: 'เปลี่ยนรูป', exact: true })).toBeVisible();

  await form.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByText('บันทึกรายละเอียดสินค้าแล้ว')).toBeVisible();
  await app.settle();
  const part = (await app.state() as any).DB.stock.find((s: any) => s.code === 'NP-482');
  expect(part.img).toMatch(LINK);
  expect((await app.serverDB()).stock.find((s: any) => s.code === 'NP-482').img).toBe(part.img);
  const file = await fetchFile(page, part.img);
  expect([file.status, file.type]).toEqual([200, 'image/jpeg']);
  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  const search = page.getByPlaceholder('พิมพ์คำค้น: รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์').filter({ visible: true });
  await search.fill('NP-482');
  await search.press('Enter');
  const row = page.getByRole('row').filter({ hasText: 'NP-482' }).filter({ visible: true });
  await expect(row.locator('img.thumb')).toBeVisible();

  // A picture chosen for a new part that is closed without saving is not kept for the next one.
  await page.getByRole('tab', { name: '+ เพิ่มสินค้า' }).click();
  await page.getByRole('button', { name: '+ เพิ่มอะไหล่' }).filter({ visible: true }).click();
  await form.getByRole('button', { name: 'อัปโหลดรูป', exact: true }).click();
  const chooser2 = page.waitForEvent('filechooser');
  await win.getByText('อัปโหลดรูปใหม่ / เปลี่ยนรูป').click();
  await (await chooser2).setFiles('tests/assets/S52-fuel-system-cleaner.png');
  await win.getByRole('button', { name: 'ปิด', exact: true }).last().click();
  await form.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
  await page.getByRole('button', { name: '+ เพิ่มอะไหล่' }).filter({ visible: true }).click();
  await expect(form.getByRole('button', { name: 'อัปโหลดรูป', exact: true })).toBeVisible();
  await expect(form.getByText('รูปอะไหล่', { exact: true })).toBeHidden();
  await form.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

  // A saved part's form keeps all its tools.
  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  await page.getByText('NP-482', { exact: true }).filter({ visible: true }).click();
  await expect(form.getByRole('button', { name: 'บัตรสินค้า' })).toBeVisible();
  await expect(form.getByRole('button', { name: 'เปลี่ยนรูป', exact: true })).toBeVisible();
});
