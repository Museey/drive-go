// What the server does with LINE's webhook events, after it has answered LINE (PLAN-line-chatbot-2026-12-10.md, steps
// 2 and 4): น้องโก answers a text or a picture from the manual (help.ts), "ยังไม่เข้าใจ" gives Opus a go and then the
// team, a hand-over keeps the bot quiet with that person, the day's limits, the log for staff. A failure goes to the
// errors table with what failed only: never the chat's text or the LINE user id (the plan's "ความปลอดภัย").
import type pg from 'pg';
import { recordError } from './errors.ts';
import {
  type Answer, type Round, type Turn, HISTORY, KEEP, POSTBACK, TEXT, answerMessages, bangkokDay, handoverMessage, limits,
  noticeDue, plainMessage, quotaKey, roundAfter, scrub,
} from './help-core.ts';
import { HELP_VERSION } from './help-manual.gen.ts';
import type { LineEvent, Message } from './line-core.ts';
import { type LineConfig, loading, picture, push, reply } from './line.ts';
import type { Asked } from './help.ts';
import type { StaffLine } from './line-staff.ts';

export type Handler = (e: LineEvent) => Promise<void>;

// Each event on its own: one that fails does not stop the others.
export async function handleEvents(db: () => pg.Pool, events: LineEvent[], handler: Handler): Promise<void> {
  for (const e of events) {
    if (e.kind === 'ignored') continue;
    try {
      await handler(e);
    } catch (err) {
      await recordError(db(), { source: 'server', path: '/api/line/webhook', message: `line ${e.kind}: ${(err as Error).message}`.slice(0, 300) }).catch(() => {});
    }
  }
}

// Until the bot is configured: nothing is sent.
export const noBot: Handler = async () => {};

// A hand-over the team hears about (their LINE: line-staff.ts notifyHandoff; and the tab on /ops).
export interface Handover { id: number; reason: string; note: string }
export type Notify = (h: Handover) => Promise<void>;

export interface BotDeps {
  db: pg.Pool;
  line: LineConfig;
  ask: ((round: 1 | 2, history: Turn[], q: { text: string; image?: { type: string; data: Buffer } }, approved: { question: string; answer: string }[]) => Promise<Asked>) | null;
  notify: Notify;
  // Staff in LINE (line-staff.ts): a link code typed in the chat and the team's buttons, before the bot sees them.
  staff?: StaffLine;
  env?: Record<string, string | undefined>;
}

// LINE's reply token lasts about a minute: after REPLY_WINDOW the answer goes as a push (counted in the month's quota).
const REPLY_WINDOW = 50_000;

interface Chat { messages: Turn[]; round: Round; last_log: number | null; noticed_at: Date | null }
// The customer's last real question (not the "ยังไม่เข้าใจ" the button wrote), for the team's note.
const lastQuestion = (c: Chat) => [...c.messages].reverse().find(t => t.role === 'user' && t.text !== TEXT.confused)?.text ?? '';

export function bot(d: BotDeps): Handler {
  const q = <T extends pg.QueryResultRow>(sql: string, v: unknown[] = []) => d.db.query<T>(sql, v);

  async function chat(userId: string): Promise<Chat> {
    const r = await q<Chat>(`select messages, round, last_log, noticed_at from line_chat where user_id = $1 and updated_at > now() - make_interval(hours => $2)`, [userId, KEEP.chatHours]);
    return r.rows[0] ?? { messages: [], round: 1, last_log: null, noticed_at: null };
  }
  async function saveChat(userId: string, c: Chat) {
    await q(`insert into line_chat (user_id, messages, round, last_log, noticed_at, updated_at) values ($1, $2, $3, $4, $5, now())
      on conflict (user_id) do update set messages = excluded.messages, round = excluded.round, last_log = excluded.last_log, noticed_at = excluded.noticed_at, updated_at = now()`,
    [userId, JSON.stringify(c.messages.slice(-HISTORY)), c.round, c.last_log, c.noticed_at]);
  }
  const silent = async (userId: string) =>
    (await q(`select 1 from line_handoff where user_id = $1 and closed_at is null and until > now() limit 1`, [userId])).rowCount! > 0;

  async function handOver(userId: string, reason: string, note: string) {
    const r = await q<{ id: string }>(`insert into line_handoff (user_id, until, reason, team_note) values ($1, now() + make_interval(hours => $2), $3, $4) returning id`,
      [userId, KEEP.silentHours, reason, scrub(note).slice(0, 120)]);
    await d.notify({ id: Number(r.rows[0].id), reason, note: scrub(note).slice(0, 120) }).catch(err =>
      recordError(d.db, { source: 'server', path: '/api/line/webhook', message: `line notify: ${(err as Error).message}`.slice(0, 300) }));
  }

  async function log(row: { question: string; image: boolean; imageNote?: string; answer: string; action: string; reason?: string; asked?: Asked; round: number }): Promise<number> {
    const r = await q<{ id: string }>(`insert into help_log (question, had_image, image_note, answer, action, reason, model, round, help_version, tokens, cost_usd)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning id`,
    [scrub(row.question).slice(0, 2000), row.image, row.imageNote ?? '', row.answer.slice(0, 2000), row.action, row.reason ?? '', row.asked?.model ?? '', row.round,
      HELP_VERSION, JSON.stringify(row.asked?.tokens ?? {}), row.asked?.costUsd ?? 0]);
    return Number(r.rows[0].id);
  }

  async function send(e: { userId: string; replyToken: string }, started: number, messages: Message[]) {
    if (e.replyToken && Date.now() - started < REPLY_WINDOW) {
      try { await reply(d.line, e.replyToken, messages); return; } catch (err) {
        if ((err as { status?: number }).status !== 400) throw err; // 400: the token had run out; push instead
      }
    }
    await push(d.line, e.userId, messages);
  }

  // The day's count, this person's and everyone's; over either limit = no question to Claude.
  async function count(userId: string): Promise<'ok' | 'user' | 'all'> {
    const { perUser, total } = limits(d.env);
    const day = bangkokDay(new Date());
    const add = async (who: string) => Number((await q<{ n: number }>(`insert into line_quota (day, who, n) values ($1, $2, 1)
      on conflict (day, who) do update set n = line_quota.n + 1 returning n`, [day, who])).rows[0].n);
    if (await add(quotaKey(userId)) > perUser) return 'user';
    if (await add('*') > total) return 'all';
    return 'ok';
  }

  // A question to Claude, the answer to the customer, the log and the chat.
  // `again`: the customer pressed "ยังไม่เข้าใจ", so this answer is on the same topic whatever Claude says (the next
  // "ยังไม่เข้าใจ" goes to the team).
  async function answer(e: { userId: string; replyToken: string }, started: number, c: Chat, round: 1 | 2, question: string, image?: { type: string; data: Buffer }, again = false) {
    const quota = await count(e.userId);
    if (quota !== 'ok') {
      await handOver(e.userId, 'limit', quota === 'user' ? 'ลูกค้าถามครบจำนวนต่อวัน' : 'คำถามรวมของวันครบจำนวน');
      await log({ question, image: !!image, answer: '', action: 'limit', reason: quota, round });
      return send(e, started, handoverMessage(quota === 'user' ? TEXT.limitUser : TEXT.limitAll));
    }
    if (d.line.secret) await loading(d.line, e.userId, 60).catch(() => {});
    const approved = (await q<{ question: string; answer: string }>('select question, answer from help_approved order by id')).rows;
    let asked: Asked | null = null;
    let failure = '';
    if (!d.ask) failure = 'no ANTHROPIC_API_KEY';
    else {
      try { asked = await d.ask(round, c.messages, { text: question, image }, approved); } catch (err) {
        failure = `${(err as { status?: number }).status ?? ''} ${(err as Error).name}`.trim();
      }
    }
    const a: Answer | null = asked?.answer ?? null;
    if (!a) {
      if (failure) await recordError(d.db, { source: 'server', path: '/api/line/webhook', message: `line claude: ${failure}` });
      else await recordError(d.db, { source: 'server', path: '/api/line/webhook', message: `line claude: no answer (stop ${asked?.stop || '?'})` });
      await handOver(e.userId, 'error', 'น้องโกตอบไม่ได้ (ระบบ)');
      const id = await log({ question, image: !!image, answer: '', action: 'error', reason: failure || asked?.stop || '', asked: asked ?? undefined, round });
      await saveChat(e.userId, { ...c, last_log: id });
      return send(e, started, handoverMessage(TEXT.sorry));
    }
    const now = new Date();
    const notice = noticeDue(c.noticed_at, now);
    if (a.action === 'handoff') await handOver(e.userId, a.handoffReason, a.teamNote);
    const id = await log({ question, image: !!image, imageNote: a.imageNote, answer: a.reply, action: a.action, reason: a.action === 'handoff' ? a.handoffReason : '', asked: asked!, round });
    const said: Turn[] = [{ role: 'user', text: question || '(รูปหน้าจอ)' }, { role: 'assistant', text: a.reply }];
    await saveChat(e.userId, { messages: [...c.messages, ...said], round: a.action === 'handoff' ? 1 : roundAfter(round, again ? { ...a, sameTopic: true } : a), last_log: id, noticed_at: notice ? now : c.noticed_at });
    await send(e, started, answerMessages(a, notice));
  }

  return async (e: LineEvent) => {
    if (e.kind === 'ignored' || e.kind === 'follow' || e.kind === 'sticker') return;
    const started = Date.now();
    if (e.id) {
      const fresh = await q(`insert into line_events (id) values ($1) on conflict do nothing`, [e.id]);
      if (!fresh.rowCount) return; // LINE sent this event again
    }
    if (e.kind === 'postback') {
      const staff = d.staff && await d.staff.postback(e.userId, e.data);
      if (staff) return send(e, started, staff);
      if (e.data === POSTBACK.resume) {
        await q(`update line_handoff set closed_at = now(), closed_by = 'customer' where user_id = $1 and closed_at is null`, [e.userId]);
        const c = await chat(e.userId);
        await saveChat(e.userId, { ...c, round: 1 });
        return send(e, started, plainMessage(TEXT.resumed));
      }
      if (await silent(e.userId)) return;
      if (e.data === POSTBACK.human) {
        const c = await chat(e.userId);
        const last = lastQuestion(c);
        await handOver(e.userId, 'human', last ? `ขอคุยกับเจ้าหน้าที่ (ถามว่า: ${last})` : 'ขอคุยกับเจ้าหน้าที่');
        return send(e, started, handoverMessage(TEXT.handedOver));
      }
      if (e.data === POSTBACK.confused) {
        const c = await chat(e.userId);
        if (c.last_log) await q('update help_log set confused = true where id = $1', [c.last_log]);
        if (c.round >= 2 || !c.messages.length) {
          const last = lastQuestion(c);
          await handOver(e.userId, 'confused', last ? `อธิบายสองรอบแล้วยังไม่เข้าใจ: ${last}` : 'ลูกค้ากดยังไม่เข้าใจ');
          await saveChat(e.userId, { ...c, round: 1 });
          return send(e, started, handoverMessage(TEXT.thirdRound));
        }
        return answer(e, started, { ...c, round: 2 }, 2, TEXT.confused, undefined, true);
      }
      return;
    }
    if (e.kind === 'text' && d.staff) {
      const staff = await d.staff.text(e.userId, e.text);
      if (staff) return send(e, started, staff);
    }
    if (await silent(e.userId)) return;
    if (e.kind === 'other-message') return send(e, started, plainMessage(TEXT.onlyTextAndPictures));
    const c = await chat(e.userId);
    const round: 1 | 2 = c.round === 2 ? 2 : 1;
    if (e.kind === 'image') {
      const pic = e.external ? null : await picture(d.line, e.messageId).catch(() => null);
      if (!pic) return send(e, started, plainMessage(TEXT.pictureUnreadable));
      return answer(e, started, c, round, '', pic);
    }
    return answer(e, started, c, round, e.text.trim());
  };
}
