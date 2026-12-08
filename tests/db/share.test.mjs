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
import { SHARE_MAX_HTML, SHARE_PER_SHOP, SHARE_PER_USER, SHARE_TOKEN, SHARE_CSP, allowShare, countShares, createShare, mayShare, openShare, purgeShares, revokeShares, shareKinds, sharePage } from '../../server/lib/share.ts';
import { employeePerms } from '../../server/lib/permissions.ts';
import { fingerprint } from '../../server/lib/fingerprint.ts';
import { nightly } from '../../server/lib/nightly.ts';
import { readMain } from '../../server/lib/storage.ts';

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

// 2026-12-07 (docs/TEAM-RETURN-2026-12-06.md 4.6): before, only open links were counted, so making and revoking a
// link went on without end; a revoked link kept its sheet until it expired; nothing but the next new link removed
// expired rows; the restore drill did not count the table; anyone signed in could make a link.
test('revoked links still count toward what a shop may make, and lose their sheet at once', async () => {
  const a = await newShop();
  for (let i = 0; i < 3; i++) assert.equal((await asApp(a, '', c => createShare(c, '', doc(), null, 3))).ok, true);
  assert.deepEqual(await asApp(a, '', c => createShare(c, '', doc(), null, 3)), { ok: false, error: 'too-many' });
  assert.equal(await asApp(a, '', c => revokeShares(c, 'MA-QT261000001')), 3);
  assert.deepEqual(await asApp(a, '', c => createShare(c, '', doc(), null, 3)), { ok: false, error: 'too-many' }, 'revoking makes no room');
  const { rows } = await ownerPool.query('select html, cust, revoked_at from shared_docs where shop_id = $1', [a]);
  assert.deepEqual(rows.map(r => [r.html, r.cust, r.revoked_at !== null]), [['', '', true], ['', '', true], ['', '', true]]);
  // Past their day they go, and there is room again.
  await ownerPool.query("update shared_docs set expires_at = now() - interval '1 minute' where shop_id = $1", [a]);
  assert.equal((await asApp(a, '', c => createShare(c, '', doc(), null, 3))).ok, true);
});

test('the nightly job removes links past their day; the restore drill counts the table; a removed shop keeps none', async () => {
  process.env.DRIVEGO_TODAY = '2026-10-13';
  process.env.DRIVEGO_TEST_SERVER = '1';
  const { shopId: a, code } = await (async () => { const code = `SH-${++n}`; return { ...(await createShop(ownerPool, { code, pkg: 'biz', data: fixture('biz-trial'),
    licence: { kind: 'paid', start: '2025-01-01', end: '2026-01-01', contact: '' } })), code }; })();
  const keep = await asApp(a, '', c => createShare(c, '', doc(), null));
  await asApp(a, '', c => createShare(c, '', doc({ no: 'MA-QT261000009' }), null));
  await ownerPool.query("update shared_docs set expires_at = now() - interval '1 minute' where shop_id = $1 and doc_no = 'MA-QT261000009'", [a]);
  assert.equal((await fingerprint(ownerPool)).shops.find(s => s.code === code).links, 2);
  const night = await nightly(ownerPool, { on: '2026-01-02', actor: 'test' });
  assert.deepEqual(night.links.filter(l => l.code === code), [{ code, removed: 1 }]);
  const print = await fingerprint(ownerPool);
  assert.equal(print.shops.find(s => s.code === code).links, 1);
  assert.ok(await asApp(a, '*', c => openShare(c, keep.token)));
  // The shop's data is removed (told, then 30 days): its links go with everything else.
  await ownerPool.query("update licences set notice_sent_on = '2026-01-02', delete_on = '2026-04-01' where shop_id = $1", [a]);
  const later = await nightly(ownerPool, { on: '2026-04-02', actor: 'test' });
  assert.deepEqual(later.done.filter(d => d.code === code).map(d => d.action), ['delete']);
  assert.equal((await ownerPool.query('select count(*)::int as n from shared_docs where shop_id = $1', [a])).rows[0].n, 0);
  assert.equal(await asApp(a, '*', c => openShare(c, keep.token)), null);
  assert.equal(await asApp(a, '', c => purgeShares(c)), 0);
});

test('an employee needs the right to print that kind of document; the owner needs none; unknown windows are the owner\'s', async () => {
  const a = await newShop();
  const data = JSON.parse((await asApp(a, '*', c => readMain(c, '', 'garage.v22'))).json);
  const emp = data.emp[0];
  const perms = on => ({ m: Object.fromEntries(on.map(k => [k, true])) });
  const setPerms = p => withShop(ownerPool, a, '*', c => c.query(
    "update records set data = $2::json where shop_id = app_shop() and unit = 'DB.emp' and key = $1", [emp.id, JSON.stringify({ ...emp, perms: p })]));
  const owner = { pkg: 'biz', role: 'owner', ref: '', branch: '' }, actor = { pkg: 'biz', role: 'emp', ref: emp.id, branch: '' };
  assert.equal(await asApp(a, '', c => employeePerms(c, owner)), null);
  assert.equal(mayShare(null, 'anything'), true);
  assert.equal(shareKinds(null), null);

  await setPerms(perms(['quote_view', 'quote_print', 'rcptBilling_print', 'rcptTax_view']));
  const p = await asApp(a, '', c => employeePerms(c, actor));
  assert.equal(mayShare(p, 'mQuoteEdit'), true);
  assert.equal(mayShare(p, 'mBillingEdit'), false, 'print without view');
  assert.equal(mayShare(p, 'mTaxDoc'), false, 'view without print');
  assert.equal(mayShare(p, 'mGREdit'), false);
  assert.equal(mayShare(p, 'mSomethingNew'), false, 'a window that is not listed');
  assert.equal(mayShare(p, 'constructor'), false);
  assert.equal(mayShare(p, undefined), false);
  assert.deepEqual(shareKinds(p), ['mQuoteEdit']);
  // Counting and stopping: only links of the kinds the person may print.
  await asApp(a, '', c => createShare(c, '', doc({ kind: 'mQuoteEdit' }), null));
  await asApp(a, '', c => createShare(c, '', doc({ kind: 'mGREdit' }), null));
  assert.equal(await asApp(a, '', c => countShares(c, 'MA-QT261000001', shareKinds(p))), 1);
  assert.equal(await asApp(a, '', c => revokeShares(c, 'MA-QT261000001', shareKinds(p))), 1);
  assert.equal(await asApp(a, '', c => countShares(c, 'MA-QT261000001')), 1, 'the goods receipt\'s link is still open');

  // No rights record, or an employee who is not there: nothing (fail closed).
  await setPerms(undefined);
  assert.deepEqual(await asApp(a, '', c => employeePerms(c, actor)), {});
  assert.deepEqual(await asApp(a, '', c => employeePerms(c, { ...actor, ref: 'nobody' })), {});
  assert.deepEqual(shareKinds({}), []);
  assert.equal(mayShare({ m: 'x' }, 'mQuoteEdit'), false);
});

test('new links a minute: a person, and a shop in all', () => {
  const t = 1_800_000_000_000;
  for (let i = 0; i < SHARE_PER_USER; i++) assert.equal(allowShare('s1', 'u1', t + i), true);
  assert.equal(allowShare('s1', 'u1', t + 50), false);
  assert.equal(allowShare('s1', 'u2', t + 50), true, 'another person');
  assert.equal(allowShare('s2', 'u1', t + 50), true, 'another shop');
  assert.equal(allowShare('s1', 'u1', t + 60_000), true, '60 seconds after the first');
  // Counted over the last 60 seconds, not per clock minute (S581 failed on CI 2026-12-08: the 11th link at 12:00:00.2).
  const e = Math.ceil(t / 60_000) * 60_000 + 30 * 60_000; // a clock minute starts at e
  for (let i = 0; i < SHARE_PER_USER; i++) assert.equal(allowShare('s4', 'u1', e - 500 + i), true);
  assert.equal(allowShare('s4', 'u1', e + 200), false, 'the next clock minute, still within 60 seconds');
  assert.equal(allowShare('s4', 'u1', e + 59_501), true, 'once the first is 60 seconds old');
  let ok = 0;
  for (let i = 0; i < SHARE_PER_SHOP + 20; i++) if (allowShare('s3', `u${i}`, t + 120_000)) ok++;
  assert.equal(ok, SHARE_PER_SHOP);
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
