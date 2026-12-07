import { test, expect } from '../support/test';
import { startRights } from '../support/change-log';

// New behaviour (check of the outside team's work, docs/TEAM-RETURN-2026-12-06.md 4.6, 2026-12-07): a document link for
// the customer (POST /api/share) is made only by someone who may print that kind of document, at most 10 a minute per
// person, and not once the shop's licence has ended. The link opens without signing in, is never kept by a cache or a
// search engine, and stops working when it is stopped. The ProX central lists (catalogue, technical documents,
// technical specifications) answer 403 to a DriveGoBiz shop. Called straight, without the screens.
// centralTech: the real /api/techspec (the other scenarios' shops are told the central table is empty: support/test.ts).
test.use({ centralTech: true, actionTimeout: 20_000 });

const share = (page: import('@playwright/test').Page, method: string, query: string, body?: unknown) => page.evaluate(async ([method, query, body]) => {
  const r = await fetch(`/api/share${query}`, { method: method as string, cache: 'no-store',
    ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
  return { status: r.status, body: await r.json().catch(() => null) };
}, [method, query, body] as const);
const doc = (kind: string, no: string) => ({ kind, no, title: 'ใบเสนอราคา', cust: 'ลูกค้าทดสอบ', shopName: 'อู่ทดสอบ', html: `<p>เอกสาร ${no}</p>` });

test('S581 ระบบใหม่: ลิงก์เอกสารสร้างได้เฉพาะคนที่มีสิทธิ์พิมพ์เอกสารนั้น ไม่เกิน 10 ลิงก์ต่อนาที เปิดได้โดยไม่เข้าระบบ หยุดแล้วเปิดไม่ได้ และร้าน Biz เรียกรายการกลางของ ProX ไม่ได้', async ({ app, page, browser }) => {
  test.slow();
  // The cashier (EMP008) may print quotations, and may not print receipts / invoices.
  await app.open();
  await startRights(page, 'EMP008', p => { p.m = { ...(p.m || {}), quote_view: true, quote_print: true, rcptDoc_view: true, rcptDoc_print: false }; });
  await app.loginAsOwner();

  // A DriveGoBiz shop has none of the ProX central lists.
  for (const path of ['/api/catalog', '/api/catalog?q=a', '/api/library', '/api/library/1', '/api/techspec'])
    expect(await page.evaluate(async p => { const r = await fetch(p, { cache: 'no-store' }); return { status: r.status, body: await r.json().catch(() => null) }; }, path), path)
      .toEqual({ status: 403, body: { error: 'package' } });

  // The owner makes a link; it opens with no session, with the headers of a page nothing may keep.
  const made = await share(page, 'POST', '', doc('mInvoiceEdit', 'MA-IV-T1'));
  expect(made.status).toBe(200);
  const anon = await browser.newContext();
  const link = new URL(made.body.url, page.url()).href;
  const open = await anon.request.get(link);
  expect(open.status()).toBe(200);
  expect(await open.text()).toContain('เอกสาร MA-IV-T1');
  expect(open.headers()['cache-control']).toBe('no-store');
  expect(open.headers()['x-robots-tag']).toBe('noindex, nofollow, noarchive');
  expect(open.headers()['referrer-policy']).toMatch(/^(no-referrer|same-origin)$/);   // the link (its token) never goes to another site
  expect(open.headers()['content-security-policy']).toContain("default-src 'none'");
  // A link that is not one: the same answer as a stopped one.
  expect((await anon.request.get(link.replace(/.$/, c => (c === 'a' ? 'b' : 'a')))).status()).toBe(404);

  // The cashier's account.
  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  const row = page.getByRole('row').filter({ hasText: 'EMP008' });
  await row.getByRole('button', { name: '+ ออกบัญชี (ตั้งรหัสผ่าน)' }).click();
  await page.locator('input:focus').waitFor();
  await page.keyboard.type('88888888');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).click();
  await expect(row.getByRole('button', { name: 'ตั้งรหัสใหม่' })).toBeVisible();
  await app.settle();
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
  await app.login('092-333-4455', '88888888');

  // No right to print that kind: no link, and they neither count nor stop the owner's link.
  expect(await share(page, 'POST', '', doc('mInvoiceEdit', 'MA-IV-T2'))).toEqual({ status: 403, body: { error: 'forbidden' } });
  expect(await share(page, 'POST', '', doc('mNoSuchWindow', 'X-1'))).toEqual({ status: 403, body: { error: 'forbidden' } });
  expect(await share(page, 'GET', '?no=MA-IV-T1')).toEqual({ status: 200, body: { open: 0 } });
  expect(await share(page, 'DELETE', '?no=MA-IV-T1')).toEqual({ status: 200, body: { revoked: 0 } });
  expect((await anon.request.get(link)).status()).toBe(200);

  // With the right: ten links in a minute, the eleventh is refused.
  const mine: string[] = [];
  for (let i = 1; i <= 10; i++) {
    const r = await share(page, 'POST', '', doc('mQuoteEdit', 'MA-QT-T1'));
    expect(r.status, `link ${i}`).toBe(200);
    mine.push(new URL(r.body.url, page.url()).href);
  }
  expect(await share(page, 'POST', '', doc('mQuoteEdit', 'MA-QT-T1'))).toEqual({ status: 429, body: { error: 'too-many' } });
  expect(await share(page, 'GET', '?no=MA-QT-T1')).toEqual({ status: 200, body: { open: 10 } });
  expect((await anon.request.get(mine[0])).status()).toBe(200);

  // Stopped: none of them opens any more.
  expect(await share(page, 'DELETE', '?no=MA-QT-T1')).toEqual({ status: 200, body: { revoked: 10 } });
  for (const url of [mine[0], mine[9]]) {
    const r = await anon.request.get(url);
    expect(r.status()).toBe(404);
    expect(await r.text()).not.toContain('MA-QT-T1');
  }
  await anon.close();
  await app.settle();
});

test.describe('ร้านหมดอายุ', () => {
  test.use({ licence: { kind: 'paid', start: '2025-10-01', end: '2026-10-01' } });

  test('S581 ระบบใหม่: ร้านหมดอายุ สร้างลิงก์เอกสารใหม่ไม่ได้', async ({ app, page }) => {
    await app.loginAsOwner();
    await app.settle();
    expect(await share(page, 'POST', '', doc('mQuoteEdit', 'MA-QT-T9'))).toEqual({ status: 403, body: { error: 'expired' } });
    expect(await share(page, 'GET', '?no=MA-QT-T9')).toEqual({ status: 200, body: { open: 0 } });
  });
});
