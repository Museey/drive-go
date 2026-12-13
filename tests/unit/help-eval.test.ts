// tools/help-eval.mjs against the mock Claude (no money): what it sends, how it grades, the report, and that it stops at
// the budget and without a key.   node --test tests/unit/help-eval.test.ts   (npm run test:unit)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { claudeMock, reply } from '../support/claude-mock.ts';

const run = (env: Record<string, string>, args: string[]) => new Promise<{ code: number; out: string }>(ok => {
  const e: Record<string, string | undefined> = { ...process.env, ...env };
  if (!env.ANTHROPIC_API_KEY) delete e.ANTHROPIC_API_KEY;
  if (!env.HELP_EVAL_ANTHROPIC_KEY) delete e.HELP_EVAL_ANTHROPIC_KEY;
  execFile(process.execPath, ['tools/help-eval.mjs', ...args], { env: e }, (err, stdout, stderr) =>
    ok({ code: err ? Number((err as { code?: number }).code ?? 1) : 0, out: stdout + stderr }));
});

test('help-eval: grades each answer, writes the report, sends no history, stops at the budget', async () => {
  const mock = await claudeMock(r => {
    const q = JSON.stringify(r.body.messages);
    if (q.includes('ต่ออายุ')) return { answer: { action: 'handoff', sameTopic: false, reply: 'ส่งต่อทีมงานครับ', handoffReason: 'money', teamNote: '', imageNote: '' } };
    if (q.includes('เข้าระบบครั้งแรก')) return reply('กรอกรหัสร้าน ชื่อผู้ใช้ และรหัสผ่านครับ');
    return reply('ไม่รู้ครับ');                                     // b02 must name the menu: fails
  });
  const dir = mkdtempSync(join(tmpdir(), 'help-eval-'));
  try {
    const env = { ANTHROPIC_API_KEY: 'test-not-a-key', HELP_EVAL_BASE_URL: mock.url };
    const r = await run(env, ['--only', 'b01,b02,h01', '--out', dir]);
    assert.equal(r.code, 1, r.out);                                 // one fails
    assert.equal(mock.requests.length, 3);
    for (const q of mock.requests) {
      assert.equal(q.body.model, 'claude-sonnet-5-5');
      assert.equal((q.body.messages as unknown[]).length, 1);       // the question alone
    }
    const day = new Date().toISOString().slice(0, 10);
    const j = JSON.parse(readFileSync(join(dir, `${day}-r1-part.json`), 'utf8'));
    assert.deepEqual(j.results.map((x: { id: string; ok: boolean }) => [x.id, x.ok]), [['b01', true], ['b02', false], ['h01', true]]);
    assert.deepEqual(j.results[1].miss, ['ไม่มีคำว่า "09 งานบุคคล"', 'ไม่มีคำว่า "เพิ่มพนักงาน"']);
    assert.equal(j.summary.passed, 2);
    assert.ok(j.summary.costUsd > 0);
    const md = readFileSync(join(dir, `${day}-r1-part.md`), 'utf8');
    assert.match(md, /ผ่าน \*\*2\/3\*\*/);
    assert.match(md, /\| h01 \| ส่งต่อ \| ต่ออายุเท่าไหร่ครับ \| ผ่าน \| handoff \(money\): ส่งต่อทีมงานครับ \|/);

    // Round 2 is Opus. The budget: the first answer costs more than it, so the run stops after one question.
    mock.requests.length = 0;
    const b = await run(env, ['--only', 'b01,b02', '--round', '2', '--budget', '0.001', '--out', dir]);
    assert.equal(b.code, 4, b.out);
    assert.equal(mock.requests.length, 1);
    assert.equal(mock.requests[0].body.model, 'claude-opus-5-5');

    // Claude Code's sessions set ANTHROPIC_BASE_URL to their own address: the eval does not follow it.
    // --check says where it would ask and asks nothing.
    const check = await run({ ANTHROPIC_API_KEY: 'test-not-a-key', ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' }, ['--check']);
    assert.equal(check.code, 0, check.out);
    assert.match(check.out, /56 ข้อ .* ถามที่ https:\/\/api\.anthropic\.com\n/);
    assert.match((await run(env, ['--check'])).out, new RegExp(`ถามที่ ${mock.url}\n`));

    // The key under the eval's own name (Claude Code's cloud environments keep ANTHROPIC_API_KEY from commands).
    mock.requests.length = 0;
    const own = await run({ HELP_EVAL_ANTHROPIC_KEY: 'test-not-a-key-2', HELP_EVAL_BASE_URL: mock.url }, ['--only', 'b01', '--out', dir]);
    assert.equal(own.code, 0, own.out);
    assert.equal(mock.requests[0].headers.authorization, 'Bearer test-not-a-key-2');   // the SDK sends the key this way

    // No key: nothing is asked. An unknown question id: nothing is asked.
    mock.requests.length = 0;
    assert.equal((await run({ HELP_EVAL_BASE_URL: mock.url }, ['--out', dir])).code, 2);
    assert.equal((await run(env, ['--only', 'b01,zz9', '--out', dir])).code, 2);
    assert.equal(mock.requests.length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    await mock.close();
  }
});
