// น้องโก without the network (help-core.ts): what Claude is sent, the answer's checks, the log's scrubbing, the limits.
//   node --test server/lib/help-core.test.ts   (npm run test:unit)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANSWER_SCHEMA, KEEP, MODELS, TEXT, answerMessages, bangkokDay, costUsd, limits, messages, noticeDue, quotaKey, readAnswer,
  roundAfter, scrub, system,
} from './help-core.ts';
import { HELP_VERSION, MANUAL, PERSONA } from './help-manual.gen.ts';
import { LIMIT } from './line-core.ts';

test('the system prompt: the same every time, persona → manual (1 hour) → approved answers (5 minutes), nothing per request', () => {
  const a = system([]), b = system([]);
  assert.deepEqual(a, b);
  assert.equal(a.length, 2);
  assert.equal(a[0].text, PERSONA);
  assert.equal(a[0].cache_control, undefined);
  assert.ok(a[1].text.includes(MANUAL) && a[1].text.includes(HELP_VERSION));
  assert.deepEqual(a[1].cache_control, { type: 'ephemeral', ttl: '1h' });
  const c = system([{ question: 'เพิ่มพนักงาน', answer: 'เมนู 09' }]);
  assert.deepEqual(c.slice(0, 2), a, 'an approved answer does not change the cached manual');
  assert.deepEqual(c[2].cache_control, { type: 'ephemeral', ttl: '5m' });
  assert.match(c[2].text, /ถาม: เพิ่มพนักงาน\nตอบ: เมนู 09/);
  // Nothing that changes by request or by day.
  const all = JSON.stringify(c);
  assert.ok(!/2026-\d\d-\d\d|U[0-9a-f]{32}/.test(all));
});

test('the chat as Claude\'s turns: alternating, starting with the customer, the last 10, a picture before its words', () => {
  const h = Array.from({ length: 14 }, (_, i) => ({ role: (i % 2 ? 'assistant' : 'user') as 'user' | 'assistant', text: `t${i}` }));
  const m = messages(h, { text: 'ใหม่' });
  assert.equal(m[0].role, 'user');
  m.forEach((x, i) => { if (i) assert.notEqual(x.role, m[i - 1].role); });
  assert.deepEqual(m.at(-1)!.content.at(-1), { type: 'text', text: 'ใหม่' });
  // The history ends on the assistant at t13; the last 10 are t4..t13; t4 is the customer's.
  assert.deepEqual(m[0].content[0], { type: 'text', text: 't4' });
  const p = messages([], { text: '', image: { type: 'image/png', data: Buffer.from('x') } });
  assert.equal(p.length, 1);
  assert.equal((p[0].content[0] as { type: string }).type, 'image');
  assert.match((p[0].content[1] as { text: string }).text, /รูปหน้าจอ/);
  // A history that starts with the bot (cut in the middle) still starts with the customer.
  const q = messages([{ role: 'assistant', text: 'a' }, { role: 'user', text: 'u' }], { text: 'n' });
  assert.equal(q[0].role, 'user');
  assert.equal(q.length, 1);
});

test('the answer: the schema\'s fields, a wrong shape is null, notes are scrubbed and cut', () => {
  assert.deepEqual([...ANSWER_SCHEMA.required].sort(), ['action', 'handoffReason', 'imageNote', 'reply', 'sameTopic', 'teamNote']);
  assert.equal(ANSWER_SCHEMA.additionalProperties, false);
  const ok = { action: 'answer', sameTopic: false, reply: 'ตอบ', handoffReason: 'none', teamNote: '', imageNote: '' };
  assert.deepEqual(readAnswer(JSON.stringify(ok)), ok);
  assert.equal(readAnswer('not json'), null);
  assert.equal(readAnswer('null'), null);
  assert.equal(readAnswer(JSON.stringify({ ...ok, action: 'delete-everything' })), null);
  assert.equal(readAnswer(JSON.stringify({ ...ok, sameTopic: 'yes' })), null);
  assert.equal(readAnswer(JSON.stringify({ ...ok, reply: '   ' })), null);
  const h = readAnswer(JSON.stringify({ ...ok, action: 'handoff', reply: '', handoffReason: 'none', teamNote: 'โทร 081-234-5678 อีเมล a@b.co ' + 'ก'.repeat(300) }))!;
  assert.equal(h.handoffReason, 'unknown');
  assert.ok(!h.teamNote.includes('081') && !h.teamNote.includes('a@b.co'), h.teamNote);
  assert.ok(h.teamNote.length <= 120);
  assert.equal(readAnswer(JSON.stringify({ ...ok, handoffReason: 'money' }))!.handoffReason, 'none', 'a reason only with a hand-over');
  assert.equal(readAnswer(JSON.stringify({ ...ok, reply: 'ข'.repeat(3000) }))!.reply.length, 1500);
});

test('the log keeps no phone, e-mail, ID or account number, or number plate', () => {
  const s = scrub('โทร 081-234-5678 หรือ 0812345678 อีเมล daeng@example.com บัตร 1 2345 67890 12 3 บัญชี 123-4-56789-0 รถ กข 1234 และ 1กก 99 ส่วนเมนู 06 กับ ภ.พ.30 ปี 2569 ยอด 1,500 บาท');
  for (const bad of ['081-234-5678', '0812345678', 'daeng@example.com', '1 2345 67890 12 3', '123-4-56789-0', 'กข 1234', '1กก 99']) assert.ok(!s.includes(bad), `${bad} in ${s}`);
  for (const good of ['เมนู 06', 'ภ.พ.30', '2569', '1,500 บาท']) assert.ok(s.includes(good), `${good} lost: ${s}`);
});

test('counters by a hash, the Bangkok day, limits from the settings', () => {
  const u = 'U' + '0'.repeat(31) + '1';
  assert.match(quotaKey(u), /^[0-9a-f]{64}$/);
  assert.notEqual(quotaKey(u), quotaKey('U' + '0'.repeat(31) + '2'));
  assert.ok(!quotaKey(u).includes(u.slice(1)));
  assert.equal(bangkokDay(new Date('2026-10-12T17:00:00Z')), '2026-10-13');
  assert.equal(bangkokDay(new Date('2026-10-12T16:59:59Z')), '2026-10-12');
  assert.deepEqual(limits({}), { perUser: 30, total: 300 });
  assert.deepEqual(limits({ HELP_PER_USER_DAY: '20', HELP_TOTAL_DAY: '100' }), { perUser: 20, total: 100 });
  assert.deepEqual(limits({ HELP_PER_USER_DAY: '-1', HELP_TOTAL_DAY: 'x' }), { perUser: 30, total: 300 });
});

test('cost: cache reads, 5-minute and 1-hour writes at their prices', () => {
  // Sonnet, a warm question: 45k read + 1.5k in + 0.6k out.
  assert.equal(costUsd('claude-sonnet-5-5', { input_tokens: 1500, output_tokens: 600, cache_read_input_tokens: 45000 }), 0.0135);
  // Sonnet, the manual written to the 1-hour cache.
  assert.equal(costUsd('claude-sonnet-5-5', { input_tokens: 1500, output_tokens: 600, cache_creation_input_tokens: 45000, cache_creation: { ephemeral_1h_input_tokens: 45000 } }), 0.189);
  // Opus, written to the 5-minute cache.
  assert.equal(costUsd('claude-opus-5-5', { input_tokens: 2000, output_tokens: 1000, cache_creation_input_tokens: 45000 }), 0.253);
  assert.equal(MODELS[1].model, 'claude-sonnet-5-5');
  assert.equal(MODELS[2].model, 'claude-opus-5-5');
});

test('LINE messages: inside LINE\'s limits, the notice once a day, a hand-over offers "ถามน้องโกต่อ"', () => {
  const long = { action: 'answer' as const, sameTopic: false, reply: 'ค'.repeat(1500), handoffReason: 'none' as const, teamNote: '', imageNote: '' };
  for (const notice of [true, false]) {
    const [m] = answerMessages(long, notice);
    assert.ok((m.text as string).length <= LIMIT.text);
    assert.equal((m.text as string).includes(TEXT.notice), notice);
  }
  const [h] = answerMessages({ ...long, action: 'handoff', reply: 'เรื่องเงินทีมจะช่วยครับ', handoffReason: 'money' }, false);
  assert.match(h.text as string, new RegExp(TEXT.handedOver));
  assert.deepEqual((h.quickReply as { items: { action: { label: string } }[] }).items.map(i => i.action.label), [TEXT.resume]);
  for (const t of Object.values(TEXT)) assert.ok(t.length <= LIMIT.text);
  for (const t of [TEXT.confused, TEXT.human, TEXT.resume]) assert.ok(t.length <= LIMIT.label, t);
  const now = new Date('2026-10-13T02:00:00Z');
  assert.equal(noticeDue(null, now), true);
  assert.equal(noticeDue(new Date(now.getTime() - 3600_000), now), false);
  assert.equal(noticeDue(new Date(now.getTime() - KEEP.noticeHours * 3600_000), now), true);
});

test('rounds: an ask keeps the round, a new topic goes back to Sonnet, the same topic stays', () => {
  const a = { action: 'answer' as const, sameTopic: true, reply: 'x', handoffReason: 'none' as const, teamNote: '', imageNote: '' };
  assert.equal(roundAfter(2, a), 2);
  assert.equal(roundAfter(2, { ...a, sameTopic: false }), 1);
  assert.equal(roundAfter(2, { ...a, action: 'ask', sameTopic: false }), 2);
  assert.equal(roundAfter(1, a), 1);
});
