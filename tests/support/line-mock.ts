// A stand-in for the LINE Messaging API (PLAN-line-chatbot-2026-12-10.md "เทสต์"): nothing is sent to LINE in a test.
// It is a real HTTP server on a random port, because the DriveGo server process calls it (LINE_API_BASE and
// LINE_DATA_BASE point here). It records every call, answers like LINE, and signs webhook events the way LINE does
// so a test can post them to the server's /api/line/webhook.
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { createHmac, randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';

export const TEST_SECRET = 'line-test-secret-not-real';
export const TEST_CHANNEL = '2000000000';

export interface LineCall { path: string; method: string; auth: string; retryKey: string; body: unknown }

export interface LineMock {
  url: string;
  calls: LineCall[];
  // What the bot sent: replies (by token) and pushes (by user), the text of each message in order.
  replies(): { replyToken: string; messages: Record<string, unknown>[] }[];
  pushes(): { to: string; messages: Record<string, unknown>[] }[];
  // A picture a test lets a customer send: message id → bytes and type.
  pictures: Map<string, { type: string; data: Buffer }>;
  // Make the next n calls to a path fail with this status (e.g. 401 once to test a new token, 429 for an empty quota).
  failNext(path: string, status: number, times?: number): void;
  tokensIssued: number;
  close(): Promise<void>;
}

const read = (req: IncomingMessage) => new Promise<Buffer>((ok, bad) => {
  const parts: Buffer[] = [];
  req.on('data', d => parts.push(d)).on('end', () => ok(Buffer.concat(parts))).on('error', bad);
});

export async function lineMock(): Promise<LineMock> {
  const calls: LineCall[] = [];
  const pictures = new Map<string, { type: string; data: Buffer }>();
  const failures = new Map<string, { status: number; times: number }>();
  const valid = new Set<string>();
  let issued = 0;
  const server: Server = createServer(async (req, res) => {
    const raw = await read(req);
    const path = (req.url ?? '').split('?')[0];
    const auth = String(req.headers.authorization ?? '');
    let body: unknown = raw.toString('utf8');
    try { body = JSON.parse(raw.toString('utf8')); } catch { /* form or empty */ }
    calls.push({ path, method: req.method ?? '', auth, retryKey: String(req.headers['x-line-retry-key'] ?? ''), body });
    const send = (status: number, b: unknown = {}) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };
    // Control routes for a test in another process (the scenarios: the mock runs in Playwright's global setup).
    if (path === '/__test/calls') { calls.pop(); return send(200, calls); }
    if (path === '/__test/picture' && req.method === 'POST') {
      calls.pop();
      const b = body as { id: string; type: string; base64: string };
      pictures.set(b.id, { type: b.type, data: Buffer.from(b.base64, 'base64') });
      return send(200, {});
    }
    const f = failures.get(path);
    if (f && f.times > 0) { f.times--; return send(f.status, { message: 'mock failure' }); }
    if (path === '/oauth2/v3/token') {
      const form = new URLSearchParams(raw.toString('utf8'));
      if (form.get('client_id') !== TEST_CHANNEL || form.get('client_secret') !== TEST_SECRET) return send(400, { error: 'invalid_client' });
      const token = `mock-token-${++issued}`;
      valid.add(token);
      return send(200, { token_type: 'Bearer', access_token: token, expires_in: 900 });
    }
    if (!valid.has(auth.replace(/^Bearer /, '')) && auth !== 'Bearer long-lived-test-token') return send(401, { message: 'Authentication failed' });
    const m = /^\/v2\/bot\/message\/(\d+)\/content$/.exec(path);
    if (m) {
      const p = pictures.get(m[1]);
      if (!p) return send(404, { message: 'Not found' });
      res.writeHead(200, { 'content-type': p.type, 'content-length': String(p.data.length) });
      return res.end(p.data);
    }
    if (['/v2/bot/message/reply', '/v2/bot/message/push', '/v2/bot/chat/loading/start'].includes(path)) return send(200, {});
    send(404, { message: 'Not found' });
  });
  await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    url, calls, pictures,
    replies: () => calls.filter(c => c.path === '/v2/bot/message/reply').map(c => c.body as { replyToken: string; messages: Record<string, unknown>[] }),
    pushes: () => calls.filter(c => c.path === '/v2/bot/message/push').map(c => c.body as { to: string; messages: Record<string, unknown>[] }),
    failNext: (path, status, times = 1) => { failures.set(path, { status, times }); },
    get tokensIssued() { return issued; },
    close: () => new Promise<void>(ok => server.close(() => ok())),
  };
}

// What the bot sent, read from another process (a scenario): the calls the mock got.
export async function lineCalls(url: string): Promise<LineCall[]> {
  return (await fetch(`${url}/__test/calls`)).json() as Promise<LineCall[]>;
}

// The environment that points the server at the mock (stateless token, as the plan's default).
export const lineEnv = (mock: LineMock) => ({ LINE_CHANNEL_SECRET: TEST_SECRET, LINE_CHANNEL_ID: TEST_CHANNEL, LINE_API_BASE: mock.url });

// LINE's webhook events, as LINE writes them. Their ids and reply tokens are unique across the test processes that share
// one server (Playwright's workers): the same id twice is an event LINE sent again, and the server drops it.
let seq = 0;
const run = randomBytes(5).toString('hex');
const base = (userId: string) => ({
  mode: 'active', timestamp: Date.UTC(2026, 9, 13, 2), webhookEventId: `01TEST${run}${String(++seq).padStart(10, '0')}`,
  source: { type: 'user', userId }, deliveryContext: { isRedelivery: false }, replyToken: `reply-${run}-${seq}`,
});
export const ev = {
  text: (userId: string, text: string) => ({ type: 'message', ...base(userId), message: { id: String(100000 + seq), type: 'text', text } }),
  image: (userId: string, messageId: string) => ({ type: 'message', ...base(userId), message: { id: messageId, type: 'image', contentProvider: { type: 'line' } } }),
  sticker: (userId: string) => ({ type: 'message', ...base(userId), message: { id: String(100000 + seq), type: 'sticker', packageId: '1', stickerId: '1' } }),
  postback: (userId: string, data: string) => ({ type: 'postback', ...base(userId), postback: { data } }),
  follow: (userId: string) => ({ type: 'follow', ...base(userId) }),
};

// A webhook request as LINE sends it: the body and its signature (with another secret = a forged request).
export function webhookRequest(events: unknown[], secret = TEST_SECRET): { body: string; headers: Record<string, string> } {
  const body = JSON.stringify({ destination: 'Utest', events });
  return { body, headers: { 'content-type': 'application/json', 'x-line-signature': createHmac('sha256', secret).update(body).digest('base64') } };
}

// Valid-looking LINE user ids for tests (U + 32 hex digits).
export const userId = (n: number) => 'U' + n.toString(16).padStart(32, '0');
