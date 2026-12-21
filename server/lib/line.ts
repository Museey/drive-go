// Calls to the LINE Messaging API (PLAN-line-chatbot-2026-12-10.md, step 2): reply, push, the loading animation and
// a picture a customer sent. line-core.ts builds what is sent; this file only sends it.
//
// Settings (DigitalOcean → drivego-test → Settings → web → Environment Variables, encrypted; never in the repository):
//   LINE_CHANNEL_SECRET                       checks the webhook's signature; without it the webhook answers 503
//   LINE_CHANNEL_ID + LINE_CHANNEL_SECRET     a stateless channel access token (15 minutes), fetched when needed
//   or LINE_CHANNEL_ACCESS_TOKEN              a long-lived token issued in LINE Developers instead
//   LINE_API_BASE, LINE_DATA_BASE             the tests' mock LINE (tests/support/line-mock.ts); unset = LINE itself
import { randomUUID } from 'node:crypto';
import { type Message, loadingSeconds } from './line-core.ts';

export const IMAGE_LIMIT = 5 * 1024 * 1024;
const TIMEOUT = 10_000;

export interface LineConfig { secret: string; channelId: string; accessToken: string; api: string; data: string }

export function lineConfig(env: Record<string, string | undefined> = process.env): LineConfig {
  const api = (env.LINE_API_BASE || 'https://api.line.me').replace(/\/+$/, '');
  return {
    secret: env.LINE_CHANNEL_SECRET ?? '',
    channelId: env.LINE_CHANNEL_ID ?? '',
    accessToken: env.LINE_CHANNEL_ACCESS_TOKEN ?? '',
    api,
    data: (env.LINE_DATA_BASE || (env.LINE_API_BASE ? api : 'https://api-data.line.me')).replace(/\/+$/, ''),
  };
}

// Whether the server may send at all: a secret and a way to get a token.
export const canSend = (c: LineConfig) => !!c.secret && (!!c.accessToken || !!c.channelId);

export class LineError extends Error {
  status: number;
  what: string;
  constructor(status: number, what: string) { super(`LINE ${what}: HTTP ${status}`); this.status = status; this.what = what; }
}

// The stateless token, kept until a minute before it ends (one web instance; another instance fetches its own).
let cached: { key: string; token: string; until: number } | null = null;
export function forgetToken() { cached = null; }

async function token(c: LineConfig, now = Date.now()): Promise<string> {
  if (c.accessToken) return c.accessToken;
  const key = `${c.api}|${c.channelId}`;
  if (cached && cached.key === key && cached.until > now) return cached.token;
  const r = await fetch(`${c.api}/oauth2/v3/token`, {
    method: 'POST', signal: AbortSignal.timeout(TIMEOUT),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: c.channelId, client_secret: c.secret }),
  });
  if (!r.ok) throw new LineError(r.status, 'token');
  const b = await r.json() as { access_token?: string; expires_in?: number };
  if (!b.access_token) throw new LineError(r.status, 'token');
  cached = { key, token: b.access_token, until: now + Math.max(60, (b.expires_in ?? 900) - 60) * 1000 };
  return b.access_token;
}

// One call with the token; a 401 (a token LINE no longer accepts) fetches a new one and tries once more.
async function call(c: LineConfig, what: string, url: string, init: RequestInit): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const t = await token(c);
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT), headers: { ...(init.headers as Record<string, string>), authorization: `Bearer ${t}` } });
    if (r.status === 401 && attempt === 0 && !c.accessToken) { forgetToken(); continue; }
    if (!r.ok) { await r.body?.cancel().catch(() => {}); throw new LineError(r.status, what); }
    return r;
  }
}

const post = (c: LineConfig, what: string, path: string, body: unknown, extra: Record<string, string> = {}) =>
  call(c, what, `${c.api}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) });

// A reply uses the event's reply token (valid about a minute, once) and does not count against the monthly quota.
export async function reply(c: LineConfig, replyToken: string, messages: Message[]): Promise<void> {
  await post(c, 'reply', '/v2/bot/message/reply', { replyToken, messages: messages.slice(0, 5) });
}

// A push counts against the monthly quota. The retry key makes a repeated call (after a timeout) send only once.
export async function push(c: LineConfig, to: string, messages: Message[], retryKey: string = randomUUID()): Promise<void> {
  await post(c, 'push', '/v2/bot/message/push', { to, messages: messages.slice(0, 5) }, { 'x-line-retry-key': retryKey });
}

// "…" under the chat while the bot thinks; it ends by itself or when the bot's message arrives.
export async function loading(c: LineConfig, chatId: string, seconds: number): Promise<void> {
  await post(c, 'loading', '/v2/bot/chat/loading/start', { chatId, loadingSeconds: loadingSeconds(seconds) });
}

// A picture a customer sent: image types only, at most IMAGE_LIMIT bytes, else null (the bot says it could not read it).
export async function picture(c: LineConfig, messageId: string): Promise<{ type: string; data: Buffer } | null> {
  if (!/^\d{1,30}$/.test(messageId)) return null;
  const r = await call(c, 'content', `${c.data}/v2/bot/message/${messageId}/content`, { method: 'GET' });
  const type = (r.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(type) || Number(r.headers.get('content-length') || 0) > IMAGE_LIMIT || !r.body) {
    await r.body?.cancel().catch(() => {});
    return null;
  }
  const parts: Buffer[] = [];
  let n = 0;
  const reader = r.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > IMAGE_LIMIT) { await reader.cancel().catch(() => {}); return null; }
    parts.push(Buffer.from(value));
  }
  return { type, data: Buffer.concat(parts) };
}
