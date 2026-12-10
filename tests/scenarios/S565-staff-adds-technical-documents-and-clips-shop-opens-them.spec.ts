import { test, expect } from '../support/test';
import { LEGACY_ORIGIN } from '../support/config.mjs';
import { addTestStaff, appCode } from '../support/new-shop.mjs';

test.use({ dataset: 'prox-trial' });

// New behaviour (owner 2026-12-06 round 30: "ทำเลย ให้รองรับทั้งแบบเอกสารและคลิป"; TEAM-CHANGES.md 5.24 item 15): the
// technical data room's central library. DriveGo's staff add documents and clips on the staff page (/ops ›
// ห้องข้อมูลเทคนิค): a text, a link, an uploaded file. A ProX shop reads them in P2 ห้องข้อมูลเทคนิค › ProX Data, under the
// technical specifications: search, kind, open (the file from /api/library/<id>, the link in a new tab). A shop cannot
// change them; an item staff hide is gone for the shop, its file too.
// Changed with ก16 (the owner, 2026-12-08; docs/NOTES.md): a clip is a link only (no file field for it), a document's
// file is at most 5 MB, and a video or sound file is refused on any item — by the page before anything is saved, and by
// the server when it is renamed. (Streaming a clip's file put in before then: tests/db/px.test.mjs.)
// The library is one table for every shop (like the ProX central catalogue): the titles carry this test's own shop
// code, and the items are hidden again at the end.
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
// A request the shop's page itself makes (its session's cookie goes with it), as the player and the PDF frame do.
const ask = (page: import('@playwright/test').Page, url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) =>
  page.evaluate(async ([u, i]) => { const r = await fetch(u as string, i as RequestInit); return { status: r.status, type: r.headers.get('content-type') || '', bytes: [...new Uint8Array(await r.arrayBuffer())] }; }, [url, init] as const);
// An MP4's first bytes, under a document's name.
const RENAMED_MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypisom-not-a-real-video')]);
const CLIPS_ARE_LINKS = 'คลิปวิดีโอและไฟล์เสียงแนบเป็นไฟล์ไม่ได้ — ใส่เป็นลิงก์แทน (เช่น YouTube แบบไม่เป็นสาธารณะ หรือ Google Drive)';

test('S565 ระบบใหม่: ทีมงานเพิ่มเอกสารและคลิปที่หน้าเว็บทีมงาน ร้าน ProX ค้นหาและเปิดดูใน P2 ห้องข้อมูลเทคนิค ทีมงานซ่อนแล้วร้านไม่เห็น', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  const code = decodeURIComponent(new URL(page.url()).pathname.split('/')[1]);
  const docTitle = `ตารางแรงขันน็อตล้อ ${code}`, clipTitle = `วิธีเติมน้ำยาแอร์ R-1234yf ${code}`, link = `https://example.com/clips/${code}`;

  // Staff, in a tab of their own.
  const staff = await addTestStaff({ ready: true });
  const ops = await page.context().newPage();
  await ops.goto(`${LEGACY_ORIGIN}/ops/`);
  await ops.getByLabel('ชื่อผู้ใช้').fill(staff.login);
  await ops.getByLabel('รหัสผ่าน').fill(staff.password);
  await ops.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
  await ops.getByLabel('รหัส 6 หลัก').fill(appCode(staff.secret));
  await ops.getByRole('button', { name: 'ยืนยัน' }).click();
  await ops.getByRole('link', { name: 'ห้องข้อมูลเทคนิค' }).click();
  await expect(ops.getByRole('heading', { name: 'ห้องข้อมูลเทคนิค', level: 1 })).toBeVisible();
  const form = ops.locator('form').filter({ hasText: 'ร้าน ProX และ Franchise เห็นที่เมนู P2' });
  const list = ops.getByRole('table');
  const find = ops.getByRole('searchbox', { name: 'ค้นหา' });

  // A link that is not a web address is refused, and nothing is added.
  await form.getByLabel('ชื่อเรื่อง').fill(docTitle);
  await form.getByLabel('ลิงก์').evaluate((e: HTMLInputElement) => { e.type = 'text'; });   // past the browser's own check
  await form.getByLabel('ลิงก์').fill('javascript:alert(1)');
  await form.getByRole('button', { name: 'บันทึก' }).click();
  await expect(form.getByRole('alert')).toHaveText('ลิงก์ต้องเป็นที่อยู่เว็บที่ขึ้นต้นด้วย https:// หรือ http://');
  await form.getByLabel('ลิงก์').fill('');

  // A document: text and a PDF file. A video, and a file over 5 MB, are refused before anything is saved.
  await form.getByLabel('หมวด').fill('ช่วงล่าง');
  await form.getByLabel('รายละเอียด').fill('ค่าแรงขันตามรุ่นรถ\nขันแบบดาวกระจาย');
  await form.getByLabel('ไฟล์แนบ').setInputFiles({ name: 'torque.mp4', mimeType: 'video/mp4', buffer: RENAMED_MP4 });
  await form.getByRole('button', { name: 'บันทึก' }).click();
  await expect(form.getByRole('alert')).toHaveText(CLIPS_ARE_LINKS);
  await form.getByLabel('ไฟล์แนบ').setInputFiles({ name: 'torque-scan.pdf', mimeType: 'application/pdf', buffer: Buffer.concat([PDF, Buffer.alloc(6 * 1024 * 1024 - PDF.length)]) });
  await form.getByRole('button', { name: 'บันทึก' }).click();
  await expect(form.getByRole('alert')).toHaveText('ไฟล์นี้ใหญ่ 6.0 MB — แนบได้ไม่เกิน 5 MB (ใช้ลิงก์แทน)');
  await find.fill(code);
  await expect(list).toContainText('ไม่พบรายการ');
  await form.getByLabel('ไฟล์แนบ').setInputFiles({ name: 'torque-table.pdf', mimeType: 'application/pdf', buffer: PDF });
  await form.getByRole('button', { name: 'บันทึก' }).click();
  await expect(ops.getByText('เพิ่มรายการแล้ว — ร้านเห็นได้ทันที', { exact: true })).toBeVisible();

  // A clip: a link only, no file field.
  await form.getByLabel('ประเภท').selectOption('clip');
  await expect(form.getByLabel('ไฟล์แนบ')).toBeDisabled();
  await form.getByLabel('ชื่อเรื่อง').fill(clipTitle);
  await form.getByLabel('หมวด').fill('ระบบแอร์');
  await form.getByLabel('ลิงก์').fill(link);
  await form.getByRole('button', { name: 'บันทึก' }).click();
  await expect(ops.getByText('เพิ่มรายการแล้ว — ร้านเห็นได้ทันที', { exact: true })).toBeVisible();
  const clipRow = list.getByRole('row').filter({ hasText: clipTitle }), docRow = list.getByRole('row').filter({ hasText: docTitle });
  await expect(clipRow).toContainText('คลิป');
  await expect(clipRow.getByRole('link', { name: 'เปิดลิงก์' })).toHaveAttribute('href', link);
  await expect(clipRow).toContainText('ร้านเห็น');
  await expect(docRow).toContainText('torque-table.pdf');

  // A video renamed as a document passes the page's check: the server refuses it (the item's change is kept, its file too).
  await docRow.getByRole('button', { name: 'แก้ไข' }).click();
  await expect(form.getByRole('heading')).toHaveText(`แก้ไข: ${docTitle}`);
  await expect(form.getByLabel('ไฟล์แนบ')).toBeEnabled();
  await form.getByLabel('ไฟล์แนบ').setInputFiles({ name: 'torque-video.pdf', mimeType: 'application/pdf', buffer: RENAMED_MP4 });
  await form.getByRole('button', { name: 'บันทึก' }).click();
  await expect(ops.getByRole('alert')).toHaveText(`บันทึกรายการแล้ว แต่ส่งไฟล์ไม่สำเร็จ: ${CLIPS_ARE_LINKS}`);
  await expect(docRow).toContainText('torque-table.pdf');

  // The shop: P2 › ProX Data shows them under the technical specifications.
  await page.bringToFront();
  await page.getByRole('button', { name: /ห้องข้อมูลเทคนิค/ }).click();
  const lib = page.locator('#dgPxLib');
  await expect(lib.getByRole('heading', { name: 'เอกสารและคลิปจาก DriveGo' })).toBeVisible();
  await lib.getByRole('searchbox').fill(code);
  const cards = lib.locator('.lrnCard');
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({ hasText: docTitle })).toContainText('เอกสาร · 📁 ช่วงล่าง · โดย DriveGo');
  await expect(cards.filter({ hasText: docTitle })).toContainText('torque-table.pdf');
  await expect(cards.filter({ hasText: docTitle })).toContainText('ใหม่');
  await lib.getByLabel('ประเภท').selectOption('clip');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText(clipTitle);
  await expect(cards).toContainText('มีลิงก์');

  // Opening the clip: no file, no player; its link opens in a new tab.
  await expect(cards).not.toContainText('MB');
  await cards.getByRole('button', { name: 'เปิดดู' }).click();
  const viewer = page.locator('#mPxView');
  await expect(viewer.locator('#pxvTitle')).toHaveText(clipTitle);
  await expect(viewer.locator('video, audio, iframe')).toHaveCount(0);
  const open = viewer.getByRole('link', { name: '▶ เปิดคลิป (แท็บใหม่)' });
  await expect(open).toHaveAttribute('href', link);
  await expect(open).toHaveAttribute('target', '_blank');
  await expect(open).toHaveAttribute('rel', 'noopener noreferrer');
  await viewer.getByRole('button', { name: 'ปิด' }).click();

  // Opening the document: its text, and the PDF in the page.
  await lib.getByLabel('ประเภท').selectOption('doc');
  await expect(cards).toContainText(docTitle);
  await cards.getByRole('button', { name: 'เปิดดู' }).click();
  await expect(viewer.locator('.dgl-body')).toHaveText('ค่าแรงขันตามรุ่นรถ\nขันแบบดาวกระจาย');
  const pdf = await viewer.locator('iframe').getAttribute('src');
  const got = await ask(page, pdf!);
  expect(got.type).toBe('application/pdf');
  expect(Buffer.from(got.bytes).equals(PDF)).toBe(true);
  await expect(viewer.getByRole('link', { name: /ดาวน์โหลด torque-table\.pdf/ })).toBeVisible();
  await viewer.getByRole('button', { name: 'ปิด' }).click();

  // The shop cannot write to the library.
  const write = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ item: { kind: 'doc', title: 'x' } }) };
  expect((await ask(page, '/api/library', write)).status).toBe(405);
  expect((await ask(page, '/api/ops/library', write)).status).toBe(401);
  // The shop's own data holds none of it.
  expect(JSON.stringify(await app.serverDB())).not.toContain(docTitle);

  // Staff hide both: gone for the shop, the files too.
  await ops.bringToFront();
  await docRow.getByRole('button', { name: 'ซ่อน' }).click();
  await expect(docRow).toContainText('ซ่อนอยู่');
  await clipRow.getByRole('button', { name: 'ซ่อน' }).click();
  await expect(clipRow).toContainText('ซ่อนอยู่');
  await page.bringToFront();
  await lib.getByLabel('ประเภท').selectOption('');
  await expect(cards).toHaveCount(0);
  expect((await ask(page, pdf!)).status).toBe(404);
});
