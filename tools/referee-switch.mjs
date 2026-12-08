// The lists of docs/REFEREE-SWITCH.md, from the files as they are now (the legacy app is no longer the referee,
// owner 2026-12-07): which scenario files no longer run, which golden folders no scenario uses, and which goldens
// recorded from the legacy app are still read by the scenarios that replaced theirs. Reads only; prints Markdown.
//
//   node tools/referee-switch.mjs            the lists
//   node tools/referee-switch.mjs --summary  the numbers only
import { readFileSync, readdirSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, ROOT), 'utf8');
const { replaced, added = [] } = JSON.parse(read('tests/intentional-changes.json'));
const specs = readdirSync(new URL('tests/scenarios/', ROOT)).filter(f => f.endsWith('.spec.ts'));
const goldens = readdirSync(new URL('tests/golden/', ROOT));
const num = f => Number(/^S(\d+)/.exec(f)[1]);
const byNum = (a, b) => num(a) - num(b) || a.localeCompare(b);
const id = f => f.split('-')[0];

const replacedBy = new Map(replaced.map(r => [r.scenario, r.by]));
const running = specs.filter(f => !replacedBy.has(f)).sort(byNum);
// without comment lines: a comment that names the scenario a file replaced does not read its goldens
const code = t => t.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
const source = new Map(running.map(f => [f, code(read(`tests/scenarios/${f}`))]));
const support = readdirSync(new URL('tests/support/', ROOT)).filter(f => /\.(ts|mjs)$/.test(f)).map(f => read(`tests/support/${f}`)).join('\n');

// A golden folder is used by its own scenario when that runs, and by every running scenario (or helper) that names it
// (legacyGolden('S74-backup-wipe-restore.spec.ts', …) and the like read another scenario's goldens).
const readers = folder => {
  const name = folder.replace(/\.spec\.ts$/, '');
  const out = running.filter(f => f !== folder && source.get(f).includes(name));
  if (support.includes(name)) out.push('tests/support');
  return out;
};
const filesOf = folder => readdirSync(new URL(`tests/golden/${folder}/`, ROOT));
const kinds = files => {
  const n = { json: 0, png: 0, txt: 0 };
  for (const f of files) n[f.split('.').pop()] = (n[f.split('.').pop()] || 0) + 1;
  return Object.entries(n).filter(([, v]) => v).map(([k, v]) => `${v} ${k}`).join(', ');
};

const notRunning = [...replacedBy.keys()].sort(byNum);
const unused = goldens.filter(g => replacedBy.has(g) && !readers(g).length).sort(byNum);
const stillRead = goldens.filter(g => replacedBy.has(g) && readers(g).length).sort(byNum);
const own = goldens.filter(g => !replacedBy.has(g)).sort(byNum);
const usesHelpers = running.filter(f => /legacyGolden|legacySteps|legacyStateChange|sameScreen|sameCostsAsLegacy/.test(source.get(f)));
const orphans = goldens.filter(g => !specs.includes(g));

console.log(`<!-- node tools/referee-switch.mjs -->`);
console.log(`| | จำนวน |\n|---|---|`);
console.log(`| ไฟล์สถานการณ์ทั้งหมด (tests/scenarios) | ${specs.length} |`);
console.log(`| รันกับระบบใหม่ | ${running.length} |`);
console.log(`| · มีโฟลเดอร์เฉลยของตัวเอง (บันทึกใหม่ได้ด้วย test:record) | ${own.length} |`);
console.log(`| · อ่านเฉลยของสถานการณ์ที่ถูกแทน (tests/support/legacy-golden.ts) | ${usesHelpers.length} |`);
console.log(`| (ก) ไม่รันแล้ว (ถูกแทน, tests/intentional-changes.json "replaced") | ${notRunning.length} |`);
console.log(`| · มีโฟลเดอร์เฉลย และยังถูกสถานการณ์ที่รันอยู่อ่าน | ${stillRead.length} |`);
console.log(`| · (ข) มีโฟลเดอร์เฉลย แต่ไม่มีสถานการณ์ไหนใช้ | ${unused.length} |`);
console.log(`| · ไม่มีโฟลเดอร์เฉลย | ${notRunning.filter(f => !goldens.includes(f)).length} |`);
console.log(`| สถานการณ์ "added" (ไม่มีคู่ในระบบเดิม) | ${added.length} |`);
console.log(`| โฟลเดอร์เฉลยทั้งหมด (tests/golden) | ${goldens.length} |`);
console.log(`| โฟลเดอร์เฉลยที่ไม่มีไฟล์สถานการณ์ชื่อเดียวกัน | ${orphans.length}${orphans.length ? ': ' + orphans.join(', ') : ''} |`);
if (process.argv.includes('--summary')) process.exit(0);

console.log(`\n### (ก) ไฟล์สถานการณ์ที่ไม่รันแล้ว (${notRunning.length})\n`);
console.log(`| สถานการณ์ | ถูกแทนด้วย | โฟลเดอร์เฉลยของมัน |\n|---|---|---|`);
for (const f of notRunning) {
  const by = replacedBy.get(f);
  const g = !goldens.includes(f) ? 'ไม่มี'
    : readers(f).length ? `ยังถูกอ่านโดย ${readers(f).map(id).join(' ')}` : '**ไม่มีใครใช้** (ข)';
  console.log(`| \`${f}\` | ${id(by)}${replacedBy.has(by) ? ' (ไม่รันแล้วเช่นกัน)' : ''} | ${g} |`);
}

console.log(`\n### (ข) โฟลเดอร์เฉลยที่ไม่มีสถานการณ์ไหนใช้ (${unused.length})\n`);
console.log(`| โฟลเดอร์ใน tests/golden | ไฟล์ |\n|---|---|`);
for (const g of unused) console.log(`| \`${g}\` | ${kinds(filesOf(g))} |`);
console.log(`\nรวม ${unused.reduce((n, g) => n + filesOf(g).length, 0)} ไฟล์`);

console.log(`\n### โฟลเดอร์เฉลยของสถานการณ์ที่ถูกแทน ซึ่งสถานการณ์ที่รันอยู่ยังอ่าน (${stillRead.length})\n`);
console.log(`| โฟลเดอร์ใน tests/golden | ไฟล์ | อ่านโดย |\n|---|---|---|`);
for (const g of stillRead) console.log(`| \`${g}\` | ${kinds(filesOf(g))} | ${readers(g).map(id).join(' ')} |`);

console.log(`\n### สถานการณ์ที่รันอยู่และมีโฟลเดอร์เฉลยของตัวเอง (${own.length})\n`);
console.log(own.map(id).join(' '));
