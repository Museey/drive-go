// LINE Messaging API without the network (PLAN-line-chatbot-2026-12-10.md, step 2): the webhook's signature, its
// events in the few shapes the bot uses, and the messages it sends, kept inside LINE's limits. line.ts sends them.
//   node --test tests/unit/line-core.test.ts   (npm run test:unit)
import { createHmac, timingSafeEqual } from 'node:crypto';

// LINE's limits (Messaging API reference): a text message 5,000 characters, a quick reply 13 buttons with labels of 20,
// postback data 300, a buttons template's text 160 (no title or picture) and 4 actions, its alt text 400, 5 messages a call.
export const LIMIT = { text: 5000, quickItems: 13, label: 20, data: 300, displayText: 300, buttonsText: 160, buttonsActions: 4, altText: 400, messages: 5 } as const;

// The largest webhook body the server reads (LINE sends a few events at a time, each well under 2 KB).
export const BODY_LIMIT = 200 * 1024;

// x-line-signature: base64 of HMAC-SHA256 of the raw body with the channel secret. Compared in constant time, before
// the body is parsed (an unsigned body is never read as JSON).
export function signatureOk(secret: string, body: Buffer, signature: string | null): boolean {
  if (!secret || !signature) return false;
  const want = createHmac('sha256', secret).update(body).digest();
  let got: Buffer;
  try { got = Buffer.from(signature, 'base64'); } catch { return false; }
  return got.length === want.length && timingSafeEqual(got, want);
}

// The signature LINE would send (the mock LINE and the tests sign with it).
export const sign = (secret: string, body: Buffer | string) => createHmac('sha256', secret).update(body).digest('base64');

export const USER_ID = /^U[0-9a-f]{32}$/;

// One webhook event as the bot sees it. Only one-to-one chats count: an event from a group or a room, or whose
// sender is not a valid user id, is `ignored` (the bot never answers in a group, the plan's "ไม่อยู่ในรอบนี้").
export type LineEvent =
  | { kind: 'text'; id: string; userId: string; replyToken: string; redelivery: boolean; text: string }
  | { kind: 'image'; id: string; userId: string; replyToken: string; redelivery: boolean; messageId: string; external: boolean }
  | { kind: 'sticker'; id: string; userId: string; replyToken: string; redelivery: boolean }
  | { kind: 'other-message'; id: string; userId: string; replyToken: string; redelivery: boolean; type: string }
  | { kind: 'postback'; id: string; userId: string; replyToken: string; redelivery: boolean; data: string }
  | { kind: 'follow'; id: string; userId: string; replyToken: string; redelivery: boolean }
  | { kind: 'ignored'; id: string; why: string };

type Raw = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});

export function readEvents(body: unknown): LineEvent[] {
  const list = obj(body).events;
  if (!Array.isArray(list)) return [];
  return list.slice(0, 100).map(readEvent);
}

function readEvent(raw: unknown): LineEvent {
  const e = obj(raw), src = obj(e.source), msg = obj(e.message);
  const id = str(e.webhookEventId).slice(0, 64);
  if (str(e.mode) === 'standby') return { kind: 'ignored', id, why: 'standby' };
  if (str(src.type) !== 'user') return { kind: 'ignored', id, why: 'not a one-to-one chat' };
  const userId = str(src.userId);
  if (!USER_ID.test(userId)) return { kind: 'ignored', id, why: 'no user id' };
  const replyToken = str(e.replyToken).slice(0, 256);
  const redelivery = obj(e.deliveryContext).isRedelivery === true;
  const base = { id, userId, replyToken, redelivery };
  switch (str(e.type)) {
    case 'message': {
      const type = str(msg.type);
      if (type === 'text') return { kind: 'text', ...base, text: str(msg.text).slice(0, LIMIT.text) };
      if (type === 'image') return { kind: 'image', ...base, messageId: str(msg.id).slice(0, 64), external: str(obj(msg.contentProvider).type) === 'external' };
      if (type === 'sticker') return { kind: 'sticker', ...base };
      return { kind: 'other-message', ...base, type: type.slice(0, 20) || '?' };
    }
    case 'postback': return { kind: 'postback', ...base, data: str(obj(e.postback).data).slice(0, LIMIT.data) };
    case 'follow': return { kind: 'follow', ...base };
    default: return { kind: 'ignored', id, why: `event ${str(e.type).slice(0, 20) || '?'}` };
  }
}

// At most n UTF-16 units (what LINE counts as characters, or fewer), never cutting a character in two; '…' marks a cut.
export function clip(s: string, n: number): string {
  if (s.length <= n) return s;
  let cut = s.slice(0, n - 1);
  if (/[\uD800-\uDBFF]$/.test(cut)) cut = cut.slice(0, -1);
  return cut + '…';
}

export type Action =
  | { type: 'message'; label: string; text: string }
  | { type: 'postback'; label: string; data: string; displayText?: string }
  | { type: 'uri'; label: string; uri: string };

export function action(a: Action): Action {
  const label = clip(a.label, LIMIT.label);
  if (a.type === 'message') return { type: 'message', label, text: clip(a.text, LIMIT.text) };
  if (a.type === 'uri') return { type: 'uri', label, uri: a.uri };
  if (a.data.length > LIMIT.data) throw new Error('postback data is longer than LINE allows');
  return { type: 'postback', label, data: a.data, ...(a.displayText ? { displayText: clip(a.displayText, LIMIT.displayText) } : {}) };
}

export type Message = Record<string, unknown>;

// A text message, with quick reply buttons under it when given.
export function text(body: string, quick: Action[] = []): Message {
  const m: Message = { type: 'text', text: clip(body, LIMIT.text) };
  if (quick.length) m.quickReply = { items: quick.slice(0, LIMIT.quickItems).map(a => ({ type: 'action', action: action(a) })) };
  return m;
}

// A buttons template: a short text and up to four buttons; alt is what a notification or an old client shows.
export function buttons(alt: string, body: string, actions: Action[]): Message {
  if (!actions.length || actions.length > LIMIT.buttonsActions) throw new Error('a buttons message has 1 to 4 buttons');
  return { type: 'template', altText: clip(alt, LIMIT.altText), template: { type: 'buttons', text: clip(body, LIMIT.buttonsText), actions: actions.map(action) } };
}

// The seconds of a loading animation LINE accepts: 5 to 60 in steps of 5.
export const loadingSeconds = (s: number) => Math.min(60, Math.max(5, Math.ceil(s / 5) * 5));

// The webhook's first steps, before any work: 503 without a channel secret (the bot is off), 413 for a body over
// BODY_LIMIT, 401 for a wrong or missing signature, 400 for a signed body that is not JSON. Otherwise the events,
// and the route answers 200 at once (LINE waits only a few seconds) and does the work after the answer.
export async function acceptWebhook(req: Request, secret: string): Promise<{ events: LineEvent[] } | { status: number }> {
  if (!secret) return { status: 503 };
  if (Number(req.headers.get('content-length') || 0) > BODY_LIMIT) return { status: 413 };
  const parts: Buffer[] = [];
  let n = 0;
  if (req.body) {
    const reader = req.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      if (n > BODY_LIMIT) { await reader.cancel().catch(() => {}); return { status: 413 }; }
      parts.push(Buffer.from(value));
    }
  }
  const body = Buffer.concat(parts);
  if (!signatureOk(secret, body, req.headers.get('x-line-signature'))) return { status: 401 };
  let parsed: unknown;
  try { parsed = JSON.parse(body.toString('utf8')); } catch { return { status: 400 }; }
  return { events: readEvents(parsed) };
}
