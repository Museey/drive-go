// The central lists DriveGo's staff keep for every ProX / Franchise shop (team work 2026-12-04 … 12-06; migrations
// 0013 px_catalog, 0014 px_library, 0015 px_tech, 0016 search index; server/lib/px-catalog.ts, px-library.ts,
// px-tech.ts, px-import.ts): the shops' role only reads, staff add and hide, a BaziX shop has no part in it, the
// search answers from an index, a file is sent a piece at a time, several statements of one staff action are one
// transaction, and an import's line in staff_log carries the server's own counts.
// (docs/TEAM-RETURN-2026-12-06.md 4.7–4.10.)
//
//   npm run test:db
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { startTempPostgres } from '../../tools/pg-temp.mjs';
import { migrate } from '../../server/db/migrate.ts';
import { withShop } from '../../server/lib/db.ts';
import { createShop, readFixture } from '../../server/lib/seed.ts';
import { forgetCatalogHead, importCatalog, proxShop, searchCatalog, setCatalogActive } from '../../server/lib/px-catalog.ts';
import { MAX_FILE_BYTES, PIECE, RANGE_MAX, fileOf, importLibrary, linkOf, putFile, removeFile, saveItem, searchLibrary, serveFile, setLibraryActive } from '../../server/lib/px-library.ts';
import { importTech, searchTech, setTechActive, shopTech } from '../../server/lib/px-tech.ts';
import { importChunk, importDone, inTx, staffLog } from '../../server/lib/staff-api.ts';

let db, ownerPool, appPool, staffPool;

before(async () => {
  db = await startTempPostgres();
  const c = new pg.Client({ connectionString: db.url });
  await c.connect();
  await c.query('create role drivego_staff login');
  await c.end();
  await migrate(db.url);
  ownerPool = new pg.Pool({ connectionString: db.url });
  appPool = new pg.Pool({ connectionString: db.url.replace('//drivego@', '//drivego_app@') });
  staffPool = new pg.Pool({ connectionString: db.url.replace('//drivego@', '//drivego_staff@') });
});
after(async () => {
  await ownerPool?.end();
  await appPool?.end();
  await staffPool?.end();
  await db?.stop();
});

const fixture = name => readFixture(new URL(`../fixtures/${name}.json`, import.meta.url));
const refused = (pool, sql, args = []) => assert.rejects(pool.query(sql, args), e => e.code === '42501', sql);
const staff = login => ({ tokenHash: Buffer.alloc(0), stage: 'full', staff: { login } });
const logOf = async action => (await ownerPool.query('select login, actor, address, detail from staff_log where action = $1 order by id', [action])).rows;
// The plan of a statement that may neither read the whole table nor walk an ordinary index: does the search index answer it?
const plan = async (sql, args) => {
  const c = await ownerPool.connect();
  try {
    await c.query('begin');
    await c.query('set local enable_seqscan = off');
    await c.query('set local enable_indexscan = off');   // not by walking another index and filtering: the search index itself (a bitmap scan)
    const { rows } = await c.query(`explain ${sql}`, args);
    await c.query('rollback');
    return rows.map(r => r['QUERY PLAN']).join('\n');
  } finally { c.release(); }
};

describe('ร้าน Biz ไม่มีส่วนในคลังกลาง', () => {
  test('ร้าน BaziX ถูกปฏิเสธ (เส้นทาง /api/catalog, /api/library, /api/techspec ตอบ 403) ร้าน ProX และ Franchise ใช้ได้', async () => {
    const shops = {};
    for (const pkg of ['biz', 'prox', 'franchise']) shops[pkg] = (await createShop(ownerPool, { code: `PX-${pkg}`, pkg, data: fixture(`${pkg}-trial`) })).shopId;
    const ask = pkg => withShop(appPool, shops[pkg], '*', c => proxShop(c));
    assert.equal(await ask('biz'), false);
    assert.equal(await ask('prox'), true);
    assert.equal(await ask('franchise'), true);
  });
});

describe('คลังกลาง ProX (px_catalog)', () => {
  test('ทีมงานนำเข้า แก้ และซ่อนได้ แอปของร้านอ่านได้อย่างเดียว', async () => {
    const r = await importCatalog(staffPool, [
      ['PX-CF01', 'กรองแอร์ Toyota Revo', '87139-0K060', 'Denso', 'กรองแอร์', 'ชิ้น'],
      ['PX-OF02', 'กรองน้ำมันเครื่อง Isuzu D-Max', '8-98165071-0', 'Isuzu', 'กรองน้ำมันเครื่อง', 'ชิ้น'],
      ['px-cf01', 'กรองแอร์ Toyota Revo (ใหม่)', '87139-0K060', 'Denso', 'กรองแอร์', 'ชิ้น'],   // the same code again: the last one wins
      ['', 'ไม่มีรหัส'], ['PX-X', ''], 'not a row',
    ]);
    assert.deepEqual(r, { added: 2, updated: 0, same: 0, skipped: 4 });
    assert.deepEqual(await importCatalog(staffPool, [['PX-OF02', 'กรองน้ำมันเครื่อง Isuzu D-Max', '8-98165071-0', 'Isuzu', 'กรองน้ำมันเครื่อง', 'ชิ้น'], ['PX-CF01', 'กรองแอร์ Revo', '', '', '', '']]),
      { added: 0, updated: 1, same: 1, skipped: 0 });
    await assert.rejects(importCatalog(staffPool, 'x'), { status: 400 });
    await assert.rejects(importCatalog(staffPool, Array(5001).fill(['a', 'b'])), { status: 400 });

    const seen = await searchCatalog(appPool, {});
    assert.deepEqual(seen.rows.map(x => [x.code, x.name]), [['px-cf01', 'กรองแอร์ Revo'], ['PX-OF02', 'กรองน้ำมันเครื่อง Isuzu D-Max']]);
    assert.deepEqual([seen.total, seen.all, seen.newCount, seen.cats], [2, 2, 2, ['กรองน้ำมันเครื่อง']]);
    assert.ok(!('active' in seen.rows[0]), 'a shop is not told what is hidden');
    assert.equal((await searchCatalog(appPool, { since: new Date(Date.now() + 60_000).toISOString() })).newCount, 0, 'nothing new since a minute from now');
    assert.equal((await searchCatalog(appPool, { since: '2020-01-01' })).newCount, 2);

    assert.deepEqual(await setCatalogActive(staffPool, 'PX-OF02', false), { changed: 1 });
    assert.deepEqual(await setCatalogActive(staffPool, 'PX-OF02', false), { changed: 0 });
    const after = await searchCatalog(appPool, {});
    assert.deepEqual([after.rows.map(x => x.code), after.all, after.cats], [['px-cf01'], 1, []], 'hidden from shops at once (the kept counts are forgotten)');
    assert.equal((await searchCatalog(staffPool, { all: true })).rows.length, 2, 'staff see hidden rows');

    for (const sql of ["insert into px_catalog (code, name) values ('x', 'y')", "update px_catalog set name = 'z'", 'delete from px_catalog'])
      await refused(appPool, sql);
    await refused(staffPool, 'delete from px_catalog');
  });

  test('ค้นหาตอบจาก index (ไม่ไล่อ่านทั้งตาราง) และอักขระ % _ ถูกค้นเป็นตัวมันเอง', async () => {
    const { rows } = await ownerPool.query("select indexname from pg_indexes where tablename in ('px_catalog', 'px_library') and indexname like '%_search_trgm' order by 1");
    assert.deepEqual(rows.map(r => r.indexname), ['px_catalog_search_trgm', 'px_library_search_trgm'], 'migration 0016: pg_trgm must be there');
    const many = Array.from({ length: 3000 }, (_, i) => [`BULK-${String(i).padStart(5, '0')}`, `อะไหล่ทดสอบ ${i} item${i}`, `OEM${i}`, i % 2 ? 'Bosch' : 'Denso', `หมวด ${i % 7}`, 'ชิ้น']);
    assert.equal((await importCatalog(staffPool, many)).added, 3000);
    await importCatalog(staffPool, [['PCT-1', '100% แท้ under_score', '', '', '', '']]);
    await ownerPool.query('analyze px_catalog');
    // The statements searchCatalog makes: the count and the page.
    const cond = "from px_catalog where active and search like $1";
    for (const sql of [`select count(*) ${cond}`, `select code ${cond} order by lower(code) limit 10 offset 0`])
      assert.match(await plan(sql, ['%item2999%']), /px_catalog_search_trgm/, sql);
    assert.match(await plan("select count(*) from px_library where active and search like $1", ['%r-1234yf%']), /px_library_search_trgm/);

    forgetCatalogHead();
    const hit = await searchCatalog(appPool, { q: 'ITEM2999 bosch' });
    assert.deepEqual(hit.rows.map(x => x.code), ['BULK-02999']);
    assert.equal((await searchCatalog(appPool, { q: 'item2999 denso' })).total, 0, 'every word must be there');
    assert.deepEqual((await searchCatalog(appPool, { q: '100%' })).rows.map(x => x.code), ['PCT-1'], '% is not a wildcard');
    assert.deepEqual((await searchCatalog(appPool, { q: 'under_score' })).rows.map(x => x.code), ['PCT-1']);
    assert.equal((await searchCatalog(appPool, { q: 'underXscore' })).total, 0, '_ is not a wildcard');
    const page = await searchCatalog(appPool, { q: 'bulk', size: 50, page: 2 });
    assert.deepEqual([page.total, page.pages, page.page, page.rows.length, page.rows[0].code], [3000, 60, 2, 50, 'BULK-00050']);

    // The counts every search shares are kept a minute: a search does not count the table again.
    const c = await appPool.connect();
    const seen = [];
    const spy = { query: (sql, args) => { seen.push(String(sql)); return c.query(sql, args); } };
    try {
      await searchCatalog(spy, { q: 'bulk' });
      await searchCatalog(spy, { q: 'bulk-000', since: '2020-01-01' });
    } finally { c.release(); }
    assert.equal(seen.filter(s => /distinct cat/.test(s)).length, 0, 'categories come from the kept answer');
    assert.equal(seen.filter(s => /max\(added_at\)/.test(s)).length, 0);
    assert.equal(seen.length, 5, 'count + page for each search, and what is new since the user last looked');
  });
});

describe('ห้องข้อมูลเทคนิค (px_library, px_library_files)', () => {
  test('ลิงก์ภายนอกต้องเป็น http หรือ https', async () => {
    assert.equal(linkOf(' https://example.com/a b '), 'https://example.com/a%20b');
    assert.equal(linkOf('http://example.com'), 'http://example.com/');
    assert.equal(linkOf(''), '');
    for (const bad of ['javascript:alert(1)', 'data:text/html,<script>1</script>', 'file:///etc/passwd', 'ftp://x/y', 'example.com', ' JaVaScRiPt:alert(1)', 'vbscript:x'])
      assert.throws(() => linkOf(bad), { status: 400 }, bad);
    await assert.rejects(saveItem(staffPool, { kind: 'doc', title: 'ลิงก์ไม่ดี', link: 'javascript:alert(1)' }), { status: 400 });
    const r = await importLibrary(staffPool, [['คลิป', 'คลิปลิงก์ดี', 'แอร์', '', 'https://example.com/v'], ['เอกสาร', 'ลิงก์ไม่ดี', '', '', 'javascript:alert(1)'], ['?', 'x', '', '', '']]);
    assert.deepEqual(r, { added: 1, updated: 0, same: 0, skipped: 2 });
    assert.equal((await ownerPool.query("select count(*)::int as n from px_library where link !~ '^https?://' and link <> ''")).rows[0].n, 0);
  });

  test('ทีมงานเพิ่ม แก้ ซ่อน ใส่และถอดไฟล์ได้ แอปของร้านอ่านได้อย่างเดียวและไม่เห็นรายการที่ซ่อน', async () => {
    const { id } = await saveItem(staffPool, { kind: 'doc', title: 'คู่มือเติมน้ำยาแอร์ R-1234yf', cat: 'ระบบแอร์', body: 'ขั้นตอน…', link: '' });
    assert.deepEqual(await saveItem(staffPool, { id, kind: 'doc', title: 'คู่มือเติมน้ำยาแอร์ R-1234yf', cat: 'ระบบแอร์', body: 'ขั้นตอนใหม่', link: 'https://example.com/doc' }), { id, added: false });
    await assert.rejects(saveItem(staffPool, { id: 999999, kind: 'doc', title: 'x' }), /no such item/);
    await assert.rejects(putFile(staffPool, id, { name: 'clip.mp4', bytes: Buffer.from('x') }), /clips are links/);
    await assert.rejects(putFile(staffPool, id, { name: 'setup.exe', bytes: Buffer.from('MZ') }), /not a doc file/);
    await assert.rejects(putFile(staffPool, id, { name: 'a.pdf', bytes: Buffer.alloc(0) }), /empty/);
    await assert.rejects(putFile(staffPool, id, { name: 'a.pdf', bytes: Buffer.alloc(MAX_FILE_BYTES + 1) }), /too large/);
    assert.deepEqual(await putFile(staffPool, id, { name: 'dir/คู่มือ.PDF', bytes: Buffer.from('%PDF-1.4 test') }), { fname: 'dir_คู่มือ.PDF', mime: 'application/pdf', size: 13 });
    await assert.rejects(saveItem(staffPool, { id, kind: 'clip', title: 'เปลี่ยนชนิด' }), /remove the file first/);

    const seen = await searchLibrary(appPool, { q: 'r-1234yf' });
    assert.deepEqual(seen.rows.map(x => [x.id, x.fname, x.mime, x.size, x.link]), [[id, 'dir_คู่มือ.PDF', 'application/pdf', 13, 'https://example.com/doc']]);
    const f = await fileOf(appPool, id);
    assert.equal((await f.read()).toString(), '%PDF-1.4 test');
    for (const sql of ["insert into px_library (kind, title) values ('doc', 'x')", "update px_library set title = 'z'", 'delete from px_library', 'delete from px_library_files', "update px_library_files set bytes = ''"])
      await refused(appPool, sql);

    assert.deepEqual(await setLibraryActive(staffPool, id, false), { changed: 1 });
    assert.equal((await searchLibrary(appPool, { q: 'r-1234yf' })).total, 0);
    assert.equal(await fileOf(appPool, id), null, 'a hidden item\'s file is not served to shops');
    assert.ok(await fileOf(staffPool, id, { all: true }));
    await setLibraryActive(staffPool, id, true);
    assert.deepEqual(await removeFile(staffPool, id), { changed: 1 });
    assert.equal(await fileOf(appPool, id), null);
    assert.equal((await searchLibrary(appPool, { q: 'r-1234yf' })).rows[0].fname, '');
  });

  test('ไฟล์ บรรทัดของรายการ และประวัติทีมงาน บันทึกพร้อมกันทั้งหมดหรือไม่บันทึกเลย', async () => {
    const { id } = await saveItem(staffPool, { kind: 'doc', title: 'รายการทดสอบ transaction' });
    const s = staff('amy');
    // The log's line cannot be written (an action that is no text): nothing of the upload stays.
    await assert.rejects(inTx(staffPool, async c => {
      await putFile(c, id, { name: 'a.pdf', bytes: Buffer.from('%PDF first') });
      await c.query('insert into staff_log (login, actor, action) values ($1, $2, null)', ['amy', 'web:amy']);
    }));
    assert.equal((await ownerPool.query('select count(*)::int as n from px_library_files where id = $1', [id])).rows[0].n, 0);
    assert.equal((await ownerPool.query('select fname from px_library where id = $1', [id])).rows[0].fname, '');
    // And when it can: the three together.
    await inTx(staffPool, async c => {
      const r = await putFile(c, id, { name: 'a.pdf', bytes: Buffer.from('%PDF first') });
      await staffLog(c, s, '10.1.1.1')('library-file', { id, file: r.fname, size: r.size });
    });
    assert.deepEqual((await logOf('library-file')).at(-1), { login: 'amy', actor: 'web:amy', address: '10.1.1.1', detail: { id, file: 'a.pdf', size: 10 } });
    assert.equal((await ownerPool.query('select fname from px_library where id = $1', [id])).rows[0].fname, 'a.pdf');
  });

  // ก16 (the owner, 2026-12-08): a clip is a link, a document's file is at most 5 MB.
  test('ไฟล์ละไม่เกิน 5 MB · คลิปเป็นลิงก์ แนบวิดีโอหรือไฟล์เสียงไม่ได้ แม้เปลี่ยนชื่อไฟล์', async () => {
    assert.equal(MAX_FILE_BYTES, 5 * 1024 * 1024);
    const { id } = await saveItem(staffPool, { kind: 'doc', title: 'ไฟล์ 5 MB ทดสอบ' });
    const pdf = Buffer.alloc(MAX_FILE_BYTES, 0x20);
    pdf.write('%PDF-1.4\n');
    assert.deepEqual(await putFile(staffPool, id, { name: 'big.pdf', bytes: pdf }), { fname: 'big.pdf', mime: 'application/pdf', size: MAX_FILE_BYTES });
    await assert.rejects(putFile(staffPool, id, { name: 'big.pdf', bytes: Buffer.concat([pdf, Buffer.from(' ')]) }), { status: 400, message: 'file: too large' });
    for (const [name, bytes] of [['clip.mp4', Buffer.from('anything')], ['clip.MOV', Buffer.from('x')], ['voice.mp3', Buffer.from('x')],
      ['manual.pdf', Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypisom')])],   // an MP4 renamed
      ['scan.jpg', Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(8)])]])      // a WebM renamed
      await assert.rejects(putFile(staffPool, id, { name, bytes }), { status: 400, message: 'file: clips are links' }, name);
    assert.equal((await ownerPool.query('select fname, size from px_library where id = $1', [id])).rows[0].size, MAX_FILE_BYTES, 'the file put in before stays');

    // A clip takes no file at all, not even a document's: its link is what the shops open.
    const clip = await saveItem(staffPool, { kind: 'clip', title: 'คลิปเป็นลิงก์ทดสอบ', cat: 'ระบบแอร์', link: 'https://youtu.be/abcdefghijk' });
    await assert.rejects(putFile(staffPool, clip.id, { name: 'notes.pdf', bytes: Buffer.from('%PDF-1.4') }), { status: 400, message: 'file: clips are links' });
    await assert.rejects(saveItem(staffPool, { kind: 'clip', title: 'ลิงก์ไม่ใช่เว็บ', link: 'file:///C:/clip.mp4' }), { status: 400, message: /^link: / });
    assert.equal((await ownerPool.query("select count(*)::int as n from px_library_files where id = $1", [clip.id])).rows[0].n, 0);
  });

  test('ร้านอ่านคลิปที่เป็นลิงก์ได้ แต่เขียนหรือแก้ไม่ได้', async () => {
    const { id } = await saveItem(staffPool, { kind: 'clip', title: 'คลิปลิงก์ให้ร้านเห็น', cat: 'EV', body: 'ดูก่อนถอดแบต', link: 'https://drive.google.com/file/d/abc/view' });
    const seen = await searchLibrary(appPool, { q: 'คลิปลิงก์ให้ร้านเห็น', kind: 'clip' });
    assert.deepEqual(seen.rows.map(x => [x.id, x.kind, x.cat, x.link, x.fname, x.size]), [[id, 'clip', 'EV', 'https://drive.google.com/file/d/abc/view', '', 0]]);
    assert.equal(await fileOf(appPool, id), null, 'nothing to stream: the shop opens the link');
    for (const sql of [`update px_library set link = 'javascript:alert(1)' where id = ${id}`, `update px_library set active = false where id = ${id}`,
      "insert into px_library (kind, title, link) values ('clip', 'ร้านเพิ่มเอง', 'https://example.com/v')", `delete from px_library where id = ${id}`,
      `insert into px_library_files (id, bytes) values (${id}, 'x')`])
      await refused(appPool, sql);
    // Through a shop's own session too (the API's role and its shop setting).
    const { shopId } = await createShop(ownerPool, { code: 'PX-link-reader', pkg: 'prox', data: fixture('prox-trial') });
    const inside = await withShop(appPool, shopId, '*', async c => (await searchLibrary(c, { q: 'คลิปลิงก์ให้ร้านเห็น' })).rows.map(x => x.link));
    assert.deepEqual(inside, ['https://drive.google.com/file/d/abc/view']);
    await assert.rejects(withShop(appPool, shopId, '*', c => saveItem(c, { kind: 'clip', title: 'ร้านเพิ่มเอง', link: 'https://example.com/v' })), e => e.code === '42501');
    await assert.rejects(withShop(appPool, shopId, '*', c => saveItem(c, { id, kind: 'clip', title: 'คลิปลิงก์ให้ร้านเห็น', link: 'https://example.com/other' })), e => e.code === '42501');
    assert.equal((await ownerPool.query(`select link from px_library where id = $1`, [id])).rows[0].link, 'https://drive.google.com/file/d/abc/view');
  });

  test('ไฟล์ใหญ่ที่แนบไว้ก่อน 2026-12-08 (คลิปวิดีโอ เกิน 5 MB) ยังอยู่ อ่านและส่งทีละส่วน คำขอช่วงไบต์ได้ไม่เกิน 2 MB ต่อครั้ง', async () => {
    const { id } = await saveItem(staffPool, { kind: 'clip', title: 'คลิปใหญ่ทดสอบ' });
    const bytes = Buffer.alloc(6 * PIECE + 12345);
    for (let i = 0; i < bytes.length; i += 4099) bytes.writeUInt32LE(i, Math.min(i, bytes.length - 4));
    assert.ok(bytes.length > MAX_FILE_BYTES);
    await assert.rejects(putFile(staffPool, id, { name: 'big.mp4', bytes }), /clips are links/, 'cannot be put in now');
    // As the 25 MB upload of before put it in.
    await ownerPool.query('insert into px_library_files (id, bytes) values ($1, $2)', [id, bytes]);
    await ownerPool.query(`update px_library set fname = 'big.mp4', mime = 'video/mp4', size = $2 where id = $1`, [id, bytes.length]);
    // Staff can still change its text, and the file stays.
    assert.deepEqual(await saveItem(staffPool, { id, kind: 'clip', title: 'คลิปใหญ่ทดสอบ', link: 'https://youtu.be/abcdefghijk' }), { id, added: false });
    assert.equal((await searchLibrary(appPool, { q: 'คลิปใหญ่ทดสอบ' })).rows[0].size, bytes.length);
    const f = await fileOf(appPool, id, { bytes: appPool });
    const asked = [];
    const counted = { ...f, read: range => { asked.push(range); return f.read(range); } };
    const url = `http://shop.test/api/library/${id}`;

    const whole = await serveFile(new Request(url), counted);
    assert.equal(whole.status, 200);
    assert.equal(whole.headers.get('content-length'), String(bytes.length));
    assert.equal(whole.headers.get('content-type'), 'video/mp4');
    assert.match(whole.headers.get('content-security-policy'), /^sandbox;/);
    assert.equal(asked.length, 1, 'only the first piece is read before the browser takes any');
    assert.ok(Buffer.from(await whole.arrayBuffer()).equals(bytes), 'the pieces make the file');
    assert.deepEqual(asked, [...[0, 1, 2, 3, 4, 5].map(i => [i * PIECE, PIECE]), [6 * PIECE, 12345]], 'never the whole file at once');

    asked.length = 0;
    const part = await serveFile(new Request(url, { headers: { range: 'bytes=100-' } }), counted);
    assert.equal(part.status, 206);
    assert.equal(part.headers.get('content-range'), `bytes 100-${100 + RANGE_MAX - 1}/${bytes.length}`);
    assert.ok(Buffer.from(await part.arrayBuffer()).equals(bytes.subarray(100, 100 + RANGE_MAX)));
    assert.deepEqual(asked, [[100, RANGE_MAX]]);
    const tail = await serveFile(new Request(url, { headers: { range: 'bytes=-500' } }), counted);
    assert.equal(tail.headers.get('content-range'), `bytes ${bytes.length - 500}-${bytes.length - 1}/${bytes.length}`);
    assert.ok(Buffer.from(await tail.arrayBuffer()).equals(bytes.subarray(bytes.length - 500)));
    assert.equal((await serveFile(new Request(url, { headers: { range: `bytes=${bytes.length}-` } }), counted)).status, 416);
    assert.equal((await serveFile(new Request(url, { headers: { 'if-none-match': whole.headers.get('etag') } }), counted)).status, 304);
    assert.equal((await ownerPool.query("select attstorage from pg_attribute where attrelid = 'px_library_files'::regclass and attname = 'bytes'")).rows[0].attstorage, 'e', 'kept uncompressed: a piece is read without the whole');
    // It can be taken away (and then not put in again).
    assert.deepEqual(await removeFile(staffPool, id), { changed: 1 });
    assert.equal(await fileOf(appPool, id), null);
  });
});

describe('สเปคเทคนิค (px_tech)', () => {
  test('ทีมงานนำเข้าและซ่อนได้ ร้านเห็นตามลำดับไฟล์ แอปของร้านอ่านได้อย่างเดียว', async () => {
    const r = await importTech(staffPool, [
      ['Toyota Yaris Ativ 2023', 'R-1234yf', '380±20', 'ND-OIL 12', 'LN1', '87139-0D090', ''],
      ['Honda City 2020', 'R-134a', '400', 'ND-OIL 8', 'B20', '80292-T5A-J01', 'เทอร์โบ'],
      ['honda city 2020', 'R-134a', '410', 'ND-OIL 8', 'B20', '80292-T5A-J01', 'เทอร์โบ'],
      ['', 'R-134a'],
    ]);
    assert.deepEqual(r, { added: 2, updated: 0, same: 0, skipped: 2 });
    assert.deepEqual((await shopTech(appPool)).rows.map(x => [x.model, x.grams]), [['Toyota Yaris Ativ 2023', '380±20'], ['honda city 2020', '410']]);
    assert.deepEqual(await importTech(staffPool, [['Honda City 2020', 'R-134a', '410', 'ND-OIL 8', 'B20', '80292-T5A-J01', 'เทอร์โบ']]), { added: 0, updated: 1, same: 0, skipped: 0 });
    assert.deepEqual(await setTechActive(staffPool, 'HONDA CITY 2020', false), { changed: 1 });
    assert.deepEqual((await shopTech(appPool)).rows.map(x => x.model), ['Toyota Yaris Ativ 2023']);
    const all = await searchTech(staffPool, { q: 'city' });
    assert.deepEqual([all.total, all.all, all.rows[0].active], [1, 1, false]);
    for (const sql of ["insert into px_tech (model) values ('x')", "update px_tech set ref = 'z'", 'delete from px_tech']) await refused(appPool, sql);
    await refused(staffPool, 'delete from px_tech');
  });
});

describe('ประวัติการนำเข้าของทีมงาน (staff_log)', () => {
  test('ตัวเลขในประวัติเป็นของ server ที่นับจากแต่ละชุด ไม่ใช่ตัวเลขที่เบราว์เซอร์ส่งมา', async () => {
    const s = staff('nok');
    const one = await (await importChunk(staffPool, s, '10.2.2.2', 'techspec', [['Mazda 2 2022', 'R-134a'], ['Mazda 3 2022', 'R-1234yf'], ['', 'x']], importTech)).json();
    assert.deepEqual(one, { added: 2, updated: 0, same: 0, skipped: 1 });
    await importChunk(staffPool, s, '10.2.2.2', 'techspec', [['Mazda 2 2022', 'R-134a'], ['Mazda 3 2022', 'R-134a']], importTech);
    assert.deepEqual(await logOf('techspec-import'), [], 'nothing in the log until the import is done');
    // The browser says a million rows were added.
    const done = await (await importDone(staffPool, s, '10.2.2.2', 'techspec', { file: 'tech.csv', rows: 1000000, added: 1000000, updated: 7, same: 7, skipped: 7 })).json();
    const counted = { file: 'tech.csv', rows: 5, added: 2, updated: 1, same: 1, skipped: 1, chunks: 2, counted: 'server' };
    assert.deepEqual(done, { ok: true, ...counted });
    assert.deepEqual(await logOf('techspec-import'), [{ login: 'nok', actor: 'web:nok', address: '10.2.2.2', detail: counted }]);
    // "done" with nothing imported: the log says that nothing was counted, and none of the browser's numbers.
    await importDone(staffPool, s, '10.2.2.2', 'techspec', { file: 'again.csv', rows: 9, added: 9 });
    assert.deepEqual((await logOf('techspec-import')).at(-1).detail, { file: 'again.csv', counted: false });
    // Another staff member's import of the same list is counted apart.
    await importChunk(staffPool, staff('lek'), '', 'techspec', [['Nissan Almera 2021', 'R-134a']], importTech);
    await importChunk(staffPool, s, '', 'techspec', [['Nissan Kicks 2021', 'R-134a']], importTech);
    assert.equal((await (await importDone(staffPool, staff('lek'), '', 'techspec', { file: 'l.csv' })).json()).added, 1);
    assert.equal((await (await importDone(staffPool, s, '', 'techspec', { file: 'n.csv' })).json()).added, 1);
  });
});
