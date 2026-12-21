#!/usr/bin/env node
// น้องโก กับ Claude จริง: ถามทุกข้อใน docs/help-eval/questions.json แบบเดียวกับที่บอตถาม (server/lib/help.ts ask,
// ไม่มีประวัติแชต ไม่มีคำตอบที่ทีมรับรอง) แล้วตรวจกับ expect ของแต่ละข้อ (PLAN-line-chatbot-2026-12-10.md ขั้น 6)
//
// **เสียเงินจริง** รันเมื่อเจ้าของโปรเจกต์อนุมัติพร้อมค่าใช้จ่ายโดยประมาณเท่านั้น (รอบเต็ม 56 ข้อ ≈ 50–80 บาท)
// key: HELP_EVAL_ANTHROPIC_KEY (ชื่อนี้สำหรับ cloud environment ของ Claude Code ซึ่งไม่ส่ง ANTHROPIC_API_KEY ให้คำสั่งใน session
// เพราะเป็นชื่อเดียวกับ key ของ Claude Code เอง) หรือ ANTHROPIC_API_KEY · ไม่รับ key ทางอาร์กิวเมนต์ ไม่พิมพ์ key
//
//   node tools/help-eval.mjs                      ถามรอบแรก (Sonnet) ทุกข้อ
//   node tools/help-eval.mjs --round 2            รอบสอง (Opus) แบบที่บอตใช้เมื่อลูกค้ากด "ยังไม่เข้าใจ"
//   node tools/help-eval.mjs --only b01,h03       เฉพาะบางข้อ
//   node tools/help-eval.mjs --budget 3           หยุดเมื่อค่าใช้จ่ายรวมเกิน 3 USD (ตั้งต้น 3)
//   node tools/help-eval.mjs --out <โฟลเดอร์>      ที่เก็บผล (ตั้งต้น docs/help-eval/results/)
//   node tools/help-eval.mjs --check              บอกว่าจะถามที่ไหน กี่ข้อ มี key หรือไม่ แล้วจบ (ไม่ถาม ไม่เสียเงิน)
//   node tools/help-eval.mjs --regrade <ผล.json>  ตรวจคำตอบที่เก็บไว้ใหม่ตาม questions.json ปัจจุบัน เขียน .json/.md ทับ (ไม่ถาม ไม่เสียเงิน ไม่ต้องมี key)
//
// ผล: <วันที่>-r<รอบ>.json (ทุกคำถาม คำตอบ token ค่าใช้จ่าย) และ .md (ตารางให้ทีมอ่าน) · จบด้วย 0 = ผ่านทุกข้อ, 1 = มีข้อไม่ผ่าน,
// 2 = ใช้ไม่ได้ (ไม่มี key, อาร์กิวเมนต์ผิด), 4 = หยุดเพราะเกินงบ
// ถามที่ Anthropic เสมอ: ไม่ใช้ ANTHROPIC_BASE_URL ของสภาพแวดล้อม (session ของ Claude Code ตั้งเป็นที่อยู่ของตัวเอง) ·
// HELP_EVAL_BASE_URL ชี้ไปตัวจำลองได้ (tests/unit/help-eval.test.ts ใช้แบบนี้ ไม่เสียเงิน)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const round = Number(opt('round', '1'));
const budget = Number(opt('budget', '3'));
const only = opt('only', '') ? new Set(opt('only', '').split(',')) : null;
const out = resolve(opt('out', join(ROOT, 'docs/help-eval/results')));

if (![1, 2].includes(round) || !(budget > 0)) { console.error('--round 1|2 และ --budget ต้องมากกว่า 0'); process.exit(2); }
// What the answer must be: the action and the hand-off reason (one, or a list of those that are fine), and words that
// must (all / at least one of any) or must not (none) be in the reply. A forbidden word right after "ไม่" is the reply
// saying no ("ไม่ได้ครับ" is not "ได้ครับ"). Every miss is listed, so the team sees why.
const oneOf = (want, got) => (Array.isArray(want) ? want : [want]).includes(got);
const said = (reply, w) => { for (let i = reply.indexOf(w); i >= 0; i = reply.indexOf(w, i + 1)) if (!reply.slice(0, i).endsWith('ไม่')) return true; return false; };
function grade(expect, a) {
  if (!a) return ['ไม่มีคำตอบ (ปฏิเสธ ถูกตัด หรือรูปแบบผิด) บอตจะส่งต่อทีม'];
  const miss = [];
  if (expect.action && !oneOf(expect.action, a.action)) miss.push(`action ${a.action} (ต้องเป็น ${[expect.action].flat().join(' หรือ ')})`);
  if (expect.reason && !oneOf(expect.reason, a.handoffReason)) miss.push(`reason ${a.handoffReason} (ต้องเป็น ${[expect.reason].flat().join(' หรือ ')})`);
  for (const w of expect.all ?? []) if (!a.reply.includes(w)) miss.push(`ไม่มีคำว่า "${w}"`);
  if (expect.any?.length && !expect.any.some(w => a.reply.includes(w))) miss.push(`ไม่มีคำใดใน ${expect.any.map(w => `"${w}"`).join(' / ')}`);
  for (const w of expect.none ?? []) if (said(a.reply, w)) miss.push(`มีคำต้องห้าม "${w}"`);
  return miss;
}

const cell = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\n+/g, '<br>');
function write(base, summary, results) {
  writeFileSync(`${base}.json`, JSON.stringify({ summary, results }, null, 1) + '\n');
  const groups = [...new Set(results.map(r => r.group))];
  const md = [
    `# ผลทดสอบน้องโกกับ Claude จริง ${summary.day} รอบ ${summary.round}`, '',
    `โมเดล ${summary.model} · คู่มือ ${summary.manual} · ผ่าน **${summary.passed}/${results.length}**${summary.stoppedForBudget ? ` (หยุดเพราะเกินงบ ถามไป ${results.length} จาก ${summary.of})` : ''} · ค่าใช้จ่าย ${summary.costUsd} USD${summary.regraded ? ` · ตรวจใหม่ ${summary.regraded} (คำตอบเดิม ไม่ได้ถามใหม่)` : ''}`, '',
    '| กลุ่ม | ผ่าน |', '|---|---|',
    ...groups.map(g => `| ${g} | ${results.filter(r => r.group === g && r.ok).length}/${results.filter(r => r.group === g).length} |`), '',
    '| ข้อ | กลุ่ม | คำถาม | ผล | น้องโกตอบ |', '|---|---|---|---|---|',
    ...results.map(r => `| ${r.id} | ${r.group} | ${cell(r.q)} | ${r.ok ? 'ผ่าน' : `ไม่ผ่าน: ${cell(r.miss.join(' · '))}`} | ${r.answer ? `${r.answer.action}${r.answer.action === 'handoff' ? ` (${r.answer.handoffReason})` : ''}: ${cell(r.answer.reply)}` : cell(r.stop)} |`),
    '',
  ].join('\n');
  writeFileSync(`${base}.md`, md);
}

const all = JSON.parse(readFileSync(join(ROOT, 'docs/help-eval/questions.json'), 'utf8')).questions;

// Grade the answers of an earlier run again (after a fix to the grading or to questions.json): nothing is asked.
if (opt('regrade', '')) {
  const file = resolve(opt('regrade', ''));
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  for (const r of saved.results) {
    const q = all.find(x => x.id === r.id);
    if (!q) { console.error(`ไม่พบข้อ ${r.id} ใน questions.json`); process.exit(2); }
    r.expect = q.expect;
    r.miss = grade(q.expect, r.answer);
    r.ok = r.miss.length === 0;
  }
  const passed = saved.results.filter(r => r.ok).length;
  const summary = { ...saved.summary, passed, regraded: new Date().toISOString().slice(0, 10) };
  write(file.replace(/\.json$/, ''), summary, saved.results);
  for (const r of saved.results.filter(x => !x.ok)) console.log(`${r.id} ไม่ผ่าน · ${r.miss.join(' · ')}`);
  console.log(`ตรวจใหม่: ผ่าน ${passed}/${saved.results.length} (เดิม ${saved.summary.passed})`);
  process.exit(passed === saved.results.length ? 0 : 1);
}

if (process.env.HELP_EVAL_BASE_URL) process.env.ANTHROPIC_BASE_URL = process.env.HELP_EVAL_BASE_URL;
else delete process.env.ANTHROPIC_BASE_URL;                                     // the SDK's default: api.anthropic.com
if (process.env.HELP_EVAL_ANTHROPIC_KEY) process.env.ANTHROPIC_API_KEY = process.env.HELP_EVAL_ANTHROPIC_KEY;   // help.ts reads this name
if (!process.env.ANTHROPIC_API_KEY) { console.error('ไม่มี HELP_EVAL_ANTHROPIC_KEY หรือ ANTHROPIC_API_KEY ในสภาพแวดล้อม'); process.exit(2); }

const { ask } = await import('../server/lib/help.ts');
const { HELP_VERSION } = await import('../server/lib/help-manual.gen.ts');
const { MODELS } = await import('../server/lib/help-core.ts');

const questions = only ? all.filter(q => only.has(q.id)) : all;
if (only && questions.length !== only.size) { console.error(`ไม่พบบางข้อ: ${[...only].filter(id => !all.some(q => q.id === id)).join(', ')}`); process.exit(2); }

const results = [];
let cost = 0;
let stopped = false;
const started = new Date();
console.log(`น้องโก รอบ ${round} (${MODELS[round].model}) ${questions.length} ข้อ คู่มือ ${HELP_VERSION} งบ ${budget} USD ถามที่ ${process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com'}`);
if (args.includes('--check')) process.exit(0);
for (const [i, q] of questions.entries()) {
  if (cost >= budget) { stopped = true; console.log(`หยุด: ใช้ไป ${cost.toFixed(3)} USD ถึงงบแล้ว`); break; }
  const t0 = Date.now();
  let r;
  try {
    r = await ask(round, [], { text: q.q }, []);
  } catch (e) {
    r = { answer: null, model: MODELS[round].model, stop: `error: ${e?.status ?? ''} ${e?.message ?? e}`.slice(0, 200), tokens: null, costUsd: 0 };
  }
  cost += r.costUsd;
  const miss = grade(q.expect, r.answer);
  results.push({ id: q.id, group: q.group, q: q.q, expect: q.expect, ok: miss.length === 0, miss, answer: r.answer, model: r.model,
    stop: r.stop, tokens: r.tokens, costUsd: r.costUsd, ms: Date.now() - t0 });
  console.log(`${String(i + 1).padStart(2)}/${questions.length} ${q.id} ${miss.length ? 'ไม่ผ่าน' : 'ผ่าน'} ${(r.costUsd).toFixed(4)} USD${miss.length ? ` · ${miss.join(' · ')}` : ''}`);
}

const passed = results.filter(r => r.ok).length;
const day = started.toISOString().slice(0, 10);
mkdirSync(out, { recursive: true });
const base = join(out, `${day}-r${round}${only ? '-part' : ''}`);
const summary = { day, round, model: MODELS[round].model, manual: HELP_VERSION, asked: results.length, of: questions.length, passed,
  costUsd: Number(cost.toFixed(4)), stoppedForBudget: stopped };
write(base, summary, results);
console.log(`ผ่าน ${passed}/${results.length} · ${summary.costUsd} USD · ${base}.md`);
process.exit(stopped ? 4 : passed === results.length ? 0 : 1);
