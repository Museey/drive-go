// ทีมงานใน LINE (PLAN-line-chatbot-2026-12-10.md ส่วนที่ 3, server/lib/line-staff.ts, 0018_line_staff.sql):
// เชื่อม LINE ด้วยรหัสครั้งเดียว · แจ้งเรื่องที่น้องโกส่งต่อทีมและคำขอลงทะเบียนใหม่ · ปุ่มใน LINE ผ่านครบสามชั้น
// (ลายเซ็นอยู่ที่ webhook: tests/scenarios/S671) · อนุมัติ/ปฏิเสธมีขั้นยืนยัน ลง staff_log {"via":"line"}
// บนฐานข้อมูลชั่วคราวกับ LINE จำลอง ไม่ต่อ LINE จริง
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
import { POSTBACK, TEXT } from '../../server/lib/help-core.ts';
import { purgeHelp } from '../../server/lib/help-purge.ts';
import { HANDOFFS_A_DAY, PENDING_NOTICES, REASONS, STAFF_TEXT, newLinkCode, notifyHandoff, notifySignups, staffLine, unlinkLine } from '../../server/lib/line-staff.ts';
import { addSignup } from '../../server/lib/signup.ts';
import { addStaff, setStaffActive } from '../../server/lib/staff.ts';
import { ev, lineEnv, lineMock, userId } from '../support/line-mock.ts';
import { claudeMock, reply } from '../support/claude-mock.ts';

let db, ownerPool, appPool, staffPool, line, claude, cfg;
const staff = {};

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
  cfg = lineConfig(lineEnv(line));
  process.env.ANTHROPIC_API_KEY = 'sk-ant-test-not-real';
  process.env.ANTHROPIC_BASE_URL = claude.url;
  for (const [login, name] of [['somchai', 'สมชาย'], ['suda', 'สุดา'], ['old', 'คนเก่า']]) {
    await addStaff(staffPool, { login, name, actor: 'test' });
    staff[login] = (await ownerPool.query('select id from staff where login = $1', [login])).rows[0].id;
  }
});
after(async () => {
  delete process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_BASE_URL;
  await ownerPool?.end(); await appPool?.end(); await staffPool?.end();
  await line?.close(); await claude?.close();
  await db?.stop();
});
beforeEach(async () => {
  await ownerPool.query('truncate line_chat, line_quota, line_handoff, help_log, line_events, staff_line, staff_line_codes, line_action_tokens, signups restart identity cascade');
  await ownerPool.query('delete from staff_log; delete from errors');
  await ownerPool.query('update staff set active = true');
  line.calls.length = 0; claude.requests.length = 0;
  claude.script = () => reply('ตอบ');
  forgetToken();
});

const asking = () => bot({ db: appPool, line: cfg, ask: (...a) => import('../../server/lib/help.ts').then(m => m.ask(...a)),
  notify: h => notifyHandoff(staffPool, cfg, h).then(() => {}), staff: staffLine(staffPool) });
const send = (events, h = asking()) => handleEvents(() => appPool, readEvents({ events }), h);
const lastReply = () => line.replies().at(-1);
const textOf = m => m?.messages?.map(x => x.text ?? x.template?.text).join('\n') ?? '';
const buttonsOf = m => m.messages[0].template.actions;
const data = (m, label) => buttonsOf(m).find(a => a.label === label)?.data;
const rows = async (sql, v = []) => (await ownerPool.query(sql, v)).rows;
const pushesTo = who => line.pushes().filter(p => p.to === who);
const S1 = userId(0x51), S2 = userId(0x52), S3 = userId(0x53), C1 = userId(0xc1), C2 = userId(0xc2);

async function link(login, lineUser) {
  const { code } = await newLinkCode(staffPool, staff[login]);
  await send([ev.text(lineUser, code)]);
  return code;
}

describe('ทีมงานเชื่อม LINE ด้วยรหัสครั้งเดียว', () => {
  test('รหัสถูกเชื่อมได้ครั้งเดียว ตัวเล็กก็ได้ ไม่ไปถึง Claude หรือบันทึกคำถาม · รหัสผิด หมดอายุ ใช้แล้ว ของคนที่ปิดบัญชี = ไม่เชื่อม', async () => {
    const { code, until } = await newLinkCode(staffPool, staff.somchai);
    assert.match(code, /^DGO-[A-HJKMNP-Z2-9]{8}$/);
    assert.ok(new Date(until) - Date.now() > 9 * 60_000 && new Date(until) - Date.now() <= 10 * 60_000);
    assert.equal((await rows('select hash from staff_line_codes'))[0].hash.length, 32, 'only the sha256 is kept');
    await send([ev.text(S1, ` ${code.toLowerCase()} `)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.linked('สมชาย'));
    assert.deepEqual(await rows('select user_id from staff_line where staff_id = $1', [staff.somchai]), [{ user_id: S1 }]);
    assert.deepEqual((await rows("select login, actor, action, detail from staff_log where action = 'line-link'")),
      [{ login: 'somchai', actor: 'line:somchai', action: 'line-link', detail: { via: 'line' } }]);
    // Once.
    await send([ev.text(S2, code)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.codeWrong);
    // Wrong, out of date, of a staff member no longer active.
    await send([ev.text(S2, 'DGO-AAAAAAAA')]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.codeWrong);
    const late = await newLinkCode(staffPool, staff.suda);
    await ownerPool.query("update staff_line_codes set until = now() - interval '1 second' where used_at is null");
    await send([ev.text(S2, late.code)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.codeWrong);
    const off = await newLinkCode(staffPool, staff.old);
    await setStaffActive(staffPool, 'old', false, { actor: 'test' });
    await send([ev.text(S3, off.code)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.codeWrong);
    assert.equal((await rows('select count(*)::int as n from staff_line'))[0].n, 1);
    // None of it reached Claude or the log.
    assert.equal(claude.requests.length, 0);
    assert.equal((await rows('select count(*)::int as n from help_log'))[0].n, 0);
  });

  test('ขอรหัสใหม่ รหัสเดิมใช้ไม่ได้ · LINE เดียวย้ายไปบัญชีใหม่ได้ · ยกเลิกการเชื่อม · ผิดเกิน 10 ครั้งต่อชั่วโมงไม่รับแม้รหัสถูก', async () => {
    const first = await newLinkCode(staffPool, staff.somchai);
    const second = await newLinkCode(staffPool, staff.somchai);
    await send([ev.text(S1, first.code)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.codeWrong);
    await send([ev.text(S1, second.code)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.linked('สมชาย'));
    await link('suda', S1);   // the same LINE, now Suda's
    assert.deepEqual(await rows('select s.login, l.user_id from staff_line l join staff s on s.id = l.staff_id'), [{ login: 'suda', user_id: S1 }]);
    assert.equal(await unlinkLine(staffPool, staff.suda), true);
    assert.equal((await rows('select count(*)::int as n from staff_line'))[0].n, 0);
    const guesser = userId(0x99);
    for (let i = 0; i < 10; i++) await send([ev.text(guesser, `DGO-${'BCDEFGHJKM'[i]}AAAAAAA`)]);
    const right = await newLinkCode(staffPool, staff.somchai);
    await send([ev.text(guesser, right.code)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.codeWrong);
    assert.equal((await rows('select count(*)::int as n from staff_line'))[0].n, 0);
  });

  test('แอป (บทบาทของ webhook) อ่านหรือเขียนตารางของทีมงานไม่ได้', async () => {
    for (const t of ['staff_line', 'staff_line_codes', 'line_action_tokens'])
      await assert.rejects(appPool.query(`select * from ${t}`), e => e.code === '42501', t);
  });
});

describe('แจ้งเรื่องที่น้องโกส่งต่อทีม', () => {
  test('ทุกคนที่เชื่อมและยัง active ได้แจ้ง (ไม่มี LINE ของลูกค้า) · ลูกค้าเดิมภายในชั่วโมงไม่แจ้งซ้ำ · ตอบเสร็จแล้วปิดเรื่องได้ครั้งเดียวในนามคนกด', async () => {
    await link('somchai', S1); await link('suda', S2); await link('old', S3);
    await setStaffActive(staffPool, 'old', false, { actor: 'test' });
    line.calls.length = 0;
    await send([ev.text(C1, 'ขอคุยกับคนครับ')]);
    await send([ev.postback(C1, POSTBACK.human)]);
    assert.match(textOf(lastReply()), new RegExp(TEXT.handedOver));
    assert.deepEqual(line.pushes().map(p => p.to).sort(), [S1, S2]);
    const notice = pushesTo(S1)[0];
    assert.equal(notice.messages[0].altText, STAFF_TEXT.handoffAlt('ขอคุยกับเจ้าหน้าที่'));
    assert.match(textOf(notice), /^น้องโกส่งเรื่องให้ทีม · ขอคุยกับเจ้าหน้าที่\nขอคุยกับเจ้าหน้าที่ \(ถามว่า: ขอคุยกับคนครับ\)$/);
    assert.ok(!JSON.stringify(line.pushes()).includes(C1.slice(1)), 'no customer LINE id in what staff get');
    assert.deepEqual(buttonsOf(notice).map(a => a.label), [STAFF_TEXT.done, STAFF_TEXT.openOps]);
    assert.match(buttonsOf(notice)[1].uri, /\/ops\/#\/line-help$/);

    // The customer asks น้องโก again, and is handed over again within the hour: no second notice.
    await send([ev.postback(C1, POSTBACK.resume)]);
    await send([ev.postback(C1, POSTBACK.human)]);
    assert.equal(line.pushes().length, 2);
    // Another customer: told.
    await send([ev.text(C2, 'ระบบล่ม')]);
    await send([ev.postback(C2, POSTBACK.human)]);
    assert.equal(line.pushes().length, 4);
    const c2 = await rows('select id from line_handoff where user_id = $1', [C2]);

    // Pressed by a customer, by the other staff member's LINE, with a made-up token: nothing.
    const done = data(pushesTo(S1).at(-1), STAFF_TEXT.done);
    for (const [who, d] of [[C1, done], [S2, done], [S1, 'staff=xxxxxxxxxxxxxxxxxxxxxxxx']]) {
      await send([ev.postback(who, d)]);
      assert.equal(textOf(lastReply()), STAFF_TEXT.stale, who);
    }
    assert.equal((await rows('select closed_at from line_handoff where id = $1', [c2[0].id]))[0].closed_at, null);
    await send([ev.postback(S1, done)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.closed);
    assert.deepEqual(await rows('select closed_by from line_handoff where id = $1', [c2[0].id]), [{ closed_by: 'line:somchai' }]);
    assert.deepEqual(await rows("select login, actor, action, address, detail from staff_log where action = 'line-handoff-close'"),
      [{ login: 'somchai', actor: 'line:somchai', action: 'line-handoff-close', address: 'line', detail: { id: Number(c2[0].id), via: 'line' } }]);
    await send([ev.postback(S1, done)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.stale, 'once');
    // Suda's button for the same matter: closed already.
    await send([ev.postback(S2, data(pushesTo(S2).at(-1), STAFF_TEXT.done))]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.closedAlready);
    // The bot answers that customer again.
    await send([ev.text(C2, 'กลับมาแล้วครับ')]);
    assert.equal(claude.requests.length, 3);
  });

  test(`แจ้งได้ไม่เกิน ${HANDOFFS_A_DAY} เรื่องต่อวัน · ไม่มีใครเชื่อม LINE ก็ไม่ส่ง · ส่งไม่ผ่านจด error ไม่มีข้อความแชต`, async () => {
    await send([ev.postback(C1, POSTBACK.human)]);
    assert.equal(line.pushes().length, 0);
    await link('somchai', S1);
    await ownerPool.query(`insert into line_handoff (user_id, until, reason, notified_at) select $1, now(), 'human', now() from generate_series(1, $2)`, [C2, HANDOFFS_A_DAY]);
    line.calls.length = 0;
    await send([ev.postback(userId(0xc3), POSTBACK.human)]);
    assert.equal(line.pushes().length, 0);
    await ownerPool.query('delete from line_handoff where user_id = $1', [C2]);
    line.failNext('/v2/bot/message/push', 500, 1);   // the one push: to Somchai
    await send([ev.text(userId(0xc4), 'ราคาเท่าไหร่ 0812345678')]);
    await send([ev.postback(userId(0xc4), POSTBACK.human)]);
    const errors = await rows('select message from errors');
    assert.equal(errors.length, 1);
    assert.match(errors[0].message, /^line staff handoff: /);
    assert.ok(!errors[0].message.includes('0812345678') && !errors[0].message.includes(S1.slice(1)));
  });
});

const form = (more = {}) => ({ pkg: 'prox', name: 'อู่ช่างแดง', owner: 'แดง ใจดี', tel: '081-234-5678', email: 'daeng@example.com',
  taxId: '0105555555555', addr: '12 ถนนสุขุมวิท', zip: '10110', note: '', user: 'daeng', consent: true, lang: 'th', ...more });
const meta = { address: '203.0.113.9', agent: 'test' };

describe('คำขอลงทะเบียนใหม่ใน LINE', () => {
  test('แจ้งครั้งเดียว มีแค่ชื่ออู่ แพ็กเกจ รหัสไปรษณีย์ · อนุมัติ → ยืนยัน → ร้านทดลองตามคำขอ ไม่แก้ข้อมูล ลง staff_log via line · ปุ่มยืนยันใช้ครั้งเดียว', async () => {
    await link('somchai', S1); await link('suda', S2);
    line.calls.length = 0;
    await addSignup(appPool, form(), meta);
    assert.equal(await notifySignups(staffPool, cfg), 2);
    assert.equal(await notifySignups(staffPool, cfg), 0, 'once');
    const notice = pushesTo(S1)[0];
    assert.equal(textOf(notice), 'คำขอลงทะเบียนใหม่\nอู่ช่างแดง\nProX · รหัสไปรษณีย์ 10110');
    for (const secret of ['081-234-5678', 'daeng@example.com', '0105555555555', 'สุขุมวิท', 'แดง ใจดี']) assert.ok(!JSON.stringify(line.pushes()).includes(secret), secret);
    assert.deepEqual(buttonsOf(notice).map(a => a.label), [STAFF_TEXT.approve, STAFF_TEXT.reject, STAFF_TEXT.openOps]);
    assert.match(buttonsOf(notice)[2].uri, /\/ops\/#\/signup\/1$/);

    // อนุมัติ → the question, then ยกเลิก: nothing changes.
    await send([ev.postback(S1, data(notice, STAFF_TEXT.approve))]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.confirmApprove('อู่ช่างแดง', 'ProX'));
    await send([ev.postback(S1, data(lastReply(), STAFF_TEXT.cancel))]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.cancelled);
    assert.equal((await rows('select status from signups'))[0].status, 'new');
    // อนุมัติ again → ตรวจแล้ว อนุมัติ.
    await send([ev.postback(S1, data(notice, STAFF_TEXT.approve))]);
    const confirm = data(lastReply(), STAFF_TEXT.confirmApproveButton);
    await send([ev.postback(S2, confirm)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.stale, "Somchai's button from Suda's LINE");
    await send([ev.postback(S1, confirm)]);
    const s = (await rows('select status, decided_by, shop_code, mail_error from signups'))[0];
    assert.deepEqual([s.status, s.decided_by, s.mail_error], ['approved', 'line:somchai', 'not-configured']);
    const { e } = (await rows("select to_char(ends_on, 'YYYY-MM-DD') as e from licences l join shops p on p.id = l.shop_id where p.code = $1", [s.shop_code]))[0];
    const [y, m, d] = e.split('-').map(Number);
    const thEnd = `${d} ${['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][m - 1]} ${y + 543}`;
    assert.equal(textOf(lastReply()), STAFF_TEXT.approvedNoMail('อู่ช่างแดง', s.shop_code, thEnd));
    const shop = (await rows('select package, name from shops where code = $1', [s.shop_code]))[0];
    assert.deepEqual(shop, { package: 'prox', name: 'อู่ช่างแดง' });
    assert.equal((await rows('select kind from licences l join shops p on p.id = l.shop_id where p.code = $1', [s.shop_code]))[0].kind, 'trial');
    const log = await rows("select login, actor, action, address, detail from staff_log where action = 'signup-approve'");
    assert.deepEqual(log, [{ login: 'somchai', actor: 'line:somchai', action: 'signup-approve', address: 'line', detail: { name: 'อู่ช่างแดง', shop: s.shop_code, kind: 'trial', signup: 1, via: 'line' } }]);
    // Once; and Suda's buttons now say decided.
    await send([ev.postback(S1, confirm)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.stale);
    await send([ev.postback(S2, data(pushesTo(S2)[0], STAFF_TEXT.reject))]);
    assert.equal(textOf(lastReply()), 'คำขอนี้ตัดสินแล้ว (อนุมัติแล้ว โดย somchai)');
    assert.equal((await rows('select count(*)::int as n from shops where code = $1', [s.shop_code]))[0].n, 1);
  });

  test('ปฏิเสธ → เลือกเหตุผล 4 ข้อ → ยืนยัน · ปุ่มยืนยันหมดเวลา · คนที่ยกเลิกการเชื่อมกดไม่ได้', async () => {
    await link('somchai', S1); await link('suda', S2);
    await addSignup(appPool, form({ name: 'อู่ทดลองสแปม' }), meta);
    await notifySignups(staffPool, cfg);
    await send([ev.postback(S1, data(pushesTo(S1)[0], STAFF_TEXT.reject))]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.reasons('อู่ทดลองสแปม'));
    assert.deepEqual(buttonsOf(lastReply()).map(a => a.label), [...REASONS]);
    await send([ev.postback(S1, data(lastReply(), 'ลงทะเบียนซ้ำ'))]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.confirmReject('อู่ทดลองสแปม', 'ลงทะเบียนซ้ำ'));
    const yes = data(lastReply(), STAFF_TEXT.confirmRejectButton);
    await ownerPool.query("update line_action_tokens set until = now() - interval '1 second' where step = 'confirm-reject:2'");
    await send([ev.postback(S1, yes)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.stale, 'out of date');
    // Suda's account is turned off: her buttons stop working; on again, they work.
    const sudaReject = data(pushesTo(S2)[0], STAFF_TEXT.reject);
    await setStaffActive(staffPool, 'suda', false, { actor: 'test' });
    await send([ev.postback(S2, sudaReject)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.stale, 'not active');
    await setStaffActive(staffPool, 'suda', true, { actor: 'test' });
    await send([ev.postback(S2, sudaReject)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.reasons('อู่ทดลองสแปม'));
    // Suda unlinks: her buttons stop working.
    await unlinkLine(staffPool, staff.suda);
    await send([ev.postback(S2, sudaReject)]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.stale);
    // Somchai again, in time.
    await send([ev.postback(S1, data(pushesTo(S1)[0], STAFF_TEXT.reject))]);
    await send([ev.postback(S1, data(lastReply(), 'ลงทะเบียนซ้ำ'))]);
    await send([ev.postback(S1, data(lastReply(), STAFF_TEXT.confirmRejectButton))]);
    assert.equal(textOf(lastReply()), STAFF_TEXT.rejected('อู่ทดลองสแปม', 'ลงทะเบียนซ้ำ'));
    assert.deepEqual(await rows('select status, decided_by, decision_note, shop_code from signups'),
      [{ status: 'rejected', decided_by: 'line:somchai', decision_note: 'ลงทะเบียนซ้ำ', shop_code: null }]);
    assert.equal((await rows("select detail->>'via' as via from staff_log where action = 'signup-reject'"))[0].via, 'line');
  });

  test(`คำขอที่แจ้งแล้วยังรอครบ ${PENDING_NOTICES} รายการ ไม่แจ้งเพิ่ม · คำขอเก่ากว่าวันไม่แจ้ง · ไม่มีใครเชื่อมไม่ทำเครื่องหมายว่าแจ้งแล้ว`, async () => {
    await addSignup(appPool, form(), meta);
    assert.equal(await notifySignups(staffPool, cfg), 0);
    assert.equal((await rows('select notified_at from signups'))[0].notified_at, null);
    await link('somchai', S1);
    await ownerPool.query("update signups set at = now() - interval '2 days'");
    assert.equal(await notifySignups(staffPool, cfg), 0);
    await ownerPool.query('truncate signups restart identity cascade');
    for (let i = 0; i < PENDING_NOTICES; i++) await addSignup(appPool, form({ name: `อู่ที่ ${i}` }), meta);
    await ownerPool.query('update signups set notified_at = now()');
    await addSignup(appPool, form({ name: 'อู่ใหม่' }), meta);
    assert.equal(await notifySignups(staffPool, cfg), 0);
  });
});

describe('ลบตามอายุ', () => {
  test('รหัสเชื่อมเกิน 1 วัน และโทเคนปุ่มเกิน 7 วันถูกลบ ของใหม่อยู่ครบ', async () => {
    await newLinkCode(staffPool, staff.somchai);
    await newLinkCode(staffPool, staff.suda);
    await ownerPool.query(`update staff_line_codes set at = now() - interval '25 hours' where staff_id = $1`, [staff.suda]);
    await link('somchai', S1);
    await addSignup(appPool, form(), meta);
    await notifySignups(staffPool, cfg);
    await addSignup(appPool, form({ name: 'อู่สอง' }), meta);
    await notifySignups(staffPool, cfg);
    await ownerPool.query(`update line_action_tokens set at = now() - interval '8 days' where signup_id = 1`);
    const gone = await purgeHelp(ownerPool);
    assert.equal(gone['staff codes'], 1);
    assert.equal(gone['staff buttons'], 2);
    assert.equal((await rows('select count(*)::int as n from line_action_tokens'))[0].n, 2);
  });
});
