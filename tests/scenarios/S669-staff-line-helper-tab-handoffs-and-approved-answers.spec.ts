import pg from 'pg';
import { test, expect } from '../support/test';
import { LEGACY_ORIGIN } from '../support/config.mjs';
import { addTestStaff, appCode } from '../support/new-shop.mjs';

// New behaviour (owner 2026-12-10, PLAN-line-chatbot-2026-12-10.md "ทีมเห็นอะไร"; texts are drafts until the owner
// approves the table): the staff web page's tab "ผู้ช่วย LINE" shows what น้องโก (the LINE helper) was asked and
// answered, the chats it left to the team ("ตอบเสร็จแล้ว ให้น้องโกตอบต่อ" lets it answer that person again), and the
// answers staff approve ("ใช้คำตอบนี้": น้องโก reads them before the manual from the next question on). The bot itself
// runs against a mock LINE and a mock Claude in tests/db/line-bot.test.mjs; here its rows are put in the database as
// the bot writes them (no LINE user id reaches this page).
test('S669 ระบบใหม่: แท็บผู้ช่วย LINE ของหน้าเว็บทีมงาน ปิดเรื่องที่รอทีม รับรองคำตอบจากคำถามจริง เพิ่มเอง และเลิกใช้', async ({ page }) => {
  test.slow();
  const tag = Date.now().toString(36).slice(-5);
  const db = new pg.Pool({ connectionString: process.env.DRIVEGO_OWNER_DB, max: 1 });
  try {
    const user = 'U' + Buffer.from(tag.padEnd(16, '0')).toString('hex').slice(0, 32);
    const handoff = (await db.query(`insert into line_handoff (user_id, until, reason, team_note) values ($1, now() + interval '12 hours', 'money', $2) returning id`,
      [user, `ถามราคาต่ออายุ ${tag}`])).rows[0].id;
    await db.query(`insert into help_log (question, answer, action, model, round, cost_usd) values
      ($1, 'เมนู «09 งานบุคคล» › «+ เพิ่มพนักงาน» แล้วกด «บันทึก» ครับ', 'answer', 'claude-sonnet-5-5', 1, 0.0135),
      ($2, 'ลองเมนู «06 รายจ่าย / ซื้อสินค้า» ครับ', 'answer', 'claude-opus-5-5', 2, 0.25),
      ($3, '', 'error', '', 1, 0)`, [`เพิ่มพนักงานยังไง ${tag}`, `จ่ายเงินเดือนยังไง ${tag}`, `ต่ออายุเท่าไหร่ ${tag}`]);
    await db.query(`update help_log set confused = true where question = $1`, [`จ่ายเงินเดือนยังไง ${tag}`]);

    const staff = await addTestStaff({ ready: true });
    await page.goto(`${LEGACY_ORIGIN}/ops/`);
    await page.getByLabel('ชื่อผู้ใช้').fill(staff.login);
    await page.getByLabel('รหัสผ่าน').fill(staff.password);
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
    await page.getByLabel('รหัส 6 หลัก').fill(appCode(staff.secret));
    await page.getByRole('button', { name: 'ยืนยัน' }).click();
    await page.getByRole('link', { name: 'ผู้ช่วย LINE', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'ผู้ช่วย LINE (น้องโก)' })).toBeVisible();
    // The test server talks to a mock LINE and a mock Claude (tests/support/new-system-setup.mjs): nothing to set up.
    await expect(page.getByText('ยังไม่ได้ตั้งค่า', { exact: false })).toHaveCount(0);

    // Waiting for the team: the bot's note, never the person.
    const waiting = page.getByRole('row').filter({ hasText: `ถามราคาต่ออายุ ${tag}` });
    await expect(waiting).toContainText('เงิน/ค่าบริการ');
    await expect(page.locator('body')).not.toContainText(user);
    await waiting.getByRole('button', { name: 'ตอบเสร็จแล้ว ให้น้องโกตอบต่อ' }).click();
    await expect(page.getByText('น้องโกกลับมาตอบลูกค้าคนนี้แล้ว')).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: `ถามราคาต่ออายุ ${tag}` })).toHaveCount(0);
    const closed = (await db.query('select closed_by from line_handoff where id = $1', [handoff])).rows[0];
    expect(closed.closed_by).toBe(`web:${staff.login}`);   // as the staff page names its actions (lib/staff.ts actorOf)

    // The log: all, then only what the bot could not answer or the customer did not understand, then Opus's.
    const log = (q: string) => page.getByRole('row').filter({ hasText: `${q} ${tag}` });
    await expect(log('เพิ่มพนักงานยังไง')).toContainText('ตอบแล้ว');
    await expect(log('ต่ออายุเท่าไหร่')).toContainText('ตอบไม่ได้');
    await expect(log('จ่ายเงินเดือนยังไง')).toContainText('ลูกค้ากดยังไม่เข้าใจ');
    await page.getByLabel('แสดง').selectOption({ label: 'ที่น้องโกตอบไม่ได้หรือลูกค้ากดยังไม่เข้าใจ' });
    await expect(log('เพิ่มพนักงานยังไง')).toHaveCount(0);
    await expect(log('ต่ออายุเท่าไหร่')).toHaveCount(1);
    await expect(log('จ่ายเงินเดือนยังไง')).toHaveCount(1);
    await page.getByLabel('แสดง').selectOption({ label: 'ที่ไปถึงรอบสอง (Opus)' });
    await expect(log('ต่ออายุเท่าไหร่')).toHaveCount(0);
    await expect(log('จ่ายเงินเดือนยังไง')).toContainText('Opus');

    // "ใช้คำตอบนี้": the question and the bot's answer, edited, become an approved answer.
    await page.getByLabel('แสดง').selectOption({ label: 'ทุกคำถาม' });
    await log('เพิ่มพนักงานยังไง').getByRole('button', { name: 'ใช้คำตอบนี้' }).click();
    await expect(page.getByLabel('คำถาม')).toHaveValue(`เพิ่มพนักงานยังไง ${tag}`);
    await expect(page.getByLabel('คำตอบ')).toHaveValue(/09 งานบุคคล/);
    await page.getByLabel('คำตอบ').fill(`เมนู «09 งานบุคคล» › «+ เพิ่มพนักงาน» กรอกชื่อแล้วกด «บันทึก» ครับ ${tag}`);
    await page.getByRole('button', { name: 'บันทึกคำตอบที่รับรอง', exact: true }).click();
    await expect(page.getByText('บันทึกคำตอบที่รับรองแล้ว น้องโกใช้ตั้งแต่คำถามถัดไป')).toBeVisible();
    const approved = page.getByRole('row').filter({ hasText: `กรอกชื่อแล้วกด «บันทึก» ครับ ${tag}` });
    await expect(approved).toContainText(staff.login);

    // An answer staff write themselves; an empty one is refused.
    await page.getByRole('button', { name: '+ เพิ่มคำตอบที่รับรอง' }).click();
    await page.getByLabel('คำถาม').fill(`สมัครทดลองใช้ยังไง ${tag}`);
    await page.getByLabel('คำตอบ').fill(`กดปุ่ม «ทดลองใช้งานฟรี» ที่หน้าเว็บครับ ${tag}`);
    await page.getByRole('button', { name: 'บันทึกคำตอบที่รับรอง', exact: true }).click();
    await expect(page.getByRole('row').filter({ hasText: `สมัครทดลองใช้ยังไง ${tag}` })).toBeVisible();

    // What the bot reads: both, and the first came from the log's row.
    const rows = (await db.query(`select question, by_staff, from_log from help_approved where question like $1 order by id`, [`%${tag}`])).rows;
    expect(rows.map(r => [r.question, r.by_staff, r.from_log !== null])).toEqual([[`เพิ่มพนักงานยังไง ${tag}`, `web:${staff.login}`, true], [`สมัครทดลองใช้ยังไง ${tag}`, `web:${staff.login}`, false]]);

    // "เลิกใช้", after the browser's question.
    page.once('dialog', d => { expect(d.message()).toBe('เลิกใช้คำตอบนี้หรือไม่'); void d.accept(); });
    await page.getByRole('row').filter({ hasText: `สมัครทดลองใช้ยังไง ${tag}` }).getByRole('button', { name: 'เลิกใช้' }).click();
    await expect(page.getByText('เลิกใช้คำตอบนี้แล้ว')).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: `สมัครทดลองใช้ยังไง ${tag}` })).toHaveCount(0);

    // Every decision is in the staff log under the person who made it.
    const logged = (await db.query(`select action from staff_log where login = $1 and action like 'line-%' order by id`, [staff.login])).rows.map(r => r.action);
    expect(logged).toEqual(['line-handoff-close', 'line-help-approve', 'line-help-approve', 'line-help-unapprove']);
  } finally {
    await db.end();
  }
});
