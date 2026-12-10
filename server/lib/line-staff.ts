// Staff in LINE (PLAN-line-chatbot-2026-12-10.md ส่วนที่ 3, the owner's answers 7 and 8 of 2026-12-10;
// 0018_line_staff.sql). A staff member links their LINE from /ops with a code typed in the OA's chat; then น้องโก's
// hand-overs and new sign-up requests come to their LINE with buttons. A button carries a random token; pressing it does
// something only when (1) LINE's signature is right (the webhook), (2) the LINE account that pressed is linked to an
// active staff member, and (3) the token was issued to that staff member, is not out of date and — for a button that
// decides — not used before. A request is approved as a trial in the package asked for, with nothing edited (a pilot
// shop or a change is done on /ops); approving and turning down ask once more first. Everything goes to staff_log in
// the name of who pressed, with {"via":"line"}. Nothing here names the customer of a hand-over; a request's message has
// the garage's name, package and postcode only (no tax id, address, phone or e-mail).
import { createHash, randomBytes } from 'node:crypto';
import type pg from 'pg';
import { recordError } from './errors.ts';
import { closeHandoff } from './help-staff.ts';
import { type Action, type Message, USER_ID, buttons, clip, text } from './line-core.ts';
import { type LineConfig, push } from './line.ts';
import { SITE, decideSignup, lineFields } from './signup.ts';

type Q = Pick<pg.ClientBase, 'query'>;

export const LINK_MINUTES = 10;       // a link code
export const CONFIRM_MINUTES = 10;    // a button that decides, and the reasons card
export const BUTTON_DAYS = 7;         // the buttons of a notice (approve / reject / ตอบเสร็จแล้ว)
export const HANDOFFS_A_DAY = 50;     // hand-over notices a day in all (each costs a push per linked staff member)
export const PENDING_NOTICES = 20;    // requests told and still undecided: no more notices past this
export const CODE_TRIES = 10;         // wrong codes an hour from one LINE account

// "DGO-" and 8 of these (no 0 O 1 I L): 31^8 ≈ 8.5 × 10^11, for 10 minutes, once.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LINK_CODE = /^\s*(DGO-[A-Z0-9]{8})\s*$/i;
const sha = (s: string) => createHash('sha256').update(s).digest();
const PKG: Record<string, string> = { biz: 'BaziX', prox: 'ProX', franchise: 'Franchise' };
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
// A garage's name in a buttons card (160 characters in all): short enough for the question after it.
const short = (name: string) => clip(name, 40);
const thDay = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y + 543}`; };

// The reasons for turning a request down from LINE (decision_note). The owner's answer 8: preset reasons only.
export const REASONS = ['ไม่ใช่อู่ซ่อมรถ', 'ลงทะเบียนซ้ำ', 'ติดต่อไม่ได้', 'ข้อมูลไม่ครบ'] as const;
const HANDOFF_WHY: Record<string, string> = { money: 'เงิน/ค่าบริการ', broken: 'ระบบพัง/ข้อมูลหาย', login: 'เข้าระบบไม่ได้', tax: 'บัญชี/ภาษี', complaint: 'ร้องเรียน',
  human: 'ขอคุยกับเจ้าหน้าที่', unknown: 'คู่มือไม่มี', confused: 'อธิบายสองรอบยังไม่เข้าใจ', limit: 'เกินเพดานคำถาม', error: 'น้องโกตอบไม่ได้' };

// What staff read in LINE (drafts, docs/LINE-TEXTS.md ส่วน ง: approved once with the rest before the deploy).
export const STAFF_TEXT = {
  linked: (name: string) => `เชื่อม LINE นี้กับบัญชีทีมงาน ${name} แล้ว จะได้รับแจ้งเรื่องที่น้องโกส่งต่อทีมและคำขอลงทะเบียนใหม่ในแชตนี้`,
  codeWrong: 'รหัสไม่ถูกต้องหรือหมดอายุ ขอรหัสใหม่ที่หน้าเว็บทีมงาน (บัญชีของฉัน)',
  handoff: (why: string, note: string) => `น้องโกส่งเรื่องให้ทีม · ${why}\n${note}`,
  handoffAlt: (why: string) => `น้องโกส่งเรื่องให้ทีม · ${why}`,
  done: 'ตอบเสร็จแล้ว',
  openOps: 'ดูในหน้าเว็บทีมงาน',
  closed: 'น้องโกกลับมาตอบลูกค้าคนนี้แล้ว',
  closedAlready: 'เรื่องนี้ปิดแล้ว',
  signup: (name: string, pkg: string, zip: string) => `คำขอลงทะเบียนใหม่\n${name}\n${pkg}${zip ? ` · รหัสไปรษณีย์ ${zip}` : ''}`,
  signupAlt: (name: string) => `คำขอลงทะเบียนใหม่: ${name}`,
  approve: 'อนุมัติ (ทดลอง)',
  reject: 'ปฏิเสธ',
  confirmApprove: (name: string, pkg: string) => `อนุมัติ ${name}\nเปิดร้านทดลอง ${pkg} 60 วัน ส่งรหัสผ่านทางอีเมล\nตรวจแล้วว่าเป็นอู่จริง (โทรหรือค้นชื่อแล้ว)?`,
  confirmApproveButton: 'ตรวจแล้ว อนุมัติ',
  cancel: 'ยกเลิก',
  cancelled: 'ยกเลิกแล้ว ไม่มีอะไรเปลี่ยน',
  approved: (name: string, code: string, end: string) => `อนุมัติแล้ว: ${name}\nรหัสร้าน ${code} ใช้ได้ถึง ${end}\nส่งชื่อผู้ใช้และรหัสผ่านชั่วคราวทางอีเมลแล้ว`,
  approvedNoMail: (name: string, code: string, end: string) => `อนุมัติแล้ว: ${name}\nรหัสร้าน ${code} ใช้ได้ถึง ${end}\nส่งอีเมลไม่ได้ ตั้งรหัสผ่านใหม่ให้เจ้าของร้านที่หน้าเว็บทีมงานแล้วโทรแจ้ง`,
  openFailed: 'เปิดร้านไม่สำเร็จ ทำต่อที่หน้าเว็บทีมงาน',
  reasons: (name: string) => `ปฏิเสธ ${name} เพราะ`,
  confirmReject: (name: string, reason: string) => `ปฏิเสธคำขอ ${name}\nเหตุผล: ${reason}\nยืนยันหรือไม่`,
  confirmRejectButton: 'ยืนยันปฏิเสธ',
  rejected: (name: string, reason: string) => `ปฏิเสธคำขอ ${name} แล้ว (${reason})`,
  decided: (status: string, by: string) => `คำขอนี้ตัดสินแล้ว (${status === 'approved' ? 'อนุมัติแล้ว' : 'ปฏิเสธแล้ว'}${by ? ` โดย ${by.replace(/^(web|line):/, '')}` : ''})`,
  stale: 'ปุ่มนี้ใช้ไม่ได้แล้ว (หมดเวลาหรือใช้ไปแล้ว) ดูที่หน้าเว็บทีมงาน',
};

const CANCEL = 'staff=cancel';
const opsLink = (hash: string): Action => ({ type: 'uri', label: STAFF_TEXT.openOps, uri: `${SITE()}/ops/${hash}` });

// ---------- linking (from /ops: the staff member is signed in with password and code) ----------

export async function newLinkCode(db: Q, staffId: string): Promise<{ code: string; until: string }> {
  let code = 'DGO-';
  while (code.length < 12) for (const b of randomBytes(16)) if (b < 248 && code.length < 12) code += ALPHABET[b % 31];
  await db.query('delete from staff_line_codes where staff_id = $1 and used_at is null', [staffId]);   // one live code
  const r = await db.query<{ until: Date }>(`insert into staff_line_codes (hash, staff_id, until) values ($1, $2, now() + make_interval(mins => $3)) returning until`,
    [sha(code), staffId, LINK_MINUTES]);
  return { code, until: r.rows[0].until.toISOString() };
}

export async function lineLinkOf(db: Q, staffId: string): Promise<{ at: string } | null> {
  const r = await db.query<{ at: Date }>('select at from staff_line where staff_id = $1', [staffId]);
  return r.rows.length ? { at: r.rows[0].at.toISOString() } : null;
}

export async function unlinkLine(db: Q, staffId: string): Promise<boolean> {
  return !!(await db.query('delete from staff_line where staff_id = $1', [staffId])).rowCount;
}

// Wrong codes from one LINE account (in this server's memory, like the sign-up form's limit).
const tries = new Map<string, number[]>();
function tooMany(userId: string, now = Date.now()): boolean {
  const list = (tries.get(userId) ?? []).filter(t => t > now - 3_600_000);
  tries.set(userId, list);
  if (tries.size > 10_000) for (const [k, v] of tries) if (!v.length) tries.delete(k);
  return list.length >= CODE_TRIES;
}

// The code typed in the OA's chat. The LINE account moves to this staff member if another had it.
async function useLinkCode(db: pg.Pool, userId: string, typed: string): Promise<Message[]> {
  if (tooMany(userId)) return [text(STAFF_TEXT.codeWrong)];
  const c = await db.connect();
  try {
    await c.query('begin');
    const r = await c.query<{ id: string; login: string; name: string }>(`update staff_line_codes k set used_at = now() from staff s
      where k.hash = $1 and k.used_at is null and k.until > now() and s.id = k.staff_id and s.active returning s.id, s.login, s.name`, [sha(typed.toUpperCase())]);
    if (!r.rows.length) {
      await c.query('rollback');
      tries.get(userId)!.push(Date.now());
      return [text(STAFF_TEXT.codeWrong)];
    }
    const s = r.rows[0];
    await c.query('delete from staff_line where user_id = $1 and staff_id <> $2', [userId, s.id]);
    await c.query(`insert into staff_line (staff_id, user_id) values ($1, $2) on conflict (staff_id) do update set user_id = excluded.user_id, at = now()`, [s.id, userId]);
    await c.query('insert into staff_log (login, actor, action, address, detail) values ($1, $2, $3, $4, $5)',
      [s.login, `line:${s.login}`, 'line-link', 'line', JSON.stringify({ via: 'line' })]);
    await c.query('commit');
    return [text(STAFF_TEXT.linked(s.name))];
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

// ---------- the buttons' tokens ----------

type Target = { signup: number } | { handoff: number };
async function token(db: Q, staffId: string, target: Target, step: string, minutes: number): Promise<string> {
  const t = randomBytes(18).toString('base64url');
  await db.query(`insert into line_action_tokens (hash, staff_id, signup_id, handoff_id, step, until) values ($1, $2, $3, $4, $5, now() + make_interval(mins => $6))`,
    [sha(t), staffId, 'signup' in target ? target.signup : null, 'handoff' in target ? target.handoff : null, step, minutes]);
  return `staff=${t}`;
}
const ONCE = /^(confirm-|close$)/;

interface Pressed { staff_id: string; login: string; name: string; signup_id: string | null; handoff_id: string | null; step: string }

// Staff linked to LINE and still active: who gets a notice.
async function linkedStaff(db: Q): Promise<{ id: string; user_id: string }[]> {
  return (await db.query('select s.id, l.user_id from staff_line l join staff s on s.id = l.staff_id where s.active order by s.login')).rows;
}

async function sendAll(db: pg.Pool, line: LineConfig, what: string, list: { id: string; user_id: string }[], messages: (staffId: string) => Promise<Message[]>): Promise<number> {
  let sent = 0;
  for (const s of list) {
    try {
      await push(line, s.user_id, await messages(s.id));
      sent++;
    } catch (e) {
      await recordError(db, { source: 'server', path: '/api/line/webhook', message: `line staff ${what}: ${(e as Error).message}`.slice(0, 300) }).catch(() => {});
    }
  }
  return sent;
}

// ---------- notices ----------

// A hand-over of น้องโก: not more than once an hour for one customer, HANDOFFS_A_DAY a day in all.
export async function notifyHandoff(db: pg.Pool, line: LineConfig, h: { id: number; reason: string; note: string }): Promise<number> {
  const r = await db.query(`update line_handoff h set notified_at = now() where h.id = $1 and h.notified_at is null
      and not exists (select 1 from line_handoff o where o.user_id = h.user_id and o.id <> h.id and o.notified_at > now() - interval '1 hour')
      and (select count(*) from line_handoff d where d.notified_at >= (date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok')) < $2
    returning id`, [h.id, HANDOFFS_A_DAY]);
  if (!r.rowCount) return 0;
  const why = HANDOFF_WHY[h.reason] ?? h.reason;
  return sendAll(db, line, 'handoff', await linkedStaff(db), async staffId => [buttons(STAFF_TEXT.handoffAlt(why), STAFF_TEXT.handoff(why, clip(h.note, 100)), [
    { type: 'postback', label: STAFF_TEXT.done, data: await token(db, staffId, { handoff: h.id }, 'close', BUTTON_DAYS * 1440), displayText: STAFF_TEXT.done },
    opsLink('#/line-help'),
  ])]);
}

// New sign-up requests not told yet (each once), the newest few at a time, while not too many told ones wait.
export async function notifySignups(db: pg.Pool, line: LineConfig): Promise<number> {
  const waiting = Number((await db.query("select count(*) from signups where status = 'new' and notified_at is not null")).rows[0].count);
  if (waiting >= PENDING_NOTICES) return 0;
  const staff = await linkedStaff(db);
  if (!staff.length) return 0;
  const r = await db.query<{ id: string; name: string; pkg: string; zip: string }>(`update signups set notified_at = now() where id in (
      select id from signups where status = 'new' and notified_at is null and at > now() - interval '1 day' order by id desc limit $1 for update skip locked)
    returning id, name, pkg, zip`, [Math.min(5, PENDING_NOTICES - waiting)]);
  let sent = 0;
  for (const s of r.rows.sort((a, b) => Number(a.id) - Number(b.id))) {
    const signup = Number(s.id);
    sent += await sendAll(db, line, 'signup', staff, async staffId => [buttons(STAFF_TEXT.signupAlt(s.name), STAFF_TEXT.signup(short(s.name), PKG[s.pkg] ?? s.pkg, s.zip), [
      { type: 'postback', label: STAFF_TEXT.approve, data: await token(db, staffId, { signup }, 'approve', BUTTON_DAYS * 1440), displayText: STAFF_TEXT.approve },
      { type: 'postback', label: STAFF_TEXT.reject, data: await token(db, staffId, { signup }, 'reject', BUTTON_DAYS * 1440), displayText: STAFF_TEXT.reject },
      opsLink(`#/signup/${signup}`),
    ])]);
  }
  return sent;
}

// ---------- what the webhook hands over ----------

export interface StaffLine {
  // A text that is a link code: the answer (null = not a code, the bot's).
  text(userId: string, typed: string): Promise<Message[] | null>;
  // A staff button: the answer (null = not a staff button, the bot's).
  postback(userId: string, data: string): Promise<Message[] | null>;
}

export function staffLine(db: pg.Pool): StaffLine {
  return {
    async text(userId, typed) {
      const m = LINK_CODE.exec(typed);
      if (!m || !USER_ID.test(userId)) return null;
      return useLinkCode(db, userId, m[1]);
    },
    async postback(userId, data) {
      if (data === CANCEL) return [text(STAFF_TEXT.cancelled)];
      if (!data.startsWith('staff=')) return null;
      return pressed(db, userId, data.slice(6));
    },
  };
}

async function pressed(db: pg.Pool, userId: string, t: string): Promise<Message[]> {
  const hash = sha(t);
  const r = await db.query<Pressed>(`select k.staff_id, s.login, s.name, k.signup_id, k.handoff_id, k.step from line_action_tokens k
      join staff s on s.id = k.staff_id and s.active join staff_line l on l.staff_id = k.staff_id and l.user_id = $2
    where k.hash = $1 and k.until > now() and k.used_at is null`, [hash, userId]);
  if (!r.rows.length) return [text(STAFF_TEXT.stale)];
  const p = r.rows[0];
  if (ONCE.test(p.step) && !(await db.query('update line_action_tokens set used_at = now() where hash = $1 and used_at is null', [hash])).rowCount) return [text(STAFF_TEXT.stale)];
  const who = { login: p.login, actor: `line:${p.login}`, address: 'line', via: 'line' as const };

  if (p.step === 'close') {
    const id = Number(p.handoff_id);
    const closed = await closeHandoff(db, id, who.actor);
    if (closed) await db.query('insert into staff_log (login, actor, action, address, detail) values ($1, $2, $3, $4, $5)',
      [who.login, who.actor, 'line-handoff-close', who.address, JSON.stringify({ id, via: 'line' })]);
    return [text(closed ? STAFF_TEXT.closed : STAFF_TEXT.closedAlready)];
  }

  const signup = Number(p.signup_id);
  const row = (await db.query(`select id, name, pkg, status, decided_by as "decidedBy", tax_id as "taxId", owner, tel, email, addr, zip, login_user as "user"
    from signups where id = $1`, [signup])).rows[0] as Record<string, string> | undefined;
  if (!row) return [text(STAFF_TEXT.stale)];
  if (row.status !== 'new') return [text(STAFF_TEXT.decided(row.status, row.decidedBy))];
  const s: Record<string, string> = { ...row, name: short(row.name) };
  const pkg = PKG[s.pkg] ?? s.pkg;
  const cancel: Action = { type: 'postback', label: STAFF_TEXT.cancel, data: CANCEL, displayText: STAFF_TEXT.cancel };

  if (p.step === 'approve') {
    return [buttons(STAFF_TEXT.confirmApprove(s.name, pkg), STAFF_TEXT.confirmApprove(s.name, pkg), [
      { type: 'postback', label: STAFF_TEXT.confirmApproveButton, data: await token(db, p.staff_id, { signup }, 'confirm-approve', CONFIRM_MINUTES), displayText: STAFF_TEXT.confirmApproveButton },
      cancel,
    ])];
  }
  if (p.step === 'reject') {
    return [buttons(STAFF_TEXT.reasons(s.name), STAFF_TEXT.reasons(s.name), await Promise.all(REASONS.map(async (reason, i) =>
      ({ type: 'postback' as const, label: reason, data: await token(db, p.staff_id, { signup }, `reason:${i + 1}`, CONFIRM_MINUTES), displayText: reason }))))];
  }
  const n = Number(p.step.split(':')[1]);
  if (p.step.startsWith('reason:')) {
    return [buttons(STAFF_TEXT.confirmReject(s.name, REASONS[n - 1]), STAFF_TEXT.confirmReject(s.name, REASONS[n - 1]), [
      { type: 'postback', label: STAFF_TEXT.confirmRejectButton, data: await token(db, p.staff_id, { signup }, `confirm-reject:${n}`, CONFIRM_MINUTES), displayText: STAFF_TEXT.confirmRejectButton },
      cancel,
    ])];
  }
  try {
    if (p.step.startsWith('confirm-reject:')) {
      await decideSignup(db, signup, { action: 'reject', note: REASONS[n - 1] }, who);
      return [text(STAFF_TEXT.rejected(s.name, REASONS[n - 1]))];
    }
    const done = await decideSignup(db, signup, { action: 'approve', fields: lineFields(row) }, who);
    if (done.status !== 'approved') return [text(STAFF_TEXT.stale)];
    return [text((done.mailed ? STAFF_TEXT.approved : STAFF_TEXT.approvedNoMail)(s.name, done.code, thDay(done.end)))];
  } catch (e) {
    const decided = (e as { decided?: { status: string; by: string } }).decided;
    if (decided) return [text(STAFF_TEXT.decided(decided.status, decided.by))];
    await recordError(db, { source: 'server', path: '/api/line/webhook', message: `line staff decide: ${(e as Error).message}`.slice(0, 300) }).catch(() => {});
    return [text(STAFF_TEXT.openFailed)];
  }
}
