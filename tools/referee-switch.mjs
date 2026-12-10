// The numbers of docs/REFEREE-SWITCH.md, from the files as they are now. The legacy app is no longer the referee
// (owner 2026-12-07); the scenarios it had replaced and the golden folders no scenario used were deleted on 2026-12-08
// with the owner's approval. What is left to check: every scenario file runs, every golden folder belongs to a scenario
// file of the same name, no scenario reads another scenario's goldens, and nothing retired has come back.
// Reads only; prints Markdown.
//
//   node tools/referee-switch.mjs            the numbers, and the lists of anything out of place
//   node tools/referee-switch.mjs --summary  the numbers only
import { readFileSync, readdirSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, ROOT), 'utf8');
const { retired = [], added = [] } = JSON.parse(read('tests/intentional-changes.json'));
const specs = readdirSync(new URL('tests/scenarios/', ROOT)).filter(f => f.endsWith('.spec.ts'));
const goldens = readdirSync(new URL('tests/golden/', ROOT));
const num = f => Number(/^S(\d+)/.exec(f)[1]);
const byNum = (a, b) => num(a) - num(b) || a.localeCompare(b);
const id = f => f.split('-')[0];

// without comment lines: a comment that names the scenario a file replaced does not read its goldens
const code = t => t.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
const source = new Map(specs.map(f => [f, code(read(`tests/scenarios/${f}`))]));
const support = readdirSync(new URL('tests/support/', ROOT)).filter(f => /\.(ts|mjs)$/.test(f)).map(f => read(`tests/support/${f}`)).join('\n');

// A golden folder is read by its own scenario; any other scenario (or helper) that names it reads another's goldens.
const readers = folder => {
  const name = folder.replace(/\.spec\.ts$/, '');
  const out = specs.filter(f => f !== folder && source.get(f).includes(name));
  if (support.includes(name)) out.push('tests/support');
  return out;
};
const retiredFiles = new Set(retired.map(r => r.scenario));
const own = goldens.filter(g => specs.includes(g)).sort(byNum);
const orphans = goldens.filter(g => !specs.includes(g)).sort(byNum);
const readByOthers = goldens.filter(g => readers(g).length).sort(byNum);
const back = specs.filter(f => retiredFiles.has(f)).sort(byNum);
// an "added" scenario replaced later is "retired" too, and its file is gone with the others
const addedRunning = added.filter(a => !retiredFiles.has(a.scenario));
const addedMissing = addedRunning.filter(a => !specs.includes(a.scenario)).map(a => a.scenario);

console.log(`<!-- node tools/referee-switch.mjs -->`);
console.log(`| | จำนวน |\n|---|---|`);
console.log(`| ไฟล์สถานการณ์ (tests/scenarios) ทุกไฟล์รันกับระบบใหม่ | ${specs.length} |`);
console.log(`| · มีโฟลเดอร์เฉลยของตัวเอง | ${own.length} |`);
console.log(`| · ไม่มีโฟลเดอร์เฉลย (ตรวจด้วยเงื่อนไขในสถานการณ์เอง) | ${specs.length - own.length} |`);
console.log(`| โฟลเดอร์เฉลย (tests/golden) | ${goldens.length} |`);
console.log(`| · ไม่มีไฟล์สถานการณ์ชื่อเดียวกัน | ${orphans.length} |`);
console.log(`| · ถูกสถานการณ์อื่นอ่าน | ${readByOthers.length} |`);
console.log(`| สถานการณ์ "added" ใน tests/intentional-changes.json (ไม่มีคู่ในระบบเดิม) ที่รันอยู่ | ${addedRunning.length} (อีก ${added.length - addedRunning.length} ถูกแทนภายหลัง อยู่ใน "retired" ด้วย) |`);
console.log(`| สถานการณ์ "retired" ใน tests/intentional-changes.json (ลบแล้ว 2026-12-08, เก็บไว้เป็นบันทึก) | ${retired.length} |`);
console.log(`| · ไฟล์ที่กลับมาอยู่ใน tests/scenarios | ${back.length} |`);
if (process.argv.includes('--summary')) process.exit(0);

const list = (title, rows) => { if (rows.length) console.log(`\n### ${title} (${rows.length})\n\n${rows.join('\n')}`); };
list('โฟลเดอร์เฉลยที่ไม่มีไฟล์สถานการณ์ชื่อเดียวกัน', orphans.map(g => `- \`${g}\``));
list('โฟลเดอร์เฉลยที่ถูกสถานการณ์อื่นอ่าน', readByOthers.map(g => `- \`${g}\` อ่านโดย ${readers(g).map(id).join(' ')}`));
list('ไฟล์ "retired" ที่กลับมาอยู่ใน tests/scenarios', back.map(f => `- \`${f}\``));
list('สถานการณ์ "added" ที่ไม่มีไฟล์', addedMissing.map(f => `- \`${f}\``));
console.log(`\n### สถานการณ์ที่มีโฟลเดอร์เฉลยของตัวเอง (${own.length})\n`);
console.log(own.map(id).join(' '));
