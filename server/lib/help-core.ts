// น้องโก without the network (PLAN-line-chatbot-2026-12-10.md, step 4): what Claude is sent, the answer's shape and how
// it is checked, which model answers which round, the bot's messages in LINE, the daily limits, and what of a question
// is kept in the log. help.ts calls Claude with it; line-bot.ts runs it for each LINE event.
//   node --test server/lib/help-core.test.ts   (npm run test:unit)
import { createHash } from 'node:crypto';
import { FAQ, HELP_VERSION, MANUAL, PERSONA } from './help-manual.gen.ts';
import { type Action, type Message, text } from './line-core.ts';

// ---- models and rounds (the owner's defaults: Sonnet answers, Opus has the second go, the team the third) ----

export const MODELS = {
  1: { model: 'claude-sonnet-5-5', effort: 'low' },
  2: { model: 'claude-opus-5-5', effort: 'medium' },
} as const;
export type Round = 1 | 2 | 3;

// USD per million tokens (Anthropic's price list as of 2026-11; help_log.cost_usd and the tab's daily cost).
const PRICE: Record<string, { in: number; out: number; read: number; write5m: number; write1h: number }> = {
  'claude-sonnet-5-5': { in: 2, out: 10, read: 0.10, write5m: 2.5, write1h: 4 },
  'claude-opus-5-5': { in: 4, out: 20, read: 0.20, write5m: 5, write1h: 8 },
};

export interface Usage {
  input_tokens?: number | null; output_tokens?: number | null;
  cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null;
  cache_creation?: { ephemeral_5m_input_tokens?: number | null; ephemeral_1h_input_tokens?: number | null } | null;
}
export function tokens(u: Usage) {
  const w1h = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  const write = u.cache_creation_input_tokens ?? 0;
  return { in: u.input_tokens ?? 0, out: u.output_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: write, cacheWrite1h: w1h };
}
export function costUsd(model: string, u: Usage): number {
  const p = PRICE[model] ?? PRICE['claude-opus-5-5'];
  const t = tokens(u);
  const w5m = Math.max(0, t.cacheWrite - t.cacheWrite1h);
  return Math.round((t.in * p.in + t.out * p.out + t.cacheRead * p.read + w5m * p.write5m + t.cacheWrite1h * p.write1h) / 1e6 * 1e5) / 1e5;
}

// ---- what Claude is sent ----

// The system prompt, the same on every request (no date, no user, nothing per request): the persona, then the manual
// with the frequent questions (cached an hour: it changes only with a deploy), then the answers staff approved (cached
// five minutes: staff may add one at any time). Longer-lived cache points come first, as the API requires.
export interface Approved { question: string; answer: string }
export function system(approved: Approved[]) {
  const blocks: { type: 'text'; text: string; cache_control?: { type: 'ephemeral'; ttl?: '1h' | '5m' } }[] = [
    { type: 'text', text: PERSONA },
    { type: 'text', text: `# คู่มือ DriveGo (ฉบับ ${HELP_VERSION})\n\n${MANUAL}\n\n${FAQ}`, cache_control: { type: 'ephemeral', ttl: '1h' } },
  ];
  if (approved.length) {
    blocks.push({ type: 'text', text: `# คำถามที่ทีมรับรอง (ใช้คำตอบเหล่านี้ก่อนคู่มือเมื่อตรงกัน)\n\n${approved.map(a => `ถาม: ${a.question}\nตอบ: ${a.answer}`).join('\n\n')}`, cache_control: { type: 'ephemeral', ttl: '5m' } });
  }
  return blocks;
}

// The chat so far (text only), as Claude's alternating turns, then the new message (a picture, its words, or both).
export interface Turn { role: 'user' | 'assistant'; text: string }
export const HISTORY = 10;
export function messages(history: Turn[], ask: { text: string; image?: { type: string; data: Buffer } }) {
  const out: { role: 'user' | 'assistant'; content: unknown[] }[] = [];
  const add = (role: 'user' | 'assistant', content: unknown) => {
    const last = out[out.length - 1];
    if (last && last.role === role) last.content.push(content); else out.push({ role, content: [content] });
  };
  for (const t of history.slice(-HISTORY)) if (t.text) add(t.role, { type: 'text', text: t.text });
  while (out.length && out[0].role !== 'user') out.shift();
  if (ask.image) add('user', { type: 'image', source: { type: 'base64', media_type: ask.image.type, data: ask.image.data.toString('base64') } });
  add('user', { type: 'text', text: ask.text || '(ลูกค้าส่งรูปหน้าจอมาโดยไม่มีข้อความ)' });
  return out;
}

// The answer's shape (structured output): the fields the plan names.
export const REASONS = ['money', 'broken', 'login', 'tax', 'complaint', 'human', 'unknown', 'none'] as const;
export const ANSWER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['action', 'sameTopic', 'reply', 'handoffReason', 'teamNote', 'imageNote'],
  properties: {
    action: { type: 'string', enum: ['answer', 'ask', 'handoff'] },
    sameTopic: { type: 'boolean' },
    reply: { type: 'string' },
    handoffReason: { type: 'string', enum: [...REASONS] },
    teamNote: { type: 'string' },
    imageNote: { type: 'string' },
  },
} as const;

export interface Answer { action: 'answer' | 'ask' | 'handoff'; sameTopic: boolean; reply: string; handoffReason: (typeof REASONS)[number]; teamNote: string; imageNote: string }

// Claude's text as an Answer, or null when it is not one (then the customer gets the "ขอโทษ" message and the team).
export function readAnswer(raw: string): Answer | null {
  let v: Record<string, unknown>;
  try { v = JSON.parse(raw); } catch { return null; }
  if (!v || typeof v !== 'object') return null;
  if (!['answer', 'ask', 'handoff'].includes(v.action as string) || typeof v.sameTopic !== 'boolean' || typeof v.reply !== 'string') return null;
  const reason = (REASONS as readonly string[]).includes(v.handoffReason as string) ? v.handoffReason as Answer['handoffReason'] : 'unknown';
  const reply = v.reply.trim().slice(0, 1500);
  if (!reply && v.action !== 'handoff') return null;
  return { action: v.action as Answer['action'], sameTopic: v.sameTopic, reply, handoffReason: v.action === 'handoff' ? (reason === 'none' ? 'unknown' : reason) : 'none',
    teamNote: scrub(String(v.teamNote ?? '')).slice(0, 120), imageNote: scrub(String(v.imageNote ?? '')).slice(0, 120) };
}

// ---- what is kept ----

// A question as the log keeps it: phone numbers, e-mail addresses, Thai ID and account numbers, and number plates
// replaced. Names cannot be found reliably, so the log is staff-only and removed after 90 days.
export function scrub(s: string): string {
  return s
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[อีเมล]')
    .replace(/(?<!\d)\d(?:[\s-]?\d){8,15}(?!\d)/g, '[ตัวเลข]')
    .replace(/(?<![฀-๿\d])(?:\d[ก-ฮ]{2}[\s-]?\d{1,4}|[ก-ฮ]{2}[\s-]?\d{3,4})(?![\d฀-๿])/g, '[ทะเบียน]');
}

// Who asked, for the daily count: never the LINE user id itself.
export const quotaKey = (userId: string) => createHash('sha256').update(`drivego-line-quota:${userId}`).digest('hex');

export function limits(env: Record<string, string | undefined> = process.env) {
  const n = (v: string | undefined, d: number) => { const x = Number(v); return Number.isInteger(x) && x > 0 ? x : d; };
  return { perUser: n(env.HELP_PER_USER_DAY, 30), total: n(env.HELP_TOTAL_DAY, 300) };
}

// The day a question counts in: Bangkok's.
export const bangkokDay = (now: Date) => new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);

export const KEEP = { chatHours: 24, quotaDays: 2, handoffDays: 7, logDays: 90, eventDays: 1, silentHours: 12, noticeHours: 24 } as const;

// ---- the bot's messages in LINE (drafts: the owner approves them in one table before the server, rule 7) ----

export const POSTBACK = { confused: 'help=confused', human: 'help=human', resume: 'help=resume' } as const;
export const TEXT = {
  confused: 'ยังไม่เข้าใจ',
  human: 'คุยกับเจ้าหน้าที่',
  resume: 'ถามน้องโกต่อ',
  notice: 'น้องโกเป็น AI ตอบจากคู่มือ · อย่าส่งรหัสผ่านหรือข้อมูลส่วนตัวในแชตนี้นะครับ',
  handedOver: 'น้องโกส่งเรื่องให้ทีมแล้ว ทีมจะตอบในแชตนี้ครับ',
  resumed: 'ได้เลยครับ ถามน้องโกได้เลย',
  limitUser: 'วันนี้น้องโกตอบครบจำนวนต่อคนแล้วครับ น้องโกส่งเรื่องให้ทีมแล้ว ทีมจะตอบในแชตนี้',
  limitAll: 'ตอนนี้มีคำถามเข้ามามาก น้องโกส่งเรื่องให้ทีมแล้ว ทีมจะตอบในแชตนี้ครับ',
  onlyTextAndPictures: 'น้องโกอ่านได้เฉพาะข้อความและรูปภาพครับ',
  pictureUnreadable: 'น้องโกเปิดรูปนี้ไม่ได้ครับ ลองส่งเป็นภาพหน้าจอ (ไม่เกิน 5 MB) หรือพิมพ์คำถามมาแทนได้ครับ',
  sorry: 'ขอโทษครับ ตอนนี้น้องโกตอบไม่ได้ น้องโกส่งเรื่องให้ทีมแล้ว ทีมจะตอบในแชตนี้ครับ',
  thirdRound: 'ขอโทษที่ยังอธิบายไม่ชัดครับ น้องโกส่งเรื่องให้ทีมแล้ว ทีมจะตอบในแชตนี้',
} as const;

const quickAnswer: Action[] = [
  { type: 'postback', label: TEXT.confused, data: POSTBACK.confused, displayText: TEXT.confused },
  { type: 'postback', label: TEXT.human, data: POSTBACK.human, displayText: TEXT.human },
];
const quickResume: Action[] = [{ type: 'postback', label: TEXT.resume, data: POSTBACK.resume, displayText: TEXT.resume }];

// The bot's answer as LINE messages: the reply with the two buttons under it (an "ask" has only "คุยกับเจ้าหน้าที่"),
// the AI notice once a day per person; a hand-over ends with the line that the team will answer and "ถามน้องโกต่อ".
export function answerMessages(a: Answer, notice: boolean): Message[] {
  const tail = notice ? `\n\n${TEXT.notice}` : '';
  if (a.action === 'handoff') return [text(`${a.reply ? a.reply + '\n\n' : ''}${TEXT.handedOver}${tail}`, quickResume)];
  return [text(a.reply + tail, a.action === 'ask' ? quickAnswer.slice(1) : quickAnswer)];
}
export const handoverMessage = (body: string): Message[] => [text(body, quickResume)];
export const plainMessage = (body: string): Message[] => [text(body)];

// Whether the "น้องโกเป็น AI" line goes with this answer: the first answer to a person in a day.
export const noticeDue = (noticedAt: Date | null, now: Date) => !noticedAt || now.getTime() - noticedAt.getTime() >= KEEP.noticeHours * 3600_000;

// The round after an answer: "ask" keeps the round; an answer on a new topic starts again with Sonnet.
export function roundAfter(round: Round, a: Answer): Round {
  if (a.action === 'ask') return round;
  if (!a.sameTopic) return 1;
  return round;
}
