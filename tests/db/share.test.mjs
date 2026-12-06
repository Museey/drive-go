// A finished document sent to a customer as a link (team work 2026-12-04, migration 0012, server/lib/share.ts):
// only the token's hash is kept, a link opens only inside its own shop, stops when revoked or after 30 days,
// and a franchise branch cannot stop another branch's links.
//
//   npm run test:db
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { startTempPostgres } from '../../tools/pg-temp.mjs';
import { migrate } from '../../server/db/migrate.ts';
import { withShop } from '../../server/lib/db.ts';
import { createShop, readFixture } from '../../server/lib/seed.ts';
import { SHARE_MAX_HTML, SHARE_TOKEN, SHARE_CSP, countShares, createShare, openShare, revokeShares, sharePage } from '../../server/lib/share.ts';

let db, ownerPool, appPool;
const asApp = (shopId, scope, fn) => withShop(appPool, shopId, scope, fn);

before(async () => {
  db = await startTempPostgres();
  await migrate(db.url);
  ownerPool = new pg.Pool({ connectionString: db.url });
  appPool = new pg.Pool({ connectionString: db.url.replace('//drivego@', '//drivego_app@') });
});
after(async () => {
  await ownerPool?.end();
  await appPool?.end();
  await db?.stop();
});

let n = 0;
const fixture = name => readFixture(new URL(`../fixtures/${name}.json`, import.meta.url));
const newShop = async (pkg = 'biz') => (await createShop(ownerPool, { code: `SH-${++n}`, pkg, data: fixture(`${pkg}-trial`) })).shopId;
const doc = (over = {}) => ({ kind: 'quote', no: 'MA-QT261000001', title: 'ใบเสนอราคา', cust: 'สมชาย ใจดี', shopName: 'อู่ทดสอบ', html: '<div class="sheetpage">x</div>', ...over });

test('a link opens its document in its own shop only, and only its hash is kept', async () => {
  const a = await newShop(), b = await newShop();
  const r = await asApp(a, '', c => createShare(c, '', doc(), null));
  assert.equal(r.ok, true);
  assert.match(r.token, SHARE_TOKEN);
  const days = (r.expires - Date.now()) / 86400000;
  assert.ok(days > 29.9 && days < 30.1, `30 days, got ${days}`);
  const got = await asApp(a, '*', c => openShare(c, r.token));
  assert.deepEqual([got.no, got.title, got.cust, got.shopName, got.html], ['MA-QT261000001', 'ใบเสนอราคา', 'สมชาย ใจดี', 'อู่ทดสอบ', '<div class="sheetpage">x</div>']);
  assert.equal(await asApp(b, '*', c => openShare(c, r.token)), null, 'another shop cannot open it');
  assert.equal(await asApp(a, '*', c => openShare(c, r.token.slice(0, -1) + (r.token.endsWith('A') ? 'B' : 'A'))), null);
  assert.equal(await asApp(a, '*', c => openShare(c, 'x')), null);
  const { rows } = await ownerPool.query("select token_hash from shared_docs");
  assert.ok(rows.every(x => /^[0-9a-f]{64}$/.test(x.token_hash) && !x.token_hash.includes(r.token)));
});

test('revoked and expired links stop; expired rows go at the next new link', async () => {
  const a = await newShop();
  const one = await asApp(a, '', c => createShare(c, '', doc(), null));
  const two = await asApp(a, '', c => createShare(c, '', doc(), null));
  const other = await asApp(a, '', c => createShare(c, '', doc({ no: 'MA-QT261000002' }), null));
  assert.equal(await asApp(a, '', c => countShares(c, 'MA-QT261000001')), 2);
  assert.equal(await asApp(a, '', c => revokeShares(c, 'MA-QT261000001')), 2);
  assert.equal(await asApp(a, '*', c => openShare(c, one.token)), null);
  assert.equal(await asApp(a, '*', c => openShare(c, two.token)), null);
  assert.ok(await asApp(a, '*', c => openShare(c, other.token)), 'another document keeps its link');
  await withShop(ownerPool, a, '*', c => c.query("update shared_docs set expires_at = now() - interval '1 minute' where shop_id = app_shop() and doc_no = 'MA-QT261000002'"));
  assert.equal(await asApp(a, '*', c => openShare(c, other.token)), null, 'expired');
  await asApp(a, '', c => createShare(c, '', doc({ no: 'MA-QT261000003' }), null));
  const left = await withShop(ownerPool, a, '*', async c => (await c.query('select doc_no from shared_docs where shop_id = app_shop() order by doc_no')).rows.map(x => x.doc_no));
  assert.deepEqual(left, ['MA-QT261000001', 'MA-QT261000001', 'MA-QT261000003'], 'the expired row is gone, revoked ones stay until they expire');
});

test('what is refused: nothing to show, a sheet too large', async () => {
  const a = await newShop();
  assert.deepEqual(await asApp(a, '', c => createShare(c, '', doc({ no: '' }), null)), { ok: false, error: 'bad' });
  assert.deepEqual(await asApp(a, '', c => createShare(c, '', doc({ html: ' ' }), null)), { ok: false, error: 'bad' });
  assert.deepEqual(await asApp(a, '', c => createShare(c, '', doc({ html: 'x'.repeat(SHARE_MAX_HTML + 1) }), null)), { ok: false, error: 'too-large' });
});

test('a franchise branch neither sees nor stops another branch\'s links', async () => {
  const f = await newShop('franchise');
  const r = await asApp(f, 'b001', c => createShare(c, 'b001', doc(), null));
  assert.equal(await asApp(f, 'b002', c => countShares(c, 'MA-QT261000001')), 0);
  assert.equal(await asApp(f, 'b002', c => revokeShares(c, 'MA-QT261000001')), 0);
  await assert.rejects(asApp(f, 'b002', c => createShare(c, 'b001', doc(), null)), { code: '42501' }, 'cannot write a link for another branch');
  assert.ok(await asApp(f, '*', c => openShare(c, r.token)), 'the link still opens');
});

test('the link\'s page escapes what the shop typed and is one self-contained page', () => {
  const d = { kind: 'quote', no: 'A<1>', title: 'ใบ"เสนอ"', cust: '<b>x</b>', shopName: 'อู่ & ลูก', html: '<p>sheet</p>', expires: new Date('2027-01-03T05:00:00Z') };
  const page = sharePage(d, '.x{}</style><p>');
  assert.ok(page.includes('&lt;b&gt;x&lt;/b&gt;') && page.includes('A&lt;1&gt;') && page.includes('อู่ &amp; ลูก') && page.includes('ใบ&quot;เสนอ&quot;'));
  assert.ok(page.includes('<div class="preview"><p>sheet</p></div>'));
  assert.ok(!/<(script|iframe|link(?![^>]*fonts\.googleapis))/i.test(page.replace('<p>sheet</p>', '')), 'nothing loaded from the app: a sandboxed page has no origin');
  assert.ok(page.includes('3 มกราคม 2570'));
  assert.match(SHARE_CSP, /^sandbox; default-src 'none'/);
  assert.ok(!SHARE_CSP.includes('script') && !SHARE_CSP.includes("'self'"));
});
