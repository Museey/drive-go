// น้องโก ทั้งเส้นทางโดยไม่ต่อ LINE หรือ Claude จริง (PLAN-line-chatbot-2026-12-10.md ขั้น 4): event ของ LINE → บอต
// (server/lib/line-bot.ts) → Claude จำลอง (tests/support/claude-mock.ts ผ่าน help.ts ตัวจริง) → LINE จำลอง
// (tests/support/line-mock.ts) บนฐานข้อมูลชั่วคราวที่ migrate แล้ว (0017_line_help.sql)
//
//   npm run test:db
import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { startTempPostgres } from '../../tools/pg-temp.mjs';
import { migrate } from '../../server/db/migrate.ts';
import { readEvents } from '../../server/lib/line-core.ts';
import { forgetToken, lineConfig } from '../../server/lib/line.ts';
import { bot, handleEvents } from '../../server/lib/line-bot.ts';
import { ask } from '../../server/lib/help.ts';
import { purgeHelp } from '../../server/lib/help-purge.ts';
import { TEXT, POSTBACK, quotaKey } from '../../server/lib/help-core.ts';
import { ev, lineEnv, lineMock, userId } from '../support/line-mock.ts';
import { claudeMock, reply } from '../support/claude-mock.ts';

let db, ownerPool, appPool, staffPool, line, claude;
const notified = [];
const env = {};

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
  line = await lineMock();
  claude = await claudeMock();
  process.env.ANTHROPIC_API_KEY = 'sk-ant-test-not-real';
  process.env.ANTHROPIC_BASE_URL = claude.url;
});
after(async () => {
  delete process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_BASE_URL;
  await ownerPool?.end(); await appPool?.end(); await staffPool?.end();
  await line?.close(); await claude?.close();
  await db?.stop();
});
beforeEach(async () => {
  await ownerPool.query('truncate line_chat, line_quota, line_handoff, help_log, help_approved, line_events restart identity cascade');
  await ownerPool.query('delete from errors');
  line.calls.length = 0; claude.requests.length = 0; notified.length = 0;
  claude.script = () => reply('เมนู «09 งานบุคคล» › «+ เพิ่มพนักงาน» แล้วกด «บันทึก» ครับ');
  for (const k of Object.keys(env)) delete env[k];
  forgetToken();
});

const handler = (more = {}) => bot({ db: appPool, line: lineConfig(lineEnv(line)), ask, notify: async h => { notified.push(h); }, env, ...more });
const send = (events, h = handler()) => handleEvents(() => appPool, readEvents({ events }), h);
const lastReply = () => { const r = line.replies(); return r[r.length - 1]; };
const textOf = m => m?.messages?.map(x => x.text).join('\n') ?? '';
const quick = m => m.messages[0].quickReply?.items.map(i => i.action.label) ?? [];
const rows = async (sql, v = []) => (await ownerPool.query(sql, v)).rows;
const U1 = userId(1), U2 = userId(2);

describe('น้องโก: ถาม ตอบ ยังไม่เข้าใจ ส่งต่อทีม', () => {
  test('ถามแล้วตอบด้วย Sonnet มีปุ่มใต้คำตอบ ข้อความ AI ขึ้นครั้งแรกของวันเท่านั้น และไม่มี userId ไปถึง Anthropic', async () => {
    await send([ev.text(U1, 'เพิ่มพนักงานยังไง')]);
    let r = lastReply();
    assert.match(textOf(r), /09 งานบุคคล/);
    assert.ok(textOf(r).includes(TEXT.notice));
    assert.deepEqual(quick(r), [TEXT.confused, TEXT.human]);
    assert.ok(line.calls.some(c => c.path === '/v2/bot/chat/loading/start'));
    await send([ev.text(U1, 'แล้วตั้งรหัสผ่านให้พนักงานล่ะ')]);
    assert.ok(!textOf(lastReply()).includes(TEXT.notice));
    assert.equal(claude.requests.length, 2);
    const [a, b] = claude.requests.map(x => x.body);
    assert.equal(a.model, 'claude-sonnet-5-5');
    assert.equal(a.output_config.effort, 'low');
    assert.equal(a.output_config.format.type, 'json_schema');
    assert.equal(a.fallbacks, 'default');
    assert.match(claude.requests[0].headers['anthropic-beta'], /server-side-fallback-2026-07-01/);
    // The system prompt is the same on every request, the manual cached an hour.
    assert.deepEqual(a.system, b.system);
    assert.equal(a.system[1].cache_control.ttl, '1h');
    // The second request carries the chat so far.
    assert.deepEqual(b.messages.map(m => m.role), ['user', 'assistant', 'user']);
    // Nothing that names the person.
    for (const x of claude.requests) assert.ok(!JSON.stringify(x).includes(U1.slice(1)), 'LINE user id sent to Anthropic');
    // The log: the question, the answer, no user id; the counters by a hash, never the id.
    const log = await rows('select * from help_log order by id');
    assert.equal(log.length, 2);
    assert.equal(log[0].model, 'claude-sonnet-5-5');
    assert.equal(log[0].action, 'answer');
    assert.ok(Number(log[0].cost_usd) > 0);
    assert.ok(!JSON.stringify(log).includes(U1));
    assert.deepEqual((await rows('select who, n from line_quota order by who')).map(x => [x.who, x.n]), [['*', 2], [quotaKey(U1), 2]]);
  });

  test('ยังไม่เข้าใจ → Opus ตอบใหม่ → ยังไม่เข้าใจอีก → ส่งต่อทีม บอตเงียบ จนลูกค้ากดถามน้องโกต่อ', async () => {
    await send([ev.text(U1, 'จ่ายเงินเดือนยังไง')]);
    await send([ev.postback(U1, POSTBACK.confused)]);
    assert.equal(claude.requests[1].body.model, 'claude-opus-5-5');
    assert.equal(claude.requests[1].body.output_config.effort, 'medium');
    assert.equal(claude.requests[1].body.messages.at(-1).content.at(-1).text, TEXT.confused);
    assert.equal((await rows('select confused from help_log order by id'))[0].confused, true);
    await send([ev.postback(U1, POSTBACK.confused)]);
    assert.equal(claude.requests.length, 2, 'the third round is the team, not Claude');
    assert.match(textOf(lastReply()), new RegExp(TEXT.thirdRound));
    assert.deepEqual(quick(lastReply()), [TEXT.resume]);
    assert.equal(notified.length, 1);
    assert.equal(notified[0].reason, 'confused');
    assert.match(notified[0].note, /จ่ายเงินเดือนยังไง/);
    // Quiet while the team has it: no answer, no Claude.
    const before = line.calls.length;
    await send([ev.text(U1, 'ฮัลโหล')]);
    // The buttons under older answers are quiet too: no second handoff, no Claude.
    await send([ev.postback(U1, POSTBACK.confused)]);
    await send([ev.postback(U1, POSTBACK.human)]);
    assert.equal(line.calls.length, before);
    assert.equal(claude.requests.length, 2);
    assert.equal(notified.length, 1);
    // "ถามน้องโกต่อ": Sonnet again.
    await send([ev.postback(U1, POSTBACK.resume)]);
    assert.equal(textOf(lastReply()), TEXT.resumed);
    await send([ev.text(U1, 'ทำใบเสนอราคายังไง')]);
    assert.equal(claude.requests.at(-1).body.model, 'claude-sonnet-5-5');
  });

  test('คำถามใหม่หลัง Opus ตอบ (เรื่องอื่น) กลับไปเริ่มที่ Sonnet · ถามกลับไม่นับรอบ', async () => {
    claude.script = (_r, n) => n === 1 ? reply('ใช้แพ็กเกจไหนครับ', { action: 'ask' }) : reply('ตอบ', { sameTopic: n === 3 });
    await send([ev.text(U1, 'เพิ่มสาขาได้ไหม')]);
    assert.deepEqual(quick(lastReply()), [TEXT.human], 'an ask has only คุยกับเจ้าหน้าที่');
    await send([ev.text(U1, 'ProX')]);
    assert.equal(claude.requests[1].body.model, 'claude-sonnet-5-5');
    await send([ev.postback(U1, POSTBACK.confused)]);
    assert.equal(claude.requests[2].body.model, 'claude-opus-5-5');
    await send([ev.text(U1, 'ยังทำไม่ได้')]);   // same topic (sameTopic true): Opus keeps it
    assert.equal(claude.requests[3].body.model, 'claude-opus-5-5');
    await send([ev.text(U1, 'อีกเรื่อง ทำใบวางบิลยังไง')]); // the answer before said new topic → Sonnet
    assert.equal(claude.requests[4].body.model, 'claude-sonnet-5-5');
  });

  test('Claude ส่งต่อทีมเอง (เรื่องเงิน): ทีมได้แจ้งพร้อมสรุปที่ไม่มีเบอร์ บอตเงียบ ทีมปิดเรื่องแล้วตอบได้อีก', async () => {
    claude.script = () => reply('เรื่องค่าบริการทีมจะช่วยดูครับ', { action: 'handoff', handoffReason: 'money', teamNote: 'ถามราคาต่ออายุ โทร 0812345678' });
    await send([ev.text(U1, 'ต่ออายุเท่าไหร่ โทรกลับ 081-234-5678')]);
    assert.match(textOf(lastReply()), new RegExp(TEXT.handedOver));
    assert.equal(notified[0].reason, 'money');
    assert.ok(!notified[0].note.includes('0812345678'), notified[0].note);
    const log = await rows('select question, action, reason from help_log');
    assert.deepEqual([log[0].action, log[0].reason], ['handoff', 'money']);
    assert.ok(!log[0].question.includes('081-234-5678'), log[0].question);
    await send([ev.text(U1, 'อยู่ไหม')]);
    assert.equal(claude.requests.length, 1);
    // Staff close it on /ops (the tab), as drivego_staff.
    await staffPool.query("update line_handoff set closed_at = now(), closed_by = 'staff1' where closed_at is null");
    claude.script = () => reply('ตอบ');
    await send([ev.text(U1, 'ขอบคุณครับ แล้วพิมพ์ใบเสร็จยังไง')]);
    assert.equal(claude.requests.length, 2);
  });

  test('กดคุยกับเจ้าหน้าที่: ส่งต่อทันทีโดยไม่ถาม Claude', async () => {
    await send([ev.text(U1, 'ทำบัญชีแยกประเภทยังไง')]);
    await send([ev.postback(U1, POSTBACK.human)]);
    assert.equal(claude.requests.length, 1);
    assert.equal(notified[0].reason, 'human');
    assert.match(textOf(lastReply()), new RegExp(TEXT.handedOver));
  });
});

describe('น้องโก: รูป สติกเกอร์ ข้อความชนิดอื่น ส่งซ้ำ', () => {
  test('รูปหน้าจอไปถึง Claude เป็นรูป (ไม่เก็บ) · รูปเปิดไม่ได้ตอบว่าเปิดไม่ได้โดยไม่ถาม Claude', async () => {
    line.pictures.set('9001', { type: 'image/png', data: Buffer.from('fake png') });
    claude.script = () => reply('หน้านี้คือหน้าเข้าสู่ระบบครับ', { imageNote: 'หน้าเข้าสู่ระบบ ขึ้นรหัสผิด' });
    await send([ev.image(U1, '9001')]);
    const content = claude.requests[0].body.messages.at(-1).content;
    assert.equal(content[0].type, 'image');
    assert.equal(content[0].source.data, Buffer.from('fake png').toString('base64'));
    const log = (await rows('select had_image, image_note from help_log'))[0];
    assert.deepEqual([log.had_image, log.image_note], [true, 'หน้าเข้าสู่ระบบ ขึ้นรหัสผิด']);
    assert.ok(!JSON.stringify(await rows('select messages from line_chat')).includes('base64'));
    await send([ev.image(U1, '404404')]);
    assert.equal(textOf(lastReply()), TEXT.pictureUnreadable);
    assert.equal(claude.requests.length, 1);
  });

  test('สติกเกอร์ไม่ตอบ · เสียง/ไฟล์บอกว่าอ่านได้เฉพาะข้อความและรูป · LINE ส่ง event เดิมซ้ำตอบครั้งเดียว', async () => {
    await send([ev.sticker(U1)]);
    assert.equal(line.replies().length, 0);
    await send([{ ...ev.text(U1, ''), message: { id: '5', type: 'audio' } }]);
    assert.equal(textOf(lastReply()), TEXT.onlyTextAndPictures);
    const e = ev.text(U2, 'เพิ่มลูกค้ายังไง');
    await send([e]);
    await send([{ ...e, deliveryContext: { isRedelivery: true } }]);
    assert.equal(claude.requests.length, 1);
  });

  test('reply token หมดอายุ (LINE ตอบ 400) → ส่งแบบ push แทน', async () => {
    line.failNext('/v2/bot/message/reply', 400);
    await send([ev.text(U1, 'สำรองข้อมูลยังไง')]);
    assert.equal(line.pushes().length, 1);
    assert.equal(line.pushes()[0].to, U1);
  });
});

describe('น้องโก: เพดาน และเมื่อ Claude ใช้ไม่ได้', () => {
  test('เกินเพดานต่อคน → ส่งต่อทีมโดยไม่ถาม Claude · คนอื่นยังถามได้ · เกินเพดานรวม → ส่งต่อ', async () => {
    env.HELP_PER_USER_DAY = '2'; env.HELP_TOTAL_DAY = '3';
    await send([ev.text(U1, 'ข้อ 1')]);
    await send([ev.text(U1, 'ข้อ 2')]);
    await send([ev.text(U1, 'ข้อ 3')]);
    assert.equal(claude.requests.length, 2);
    assert.match(textOf(lastReply()), new RegExp(TEXT.limitUser));
    assert.equal(notified.at(-1).reason, 'limit');
    await send([ev.text(U2, 'ข้อ 1')]);
    assert.equal(claude.requests.length, 3);
    await send([ev.text(userId(3), 'ข้อ 1')]);
    assert.equal(claude.requests.length, 3);
    assert.match(textOf(lastReply()), new RegExp(TEXT.limitAll));
  });

  for (const [name, script] of [['Claude ล่ม (HTTP 500)', () => ({ status: 500 })], ['Claude ปฏิเสธ (refusal)', () => ({ stop: 'refusal' })],
    ['คำตอบไม่ตรงรูปแบบ', () => ({ raw: 'ไม่ใช่ JSON' })], ['คำตอบถูกตัด (max_tokens)', () => ({ stop: 'max_tokens' })]]) {
    test(`${name}: ลูกค้าได้ข้อความขอโทษ ทีมได้แจ้ง และ error ที่จดไม่มีข้อความแชตหรือ userId`, async () => {
      claude.script = script;
      await send([ev.text(U1, 'คำถามลับ 0899999999')]);
      assert.match(textOf(lastReply()), new RegExp(TEXT.sorry));
      assert.equal(notified[0].reason, 'error');
      const errs = await rows('select message, detail, path from errors');
      assert.equal(errs.length, 1);
      assert.match(errs[0].message, /^line claude: /);
      assert.ok(!JSON.stringify(errs).includes('คำถามลับ') && !JSON.stringify(errs).includes(U1));
      assert.equal((await rows('select action from help_log'))[0].action, 'error');
    });
  }

  test('ไม่ได้ตั้ง ANTHROPIC_API_KEY: ทุกคำถามส่งต่อทีม', async () => {
    await send([ev.text(U1, 'เพิ่มพนักงานยังไง')], handler({ ask: null }));
    assert.equal(claude.requests.length, 0);
    assert.match(textOf(lastReply()), new RegExp(TEXT.sorry));
    assert.match((await rows('select message from errors'))[0].message, /no ANTHROPIC_API_KEY/);
  });
});

describe('น้องโก: สิทธิ์ในฐานข้อมูล', () => {
  const refused = (pool, sql) => assert.rejects(pool.query(sql), e => e.code === '42501', sql);
  test('แอปเพิ่ม log ได้แต่อ่านกลับไม่ได้ · แก้คำตอบที่ทีมรับรองไม่ได้ · ทีมอ่าน log ได้แต่อ่านแชตและ userId ไม่ได้', async () => {
    await send([ev.text(U1, 'เพิ่มพนักงานยังไง')]);
    await refused(appPool, 'select question from help_log');
    await refused(appPool, 'select answer from help_log');
    await refused(appPool, "update help_log set answer = 'x'");
    await refused(appPool, "insert into help_approved (question, answer, by_staff) values ('q', 'a', 'x')");
    assert.equal((await staffPool.query('select question from help_log')).rows.length, 1);
    assert.equal((await staffPool.query('select * from line_chat')).rows.length, 0, 'staff see no chats (RLS)');
    assert.equal((await staffPool.query('select * from line_events')).rows.length, 0);
    await staffPool.query("insert into help_approved (question, answer, by_staff) values ('เพิ่มพนักงาน', 'เมนู 09', 'staff1')");
    await refused(staffPool, "update help_log set answer = 'x'");
    await refused(staffPool, 'delete from help_log');
    // An approved answer goes into what Claude reads, at once.
    await send([ev.text(U1, 'เพิ่มพนักงานยังไงนะ')]);
    assert.match(JSON.stringify(claude.requests.at(-1).body.system), /คำถามที่ทีมรับรอง/);
  });
});

describe('น้องโก: ลบตามอายุในงานกลางคืน', () => {
  test('แชต 24 ชม. · ตัวนับ 2 วัน · ส่งต่อทีม 7 วัน · log 90 วัน · event 1 วัน · ของใหม่กว่านั้นอยู่ครบ', async () => {
    const U3 = userId(3);
    await ownerPool.query(`insert into line_chat (user_id, updated_at) values ($1, now() - interval '25 hours'), ($2, now() - interval '23 hours')`, [U1, U2]);
    await ownerPool.query(`insert into line_quota (day, who, n) values ((now() at time zone 'Asia/Bangkok')::date - 3, '*', 1), ((now() at time zone 'Asia/Bangkok')::date - 2, '*', 1), ((now() at time zone 'Asia/Bangkok')::date, '*', 1)`);
    await ownerPool.query(`insert into line_handoff (user_id, at, until, reason) values ($1, now() - interval '8 days', now(), 'human'), ($2, now() - interval '6 days', now(), 'human')`, [U1, U3]);
    await ownerPool.query(`insert into help_log (at, action) values (now() - interval '91 days', 'answer'), (now() - interval '89 days', 'answer')`);
    await ownerPool.query(`insert into line_events (id, at) values ('old', now() - interval '25 hours'), ('new', now())`);
    assert.deepEqual(await purgeHelp(ownerPool), { chats: 1, counters: 1, handoffs: 1, log: 1, events: 1, 'staff codes': 0, 'staff buttons': 0 });
    assert.deepEqual(await purgeHelp(ownerPool), { chats: 0, counters: 0, handoffs: 0, log: 0, events: 0, 'staff codes': 0, 'staff buttons': 0 });
    for (const t of ['line_chat', 'line_handoff', 'help_log', 'line_events']) assert.equal((await rows(`select count(*)::int as n from ${t}`))[0].n, 1, t);
    assert.equal((await rows('select count(*)::int as n from line_quota'))[0].n, 2);
  });
});
