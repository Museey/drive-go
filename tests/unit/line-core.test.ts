// LINE without the network (line-core.ts) and the calls to LINE against the mock LINE (line.ts, tests/support/line-mock.ts).
//   node --test tests/unit/line-core.test.ts   (npm run test:unit)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BODY_LIMIT, LIMIT, acceptWebhook, buttons, clip, loadingSeconds, readEvents, sign, signatureOk, text } from '../../server/lib/line-core.ts';
import { canSend, forgetToken, lineConfig, loading, picture, push, reply } from '../../server/lib/line.ts';
import { TEST_SECRET, ev, lineEnv, lineMock, userId, webhookRequest } from '../support/line-mock.ts';

const U1 = userId(1);

test('signature: right, wrong, missing, another secret, a changed body', () => {
  const body = Buffer.from('{"events":[]}');
  const sig = sign(TEST_SECRET, body);
  assert.equal(signatureOk(TEST_SECRET, body, sig), true);
  assert.equal(signatureOk(TEST_SECRET, body, null), false);
  assert.equal(signatureOk(TEST_SECRET, body, ''), false);
  assert.equal(signatureOk(TEST_SECRET, body, 'not base64 at all!!'), false);
  assert.equal(signatureOk(TEST_SECRET, body, sign('another secret', body)), false);
  assert.equal(signatureOk(TEST_SECRET, Buffer.from('{"events":[ ]}'), sig), false);
  assert.equal(signatureOk('', body, sig), false);
});

const request = (body: string, headers: Record<string, string>) => new Request('http://x/api/line/webhook', { method: 'POST', body, headers });

test('webhook: 503 without a secret, 401 unsigned or forged, 413 too large, 400 signed but not JSON, else the events', async () => {
  const ok = webhookRequest([ev.text(U1, 'สวัสดี')]);
  assert.deepEqual(await acceptWebhook(request(ok.body, ok.headers), ''), { status: 503 });
  assert.deepEqual(await acceptWebhook(request(ok.body, { 'content-type': 'application/json' }), TEST_SECRET), { status: 401 });
  const forged = webhookRequest([ev.text(U1, 'สวัสดี')], 'guessed secret');
  assert.deepEqual(await acceptWebhook(request(forged.body, forged.headers), TEST_SECRET), { status: 401 });
  const big = 'x'.repeat(BODY_LIMIT + 1);
  assert.deepEqual(await acceptWebhook(request(big, { 'x-line-signature': sign(TEST_SECRET, big) }), TEST_SECRET), { status: 413 });
  // A body larger than its content-length says is still cut off at the limit (no content-length: a stream).
  const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(big)); c.close(); } });
  const streamed = new Request('http://x/', { method: 'POST', body: stream, headers: { 'x-line-signature': sign(TEST_SECRET, big) }, duplex: 'half' } as RequestInit);
  assert.deepEqual(await acceptWebhook(streamed, TEST_SECRET), { status: 413 });
  const notJson = 'not json';
  assert.deepEqual(await acceptWebhook(request(notJson, { 'x-line-signature': sign(TEST_SECRET, notJson) }), TEST_SECRET), { status: 400 });
  const got = await acceptWebhook(request(ok.body, ok.headers), TEST_SECRET);
  assert.ok('events' in got);
  assert.equal(got.events.length, 1);
  assert.equal(got.events[0].kind, 'text');
});

test('events: every kind the bot uses, and the ones it leaves alone', () => {
  const group = { ...ev.text(U1, 'ในกลุ่ม'), source: { type: 'group', groupId: 'C1', userId: U1 } };
  const room = { ...ev.text(U1, 'ในห้อง'), source: { type: 'room', roomId: 'R1', userId: U1 } };
  const standby = { ...ev.text(U1, 'standby'), mode: 'standby' };
  const badUser = ev.text('U123', 'ไม่ใช่ userId');
  const redelivered = { ...ev.text(U1, 'ส่งซ้ำ'), deliveryContext: { isRedelivery: true } };
  const audio = { ...ev.text(U1, ''), message: { id: '5', type: 'audio' } };
  const unfollow = { ...ev.follow(U1), type: 'unfollow' };
  const got = readEvents({ events: [ev.text(U1, 'สวัสดี'), ev.image(U1, '777'), ev.sticker(U1), ev.postback(U1, 'a=1'), ev.follow(U1),
    group, room, standby, badUser, redelivered, audio, unfollow, null, 'x'] });
  assert.deepEqual(got.map(e => e.kind), ['text', 'image', 'sticker', 'postback', 'follow',
    'ignored', 'ignored', 'ignored', 'ignored', 'text', 'other-message', 'ignored', 'ignored', 'ignored']);
  const t = got[0];
  assert.ok(t.kind === 'text' && t.text === 'สวัสดี' && t.userId === U1 && t.replyToken.startsWith('reply-') && !t.redelivery);
  assert.ok(got[1].kind === 'image' && got[1].messageId === '777' && !got[1].external);
  assert.ok(got[3].kind === 'postback' && got[3].data === 'a=1');
  assert.ok(got[9].kind === 'text' && got[9].redelivery);
  assert.ok(got[10].kind === 'other-message' && got[10].type === 'audio');
  assert.deepEqual(readEvents({}), []);
  assert.deepEqual(readEvents(null), []);
  assert.deepEqual(readEvents({ events: 'x' }), []);
  // At most 100 events from one body, and an overlong text or postback is cut to LINE's own limits.
  assert.equal(readEvents({ events: Array.from({ length: 150 }, () => ev.sticker(U1)) }).length, 100);
  const long = readEvents({ events: [ev.text(U1, 'ก'.repeat(9000)), ev.postback(U1, 'd'.repeat(900))] });
  assert.ok(long[0].kind === 'text' && long[0].text.length === LIMIT.text);
  assert.ok(long[1].kind === 'postback' && long[1].data.length === LIMIT.data);
});

test('messages stay inside LINE\'s limits, whatever the text', () => {
  assert.equal(clip('สั้น', 20), 'สั้น');
  assert.equal(clip('ก'.repeat(30), 20).length, 20);
  assert.ok(clip('ก'.repeat(30), 20).endsWith('…'));
  // An emoji (two UTF-16 units) is never cut in half.
  const e = clip('a'.repeat(18) + '😀😀', 20);
  assert.ok(!/[\uD800-\uDBFF]…$/.test(e), e);
  const m = text('ข'.repeat(6000), Array.from({ length: 20 }, (_, i) => ({ type: 'message' as const, label: 'ปุ่มที่ยาวมากเกินกว่ายี่สิบตัวอักษร ' + i, text: 'x' })));
  assert.equal((m.text as string).length, LIMIT.text);
  const items = (m.quickReply as { items: { action: { label: string } }[] }).items;
  assert.equal(items.length, LIMIT.quickItems);
  assert.ok(items.every(i => i.action.label.length <= LIMIT.label));
  assert.equal(text('ไม่มีปุ่ม').quickReply, undefined);
  const b = buttons('ก'.repeat(500), 'ค'.repeat(300), [{ type: 'postback', label: 'อนุมัติ', data: 'x', displayText: 'อนุมัติ' }]);
  assert.equal((b.altText as string).length, LIMIT.altText);
  assert.equal(((b.template as { text: string }).text).length, LIMIT.buttonsText);
  assert.throws(() => buttons('a', 'b', []));
  assert.throws(() => buttons('a', 'b', Array.from({ length: 5 }, () => ({ type: 'message' as const, label: 'x', text: 'x' }))));
  assert.throws(() => text('x', [{ type: 'postback', label: 'x', data: 'd'.repeat(301) }]));
  assert.deepEqual([1, 5, 6, 20, 59, 61, 600].map(loadingSeconds), [5, 5, 10, 20, 60, 60, 60]);
});

test('settings: off without a secret, a token from the channel id or a long-lived one', () => {
  assert.equal(canSend(lineConfig({})), false);
  assert.equal(canSend(lineConfig({ LINE_CHANNEL_SECRET: 's' })), false);
  assert.equal(canSend(lineConfig({ LINE_CHANNEL_SECRET: 's', LINE_CHANNEL_ID: '1' })), true);
  assert.equal(canSend(lineConfig({ LINE_CHANNEL_SECRET: 's', LINE_CHANNEL_ACCESS_TOKEN: 't' })), true);
  const c = lineConfig({});
  assert.equal(c.api, 'https://api.line.me');
  assert.equal(c.data, 'https://api-data.line.me');
  assert.equal(lineConfig({ LINE_API_BASE: 'http://127.0.0.1:9/' }).data, 'http://127.0.0.1:9');
});

test('calls to the mock LINE: one token for many calls, a new one after a 401, the retry key, a picture', async () => {
  const mock = await lineMock();
  try {
    forgetToken();
    const c = lineConfig(lineEnv(mock));
    await loading(c, U1, 20);
    await reply(c, 'reply-1', [text('ตอบ')]);
    await push(c, U1, [text('แจ้ง')], 'key-1');
    assert.equal(mock.tokensIssued, 1);
    assert.deepEqual(mock.calls.map(x => x.path), ['/oauth2/v3/token', '/v2/bot/chat/loading/start', '/v2/bot/message/reply', '/v2/bot/message/push']);
    assert.deepEqual(mock.calls[1].body, { chatId: U1, loadingSeconds: 20 });
    assert.deepEqual(mock.replies(), [{ replyToken: 'reply-1', messages: [{ type: 'text', text: 'ตอบ' }] }]);
    assert.equal(mock.calls[3].retryKey, 'key-1');
    assert.match(mock.calls[2].auth, /^Bearer mock-token-1$/);
    // LINE stops accepting the token: a new one, the same call once more.
    mock.failNext('/v2/bot/message/reply', 401);
    await reply(c, 'reply-2', [text('อีกครั้ง')]);
    assert.equal(mock.tokensIssued, 2);
    // Another failure is the caller's to handle (e.g. 429 when the month's quota is used up).
    mock.failNext('/v2/bot/message/push', 429);
    await assert.rejects(push(c, U1, [text('x')]), /LINE push: HTTP 429/);
    // A wrong channel secret: no token.
    forgetToken();
    await assert.rejects(reply(lineConfig({ ...lineEnv(mock), LINE_CHANNEL_SECRET: 'wrong' }), 'r', [text('x')]), /LINE token: HTTP 400/);
    forgetToken();
    // Pictures: an image comes back; not an image, too large, unknown or a strange id → null.
    mock.pictures.set('111', { type: 'image/png', data: Buffer.from('PNG') });
    mock.pictures.set('222', { type: 'application/pdf', data: Buffer.from('PDF') });
    mock.pictures.set('333', { type: 'image/jpeg', data: Buffer.alloc(5 * 1024 * 1024 + 1) });
    assert.deepEqual(await picture(c, '111'), { type: 'image/png', data: Buffer.from('PNG') });
    assert.equal(await picture(c, '222'), null);
    assert.equal(await picture(c, '333'), null);
    await assert.rejects(picture(c, '444'), /HTTP 404/);
    assert.equal(await picture(c, '../../etc'), null);
    // A long-lived token is used as it is, without asking for one.
    const before = mock.tokensIssued;
    await reply(lineConfig({ ...lineEnv(mock), LINE_CHANNEL_ACCESS_TOKEN: 'long-lived-test-token' }), 'r', [text('x')]);
    assert.equal(mock.tokensIssued, before);
  } finally {
    await mock.close();
  }
});

test('events after the answer: one failure does not stop the rest, and the error kept has no chat text or user id', async () => {
  const { handleEvents } = await import('../../server/lib/line-bot.ts');
  const kept: unknown[][] = [];
  const db = { query: async (_sql: string, values: unknown[]) => { kept.push(values); return { rows: [] }; } };
  const seen: string[] = [];
  const events = readEvents({ events: [ev.text(U1, 'ความลับ 0812345678'), ev.sticker(U1), { ...ev.text(U1, 'กลุ่ม'), source: { type: 'group' } }] });
  await handleEvents(() => db as never, events, async e => { seen.push(e.kind); if (e.kind === 'text') throw new Error('LINE reply: HTTP 500'); });
  assert.deepEqual(seen, ['text', 'sticker']);
  assert.equal(kept.length, 1);
  const row = JSON.stringify(kept[0]);
  assert.match(row, /line text: LINE reply: HTTP 500/);
  assert.ok(!row.includes('ความลับ') && !row.includes('0812345678') && !row.includes(U1), row);
});
