import { test, expect } from '../support/test';

test.use({ dataset: 'prox-trial' });

// Replaces S88 in the new system (tests/intentional-changes.json, task 3.2):
// the two quotations opened from the same booking take their numbers from the
// shop's quotation counter (MA-QT261000005, MA-QT261000006), not from their
// own count of the day (QO.69-10-13-01, -02); the counter moves as well, and
// the new customer has its code (owner ก29, 2026-12-07).
// Its own goldens are recorded from the new system (owner 2026-12-08, docs/NOTES.md).

test('S129 ระบบใหม่: รีเซ็ตข้อมูลสาธิต ProX แล้วรับคิวเดิมซ้ำ ใบเสนอราคาทั้งสองใบได้เลขที่แบบเดียวกับใบเสนอราคาอื่น (MA-QT)', async ({ app, page, golden }) => {
  const confirms: string[] = [];
  page.on('dialog', dialog => { confirms.push(`${dialog.type()}: ${dialog.message()}`); dialog.accept(); });

  await app.loginAsOwner();
  await golden.step('หน้าแรก');

  await page.getByRole('button', { name: /DriveGo ProX · Ecosystem/ }).click();
  await golden.step('เมนู P1 คิวจองจาก BOOK');

  const row = page.getByRole('row', { name: /8กด 5219/ });
  const accept = row.getByRole('button', { name: 'รับเข้าระบบ → เปิดใบเสนอราคา' });
  let before = await app.state();
  await accept.click();
  await expect(accept).toBeHidden();
  await golden.step('หลังรับคิวจอง 8กด 5219 ครั้งแรก');
  await golden.stateChange('accept-first', before);

  await page.getByRole('button', { name: '▶ จำลอง SOS' }).click();
  await page.getByRole('tab', { name: 'คิวจองจาก BOOK' }).click();
  await golden.step('จำลอง SOS เพิ่ม แล้วกลับแท็บคิวจอง');

  before = await app.state();
  await page.getByRole('button', { name: '⟳ รีเซ็ตข้อมูลสาธิต ProX' }).click();
  await expect(accept).toBeVisible();
  await golden.step('หลังกดรีเซ็ตข้อมูลสาธิต ProX และยืนยัน');
  await golden.stateChange('reset', before);
  await golden.screen('queue-after-reset');

  before = await app.state();
  await accept.click();
  await expect(accept).toBeHidden();
  await golden.step('หลังรับคิวจอง 8กด 5219 อีกครั้ง');
  await golden.stateChange('accept-again', before);
  const status = row.getByText('รับเข้าระบบ · MA-QT261000006', { exact: true });
  await expect(status).toBeVisible();
  await golden.screen('queue-after-second-accept');

  await row.getByRole('button', { name: 'ดูเมนู 03 ›' }).click();
  // 03 opens on its first tab "+ สร้างใบเสนอราคาใหม่"; the list of quotations is under "ค้นหาข้อมูล".
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  await page.getByText('MA-QT261000006', { exact: true }).filter({ visible: true }).scrollIntoViewIfNeeded();
  await golden.step('กดดูเมนู 03 (ใบเสนอราคา 2 ใบจากคิวเดียวกัน)');
  await golden.screen('quotation-list');

  expect(confirms.join('\n') + '\n').toMatchSnapshot('confirm-dialogs.txt');
});
