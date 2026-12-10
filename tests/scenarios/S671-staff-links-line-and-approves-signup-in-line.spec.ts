import { test, expect } from '../support/test';
import { LEGACY_ORIGIN } from '../support/config.mjs';
import { addTestStaff, appCode } from '../support/new-shop.mjs';
import { ev, lineCalls, webhookRequest } from '../support/line-mock.ts';

// New behaviour (owner 2026-12-10, answers 7 and 8, PLAN-line-chatbot-2026-12-10.md ส่วนที่ 3; texts are drafts until
// the owner approves docs/LINE-TEXTS.md): a staff member links their LINE from "บัญชีของฉัน" on /ops with a one-time
// code typed in the OA's chat (to the real webhook, through the mock LINE of tests/support/new-system-setup.mjs); a
// garage then signs up on the landing page; the staff member's LINE gets the request with buttons; อนุมัติ asks once
// more, then the shop opens as a trial in the package asked for, decided in their name from LINE; the request shows
// that on /ops. Unlinking on /ops stops it.
const LINE = process.env.TEST_LINE_MOCK!;
const HOOK = `${LEGACY_ORIGIN}/api/line/webhook`;

async function post(events: unknown[]) {
  const r = webhookRequest(events);
  expect((await fetch(HOOK, { method: 'POST', body: r.body, headers: r.headers })).status).toBe(200);
}
type Sent = { messages: { text?: string; altText?: string; template?: { text: string; actions: { label: string; data?: string; uri?: string }[] } }[] };
const words = (b: Sent) => b.messages.map(m => m.text ?? m.template?.text).join('\n');
async function replyTo(token: string): Promise<Sent> {
  let found: Sent | undefined;
  await expect.poll(async () => {
    found = (await lineCalls(LINE)).find(c => c.path === '/v2/bot/message/reply' && (c.body as { replyToken: string }).replyToken === token)?.body as Sent;
    return !!found;
  }, { timeout: 20_000 }).toBe(true);
  return found!;
}
async function pushTo(user: string, has: string): Promise<Sent> {
  let found: Sent | undefined;
  await expect.poll(async () => {
    found = (await lineCalls(LINE)).map(c => c.body as Sent & { to?: string }).find(b => b.to === user && words(b).includes(has));
    return !!found;
  }, { timeout: 20_000 }).toBe(true);
  return found!;
}
const button = (b: Sent, label: string) => b.messages[0].template!.actions.find(a => a.label === label)!;

test('S671 ระบบใหม่: ทีมงานเชื่อม LINE จากบัญชีของฉัน อู่ลงทะเบียนที่หน้าแรก LINE ของทีมงานได้แจ้งพร้อมปุ่ม กดอนุมัติแล้วยืนยัน ร้านทดลองเปิดในนามคนกด แล้วยกเลิกการเชื่อม', async ({ page }) => {
  test.slow();
  const tag = Date.now().toString(36).slice(-5);
  const staffLine = 'U' + Date.now().toString(16).padStart(32, 'b');
  const name = `อู่แจ้งไลน์ ${tag}`;

  // /ops → บัญชีของฉัน: not linked; a code to type in the OA's chat.
  const staff = await addTestStaff({ ready: true });
  await page.goto(`${LEGACY_ORIGIN}/ops/`);
  await page.getByLabel('ชื่อผู้ใช้').fill(staff.login);
  await page.getByLabel('รหัสผ่าน').fill(staff.password);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
  await page.getByLabel('รหัส 6 หลัก').fill(appCode(staff.secret));
  await page.getByRole('button', { name: 'ยืนยัน' }).click();
  await page.getByRole('link', { name: 'บัญชีของฉัน', exact: true }).click();
  const card = page.locator('.card').filter({ has: page.getByRole('heading', { name: 'LINE ของฉัน' }) });
  await expect(card).toContainText('ยังไม่ได้เชื่อม LINE');
  await expect(card.getByText('ยังไม่ได้ตั้งค่า', { exact: false })).toHaveCount(0);
  await card.getByRole('button', { name: 'เชื่อม LINE' }).click();
  await expect(card).toContainText('พิมพ์รหัสนี้ในแชตภายใน 10 นาที');
  const code = (await card.getByText(/^DGO-[A-Z0-9]{8}$/).textContent())!;
  await expect(card.getByRole('link', { name: 'เปิด LINE OA ของ DriveGo' })).toHaveAttribute('href', 'https://lin.ee/VtmOwnO');

  // The code in the OA's chat.
  const typed = ev.text(staffLine, code);
  await post([typed]);
  expect(words(await replyTo(typed.replyToken))).toMatch(/^เชื่อม LINE นี้กับบัญชีทีมงาน .+ แล้ว จะได้รับแจ้งเรื่องที่น้องโกส่งต่อทีมและคำขอลงทะเบียนใหม่ในแชตนี้$/);
  await card.getByRole('button', { name: 'พิมพ์รหัสแล้ว' }).click();
  await expect(card).toContainText('เชื่อม LINE แล้ว เมื่อ');

  // A garage signs up on the landing page.
  const site = await page.context().newPage();
  await site.goto(`${LEGACY_ORIGIN}/`);
  const contact = site.locator('#contact');
  await contact.getByLabel('ชื่ออู่หรือศูนย์บริการ').fill(name);
  await contact.getByLabel('ชื่อ-นามสกุลเจ้าของ').fill('สมศรี แจ้งไลน์');
  await contact.getByLabel('เบอร์โทร').fill('081-555-0199');
  await contact.getByLabel('อีเมล (สำหรับรับรหัสร้านและรหัสผ่าน)').fill(`line-${tag}@example.com`);
  await contact.getByLabel('ชื่อผู้ใช้สำหรับเข้าสู่ระบบ (ภาษาอังกฤษตัวเล็ก ตัวเลข 2–40 ตัว)').fill(`somsri${tag}`);
  await contact.getByLabel('แพ็กเกจ').selectOption({ label: 'DriveGo ProX' });
  await contact.getByRole('checkbox', { name: /^ยินยอมให้บริษัท/ }).check();
  await contact.getByRole('button', { name: 'ลงทะเบียน', exact: true }).click();
  await expect(contact.getByText('ได้รับคำขอลงทะเบียนแล้ว')).toBeVisible();
  await site.close();

  // The staff member's LINE: the request, with no phone or e-mail.
  const notice = await pushTo(staffLine, name);
  expect(words(notice)).toBe(`คำขอลงทะเบียนใหม่\n${name}\nProX`);
  expect(JSON.stringify(notice)).not.toContain('081-555-0199');
  expect(JSON.stringify(notice)).not.toContain(`line-${tag}@example.com`);
  expect(notice.messages[0].template!.actions.map(a => a.label)).toEqual(['อนุมัติ (ทดลอง)', 'ปฏิเสธ', 'ดูในหน้าเว็บทีมงาน']);

  // อนุมัติ → the question → ตรวจแล้ว อนุมัติ.
  const approve = ev.postback(staffLine, button(notice, 'อนุมัติ (ทดลอง)').data!);
  await post([approve]);
  const ask = await replyTo(approve.replyToken);
  expect(words(ask)).toBe(`อนุมัติ ${name}\nเปิดร้านทดลอง ProX 60 วัน ส่งรหัสผ่านทางอีเมล\nตรวจแล้วว่าเป็นอู่จริง (โทรหรือค้นชื่อแล้ว)?`);
  const yes = ev.postback(staffLine, button(ask, 'ตรวจแล้ว อนุมัติ').data!);
  await post([yes]);
  const done = words(await replyTo(yes.replyToken));
  expect(done).toMatch(new RegExp(`^อนุมัติแล้ว: ${name}\\nรหัสร้าน [1-9]\\d{5} ใช้ได้ถึง .+\\nส่งอีเมลไม่ได้ ตั้งรหัสผ่านใหม่ให้เจ้าของร้านที่หน้าเว็บทีมงานแล้วโทรแจ้ง$`));
  const shop = /รหัสร้าน (\d{6})/.exec(done)![1];

  // /ops: decided in the staff member's name, from LINE.
  await page.getByRole('link', { name: 'คำขอลงทะเบียน', exact: true }).click();
  const row = page.getByRole('row').filter({ hasText: name });
  await expect(row).toContainText(`อนุมัติแล้ว · ${shop}`);
  await row.click();
  await expect(page.locator('dl.facts')).toContainText(`ตัดสินโดยline:${staff.login}`);

  // Pressed again: decided already.
  const again = ev.postback(staffLine, button(ask, 'ตรวจแล้ว อนุมัติ').data!);
  await post([again]);
  expect(words(await replyTo(again.replyToken))).toBe('ปุ่มนี้ใช้ไม่ได้แล้ว (หมดเวลาหรือใช้ไปแล้ว) ดูที่หน้าเว็บทีมงาน');

  // Unlink on /ops: the buttons stop working.
  await page.getByRole('link', { name: 'บัญชีของฉัน', exact: true }).click();
  page.once('dialog', d => { expect(d.message()).toBe('ยกเลิกการเชื่อม LINE หรือไม่'); void d.accept(); });
  await card.getByRole('button', { name: 'ยกเลิกการเชื่อม' }).click();
  await expect(card).toContainText('ยกเลิกการเชื่อม LINE แล้ว');
  await expect(card).toContainText('ยังไม่ได้เชื่อม LINE');
  const late = ev.postback(staffLine, button(notice, 'ปฏิเสธ').data!);
  await post([late]);
  expect(words(await replyTo(late.replyToken))).toBe('ปุ่มนี้ใช้ไม่ได้แล้ว (หมดเวลาหรือใช้ไปแล้ว) ดูที่หน้าเว็บทีมงาน');
});
