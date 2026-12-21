import { test, expect } from '../support/test';
import { LEGACY_ORIGIN } from '../support/config.mjs';
import { addTestStaff, appCode } from '../support/new-shop.mjs';
import { ev, lineCalls, webhookRequest } from '../support/line-mock.ts';
import { claudeRequests, queueAnswers, reply } from '../support/claude-mock.ts';

// New behaviour (owner 2026-12-10, PLAN-line-chatbot-2026-12-10.md; texts are drafts until the owner approves the
// table): LINE posts a customer's message to the server's webhook, the server answers LINE at once and น้องโก answers
// after that (next/server after()), through the real route, a mock LINE and a mock Claude (started with the test
// server: tests/support/new-system-setup.mjs). A customer asks, presses "ยังไม่เข้าใจ" twice (Opus, then the team),
// the chat waits for the team on the staff page, staff close it, and the bot answers that customer again.
const LINE = process.env.TEST_LINE_MOCK!, CLAUDE = process.env.TEST_CLAUDE_MOCK!;
const HOOK = `${LEGACY_ORIGIN}/api/line/webhook`;

async function post(events: unknown[], secret?: string) {
  const r = webhookRequest(events, secret);
  return (await fetch(HOOK, { method: 'POST', body: r.body, headers: r.headers })).status;
}
// What the bot sent with this reply token (it answers after the webhook's 200, so wait for it).
async function replyTo(token: string) {
  let found: { messages: { text: string; quickReply?: { items: { action: { label: string } }[] } }[] } | undefined;
  await expect.poll(async () => {
    found = (await lineCalls(LINE)).find(c => c.path === '/v2/bot/message/reply' && (c.body as { replyToken: string }).replyToken === token)?.body as typeof found;
    return !!found;
  }, { timeout: 20_000 }).toBe(true);
  return { text: found!.messages.map(m => m.text).join('\n'), buttons: found!.messages[0].quickReply?.items.map(i => i.action.label) ?? [] };
}

test('S673 ระบบใหม่: น้องโกตอบแชต LINE ผ่าน webhook จริง (LINE และ Claude จำลอง) ยังไม่เข้าใจสองครั้งส่งต่อทีม ทีมปิดเรื่องในหน้าเว็บแล้วน้องโกตอบต่อ', async ({ page }) => {
  test.slow();
  const tag = Date.now().toString(16).slice(-8);
  const user = 'U' + tag.padStart(32, 'a');

  // A request that is not LINE's: refused before it is read.
  expect(await post([ev.text(user, 'ปลอม')], 'not-the-channel-secret')).toBe(401);
  expect((await fetch(HOOK, { method: 'POST', body: '{"events":[]}', headers: { 'content-type': 'application/json' } })).status).toBe(401);

  // A question: Sonnet answers with the two buttons and the AI notice.
  await queueAnswers(CLAUDE, tag, [reply(`เมนู «08 บัญชี - การเงิน» › «ยอดยกมา» ครับ ${tag}`)]);
  const q1 = ev.text(user, `เริ่มใช้กลางปี ใส่ยอดยกมายังไง ${tag}`);
  expect(await post([q1])).toBe(200);
  const a1 = await replyTo(q1.replyToken);
  expect(a1.text).toContain(`ยอดยกมา» ครับ ${tag}`);
  expect(a1.text).toContain('น้องโกเป็น AI ตอบจากคู่มือ');
  expect(a1.buttons).toEqual(['ยังไม่เข้าใจ', 'คุยกับเจ้าหน้าที่']);

  // "ยังไม่เข้าใจ": Opus answers again.
  await queueAnswers(CLAUDE, tag, [reply(`ไปที่เมนู 08 แล้วกดแท็บ «ยอดยกมา» กรอกยอดแล้วกด «บันทึกยอดยกมา» ครับ ${tag}`)]);
  const c1 = ev.postback(user, 'help=confused');
  await post([c1]);
  const a2 = await replyTo(c1.replyToken);
  expect(a2.text).toContain(`«บันทึกยอดยกมา» ครับ ${tag}`);
  const asked = (await claudeRequests(CLAUDE)).filter(r => JSON.stringify(r.body.messages).includes(tag));
  expect(asked.map(r => r.body.model)).toEqual(['claude-sonnet-5-5', 'claude-opus-5-5']);
  expect(JSON.stringify(asked)).not.toContain(user.slice(1));   // nothing that names the person goes to Anthropic

  // Again: the team, and the bot stays quiet.
  const c2 = ev.postback(user, 'help=confused');
  await post([c2]);
  const a3 = await replyTo(c2.replyToken);
  expect(a3.text).toContain('น้องโกส่งเรื่องให้ทีมแล้ว ทีมจะตอบในแชตนี้');
  expect(a3.buttons).toEqual(['ถามน้องโกต่อ']);
  const quiet = ev.text(user, `ฮัลโหล ${tag}`);
  await post([quiet]);

  // Staff see it waiting, with the customer's question as the note, and close it.
  const staff = await addTestStaff({ ready: true });
  await page.goto(`${LEGACY_ORIGIN}/ops/`);
  await page.getByLabel('ชื่อผู้ใช้').fill(staff.login);
  await page.getByLabel('รหัสผ่าน').fill(staff.password);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
  await page.getByLabel('รหัส 6 หลัก').fill(appCode(staff.secret));
  await page.getByRole('button', { name: 'ยืนยัน' }).click();
  await page.getByRole('link', { name: 'ผู้ช่วย LINE', exact: true }).click();
  await expect(page.getByText('ยังไม่ได้ตั้งค่า', { exact: false })).toHaveCount(0);
  const waiting = page.getByRole('row').filter({ hasText: `ใส่ยอดยกมายังไง ${tag}` }).filter({ hasText: 'อธิบายสองรอบยังไม่เข้าใจ' });
  await expect(waiting).toHaveCount(1);
  expect((await lineCalls(LINE)).some(c => (c.body as { replyToken?: string }).replyToken === quiet.replyToken)).toBe(false);
  await waiting.getByRole('button', { name: 'ตอบเสร็จแล้ว ให้น้องโกตอบต่อ' }).click();
  await expect(page.getByText('น้องโกกลับมาตอบลูกค้าคนนี้แล้ว')).toBeVisible();
  // The log on the same tab: both answers, the first marked "ยังไม่เข้าใจ".
  await expect(page.getByRole('row').filter({ hasText: `เริ่มใช้กลางปี ใส่ยอดยกมายังไง ${tag}` })).toContainText('ลูกค้ากดยังไม่เข้าใจ');

  // The bot answers this customer again, with Sonnet.
  await queueAnswers(CLAUDE, tag, [reply(`เมนู «02 ข้อมูลลูกค้า» ครับ ${tag}`)]);
  const q2 = ev.text(user, `เพิ่มลูกค้ายังไง ${tag}`);
  await post([q2]);
  expect((await replyTo(q2.replyToken)).text).toContain(`«02 ข้อมูลลูกค้า» ครับ ${tag}`);
  expect((await claudeRequests(CLAUDE)).filter(r => JSON.stringify(r.body.messages).includes(`เพิ่มลูกค้ายังไง ${tag}`)).map(r => r.body.model)).toEqual(['claude-sonnet-5-5']);
});
