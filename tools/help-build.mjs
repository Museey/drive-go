// The manual น้องโก reads (PLAN-line-chatbot-2026-12-10.md, step 3): the three user manuals (tools/manual/content*.mjs,
// the same text as the PDFs) as Markdown in docs/help/manual-*.md, and everything the bot is given (docs/help/persona.md,
// faq.md and the manuals) as one TypeScript file, server/lib/help-manual.gen.ts, which the server builds in (no file is
// read while it runs). The manuals are made from content*.mjs every time: change those, not the .md files.
// persona.md and faq.md are written by hand (the team).
//   node tools/help-build.mjs           write docs/help/manual-*.md and server/lib/help-manual.gen.ts
//   node tools/help-build.mjs --check   fail when either is not what the sources give (CI)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as biz from './manual/content.mjs';
import * as prox from './manual/content-prox.mjs';
import * as franchise from './manual/content-franchise.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const check = process.argv.includes('--check');

// One chapter as Markdown. Pictures are left out (the bot reads text); their caption stays, as what the picture shows.
function chapterMd(c, n) {
  const out = [`## ${n}. ${c.title}`, ''];
  for (const b of c.blocks) {
    if (b.h) out.push(`### ${b.h}`, '');
    else if (b.p) out.push(b.p, '');
    else if (b.steps) { b.steps.forEach((s, i) => out.push(`${(b.start ?? 1) + i}. ${s}`)); out.push(''); }
    else if (b.list) { b.list.forEach(s => out.push(`- ${s}`)); out.push(''); }
    else if (b.note) out.push(`> หมายเหตุ: ${b.note}`, '');
    else if (b.warn) out.push(`> ระวัง: ${b.warn}`, '');
    else if (b.img) { if (b.cap) out.push(`(ภาพ: ${b.cap})`, ''); }
    else throw new Error(`unknown block in "${c.title}": ${JSON.stringify(b).slice(0, 80)}`);
  }
  return out.join('\n');
}

// ProX repeats BaziX's chapters and Franchise repeats ProX's: each book keeps only the chapters the books before it do
// not have word for word, with the chapter numbers of its own PDF.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function book(m, intro, before) {
  const parts = [`# ${m.title}`, '', intro, ''];
  m.chapters.forEach((c, i) => { if (!before.some(x => same(x, c))) parts.push(chapterMd(c, i + 1), ''); });
  return parts.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

const books = {
  'manual-bazix.md': book(biz, 'แพ็กเกจ DriveGo BaziX (หน้าจอเขียนว่า DriveGoBiz) สำหรับอู่เดียว · หน้าจอและเมนู 00–11 ใช้เหมือนกันใน ProX และสาขาของ Franchise', []),
  'manual-prox.md': book(prox, 'แพ็กเกจ DriveGo ProX = ทุกอย่างของ BaziX (คู่มือ BaziX ด้านบน) + ส่วนที่ต่างหรือเพิ่มตามบทด้านล่าง (เลขบทตามคู่มือ ProX)', biz.chapters),
  'manual-franchise.md': book(franchise, 'แพ็กเกจ DriveGo-Franchise = สำนักงานใหญ่ (HQ) + สาขา สาขาใช้หน้าจอของ ProX (คู่มือ BaziX และ ProX ด้านบน) ด้านล่างคือส่วนที่ต่างหรือเพิ่ม (เลขบทตามคู่มือ Franchise)', [...biz.chapters, ...prox.chapters]),
};

// Notes to the team (<!-- ... -->) are not for the bot.
const read = f => readFileSync(`${root}docs/help/${f}`, 'utf8').replace(/<!--[\s\S]*?-->\n?/g, '').replace(/\n{3,}/g, '\n\n').trim() + '\n';
const persona = existsSync(`${root}docs/help/persona.md`) ? read('persona.md') : '';
const faq = existsSync(`${root}docs/help/faq.md`) ? read('faq.md') : '';
const manual = Object.values(books).join('\n');
const version = createHash('sha256').update(persona + faq + manual).digest('hex').slice(0, 12);
const gen = `// Made by tools/help-build.mjs from docs/help/ and tools/manual/content*.mjs — do not edit (npm: node tools/help-build.mjs).
export const HELP_VERSION = ${JSON.stringify(version)};
export const PERSONA = ${JSON.stringify(persona)};
export const FAQ = ${JSON.stringify(faq)};
export const MANUAL = ${JSON.stringify(manual)};
`;

const files = { ...Object.fromEntries(Object.entries(books).map(([f, s]) => [`docs/help/${f}`, s])), 'server/lib/help-manual.gen.ts': gen };
let stale = 0;
for (const [f, s] of Object.entries(files)) {
  const now = existsSync(root + f) ? readFileSync(root + f, 'utf8') : null;
  if (now === s) continue;
  if (check) { console.error(`help-build: ${f} is not up to date — run node tools/help-build.mjs`); stale++; }
  else writeFileSync(root + f, s);
}
if (check && stale) process.exit(1);
const kb = s => (Buffer.byteLength(s) / 1024).toFixed(0) + ' KB';
console.log(`help-build: ${check ? 'up to date' : 'written'} · version ${version} · persona ${kb(persona)} · faq ${kb(faq)} · manual ${kb(manual)} (${Object.entries(books).map(([f, s]) => `${f} ${kb(s)}`).join(', ')})`);
