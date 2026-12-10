import { test, expect } from '../support/test';
import { LEGACY_ORIGIN } from '../support/config.mjs';
import { addTestStaff, appCode } from '../support/new-shop.mjs';

// centralTech: this scenario reads the real central table (the other scenarios' shops are told it is empty: support/test.ts).
test.use({ dataset: 'prox-trial', centralTech: true });

// New behaviour (owner 2026-12-06 round 30: "ทำต่อ" — the technical specifications importable by the system's owner
// too; TEAM-CHANGES.md 5.24 item 16). DriveGo's staff import a CSV file on the staff page (/ops › สเปคเทคนิค). While
// the central table has a model the shops see, a ProX shop's P2 ห้องข้อมูลเทคนิค › ProX Data shows the central models
// instead of the twelve built into the screen; the search box works on them; their text is shown as text. Staff hide
// them all: the twelve built-in models are back. A shop cannot write to the table.
// The table is one for every shop: the models carry this test's own shop code and are hidden again at the end.
const ask = (page: import('@playwright/test').Page, url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) =>
  page.evaluate(async ([u, i]) => (await fetch(u as string, i as RequestInit)).status, [url, init] as const);
const csv = (rows: string[][]) => Buffer.from('﻿' + rows.map(r => r.map(c => /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c).join(',')).join('\r\n') + '\r\n');
const HEAD = ['รุ่นรถ*', 'น้ำยาแอร์', 'ปริมาณ (g)', 'น้ำมันคอมเพรสเซอร์', 'แบต 12V', 'กรองแอร์แนะนำ', 'หมายเหตุช่าง'];

test('S566 ระบบใหม่: ทีมงานนำเข้าตารางสเปคเทคนิคจากไฟล์ CSV ร้าน ProX เห็นรายการของส่วนกลางแทน 12 รุ่นเดิม ทีมงานซ่อนแล้วกลับเป็น 12 รุ่นเดิม', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  const code = decodeURIComponent(new URL(page.url()).pathname.split('/')[1]);
  const a = `Toyota Camry HEV ${code}`, b = `BYD Sealion 7 ${code}`, c = `Honda Civic e:HEV ${code}`;

  // Staff, in a tab of their own.
  const staff = await addTestStaff({ ready: true });
  const ops = await page.context().newPage();
  await ops.goto(`${LEGACY_ORIGIN}/ops/`);
  await ops.getByLabel('ชื่อผู้ใช้').fill(staff.login);
  await ops.getByLabel('รหัสผ่าน').fill(staff.password);
  await ops.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
  await ops.getByLabel('รหัส 6 หลัก').fill(appCode(staff.secret));
  await ops.getByRole('button', { name: 'ยืนยัน' }).click();
  await ops.getByRole('link', { name: 'สเปคเทคนิค', exact: true }).click();
  await expect(ops.getByRole('heading', { name: 'สเปคเทคนิค', level: 1 })).toBeVisible();
  const list = ops.getByRole('table');
  const find = ops.getByRole('searchbox', { name: 'ค้นหา' });
  const hideMine = async () => {
    await find.fill(code);
    await expect(list.getByRole('row').filter({ hasText: code }).first()).toBeVisible();
    for (;;) {
      const shown = list.getByRole('row').filter({ hasText: code }).filter({ hasText: 'ร้านเห็น' });
      if (!await shown.count()) break;
      const model = (await shown.first().getByRole('cell').first().innerText()).trim();
      await shown.first().getByRole('button', { name: 'ซ่อน' }).click();
      await expect(list.getByRole('row').filter({ hasText: model })).toContainText('ซ่อนอยู่');
    }
  };

  const spec = page.locator('#tech-spec'), count = spec.locator('#pxTechCount'), rows = spec.locator('#pxTechTbl tbody tr');
  const proxTab = page.getByRole('button', { name: /ProX Data/ }).filter({ visible: true });
  const search = page.getByPlaceholder('ค้นหารุ่นรถ เช่น corolla, atto, d-max...');
  let imported = false;
  try {
    // Before: the twelve built-in models.
    await page.bringToFront();
    await page.getByRole('button', { name: /ห้องข้อมูลเทคนิค/ }).click();
    await expect(count).toHaveText('12 รุ่น');
    await expect(rows.first()).toContainText('Toyota Corolla Cross 1.8 HEV');

    // The file: a header, three models (one with a comma, a quote and HTML in its note), a row with no model, and
    // the first model once more (the later row wins).
    await ops.bringToFront();
    await ops.getByLabel('ไฟล์ CSV').setInputFiles({ name: 'spec.csv', mimeType: 'text/csv', buffer: csv([HEAD,
      [a, 'R-134a', '999', 'PAG', 'LN1', 'PX-CF01', 'แถวแรก'],
      [b, 'R-1234yf', '650±30', 'POE 25', 'LN2 60Ah (12V)', 'G-Part EV PX-CF03', 'ห้ามปน PAG, ดูป้าย "ใต้ฝากระโปรง" <b>ทุกครั้ง</b>'],
      ['', 'R-134a', '1', '', '', '', 'ไม่มีชื่อรุ่น'],
      [c, 'R-1234yf', '480±25', 'POE (คอมไฟฟ้า)', 'LN1 45Ah', 'Protect Filter PX-CF02', ''],
      [a, 'R-1234yf', '520±25', 'ND-OIL 11 (POE)', 'LN1 45Ah', 'Protect Filter PX-CF01', 'ไฮบริด: คอมไฟฟ้า'],
    ]) });
    imported = true;
    await ops.getByRole('button', { name: 'นำเข้า', exact: true }).click();
    await expect(ops.getByText(/^นำเข้าเสร็จ:/)).toHaveText('นำเข้าเสร็จ: อ่าน 5 แถว · เพิ่มใหม่ 3 · แก้ไข 0 · เหมือนเดิม 0 · ข้าม (ไม่มีชื่อรุ่น / ซ้ำในไฟล์) 2');
    await find.fill(code);
    await expect(list.getByRole('row').filter({ hasText: code })).toHaveCount(3);
    await expect(list.getByRole('row').filter({ hasText: a })).toContainText('520±25');
    await expect(list.getByRole('row').filter({ hasText: a })).toContainText('ร้านเห็น');

    // The same file again with one value changed: one model updated, nothing doubled.
    await ops.getByLabel('ไฟล์ CSV').setInputFiles({ name: 'spec2.csv', mimeType: 'text/csv', buffer: csv([HEAD,
      [a, 'R-1234yf', '520±25', 'ND-OIL 11 (POE)', 'LN1 45Ah', 'Protect Filter PX-CF01', 'ไฮบริด: คอมไฟฟ้า'],
      [b, 'R-1234yf', '650±30', 'POE 25', 'LN2 60Ah (12V)', 'G-Part EV PX-CF03', 'ห้ามปน PAG, ดูป้าย "ใต้ฝากระโปรง" <b>ทุกครั้ง</b>'],
      [c, 'R-1234yf', '500±25', 'POE (คอมไฟฟ้า)', 'LN1 45Ah', 'Protect Filter PX-CF02', ''],
    ]) });
    await ops.getByRole('button', { name: 'นำเข้า', exact: true }).click();
    await expect(ops.getByText(/^นำเข้าเสร็จ:/)).toHaveText('นำเข้าเสร็จ: อ่าน 3 แถว · เพิ่มใหม่ 0 · แก้ไข 1 · เหมือนเดิม 2 · ข้าม (ไม่มีชื่อรุ่น / ซ้ำในไฟล์) 0');
    await expect(list.getByRole('row').filter({ hasText: code })).toHaveCount(3);
    await expect(list.getByRole('row').filter({ hasText: c })).toContainText('500±25');

    // The shop opens the tab again: the central models, not the built-in ones.
    await page.bringToFront();
    await page.getByRole('button', { name: '🌐 Publish Data · แบ่งปันเครือข่าย' }).click();
    await proxTab.click();
    await expect(rows.filter({ hasText: a })).toHaveText(new RegExp(`${code}\\s*R-1234yf\\s*520±25\\s*ND-OIL 11 \\(POE\\)\\s*LN1 45Ah\\s*Protect Filter PX-CF01\\s*ไฮบริด: คอมไฟฟ้า`));
    await expect(rows.filter({ hasText: b })).toContainText('ห้ามปน PAG, ดูป้าย "ใต้ฝากระโปรง" <b>ทุกครั้ง</b>');   // text, not HTML
    await expect(rows.filter({ hasText: c })).toContainText('500±25');
    await expect(rows.filter({ hasText: 'Toyota Corolla Cross 1.8 HEV' })).toHaveCount(0);
    await expect(spec.getByText('NEW จาก HQ')).toHaveCount(0);   // the first import carries no NEW tag
    // The search box of the screen works on them.
    await search.fill(`civic e:hev ${code}`.toLowerCase());
    await expect(count).toHaveText('1 รุ่น');
    await expect(rows).toContainText(c);
    await search.fill('');
    await search.press('Backspace');

    // The shop cannot write to the table, and its own data holds none of it.
    const write = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rows: [['x']] }) };
    expect(await ask(page, '/api/techspec', write)).toBe(405);
    expect(await ask(page, '/api/ops/techspec', write)).toBe(401);
    expect(JSON.stringify(await app.serverDB())).not.toContain(a);

    // Staff hide them: the built-in models are back for the shop.
    await ops.bringToFront();
    await hideMine();
    imported = false;
    await expect(list.getByRole('row').filter({ hasText: code }).filter({ hasText: 'ซ่อนอยู่' })).toHaveCount(3);
    await page.bringToFront();
    await page.getByRole('button', { name: '🌐 Publish Data · แบ่งปันเครือข่าย' }).click();
    await proxTab.click();
    await expect(rows.filter({ hasText: code })).toHaveCount(0);
    await expect(count).toHaveText('12 รุ่น');
    await expect(rows.first()).toContainText('Toyota Corolla Cross 1.8 HEV');
    await expect(spec.getByText('NEW จาก HQ')).toHaveCount(3);
  } finally {
    // Whatever happened, this test's models do not stay on other shops' screens.
    if (imported) { await ops.bringToFront().catch(() => {}); await hideMine().catch(() => {}); }
  }
});
