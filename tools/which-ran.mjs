// Which scenarios executed the given functions, from the coverage files that `COVERAGE=1 npx playwright test …` (the
// new system) writes to coverage/raw/:
//   - the functions the app took over from the legacy file, by their name there (tests/support/coverage.mjs);
//   - the new system's own functions (rows NF of docs/behaviors.csv, tools/frontend-inventory.mjs), by name
//     (window.x and x alike) or as <file>#<name> (js/62-assets.js#assetSell) when several files have the name.
//
//   node tools/which-ran.mjs saveSetting addCoa backupNow js/94-dg-ux.js#flash
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as acorn from 'acorn';
import { scanFrontend, itemRan } from './frontend-inventory.mjs';
import { executedFromOffsets } from '../tests/support/coverage.mjs';

const names = process.argv.slice(2);
const dir = new URL('../coverage/raw/', import.meta.url);
if (!existsSync(dir)) { console.log('no coverage yet: run COVERAGE=1 npx playwright test <files>'); process.exit(1); }

// The legacy file's top-level function names (a split file's function of such a name is a legacy row, not a new one).
const html = readFileSync(new URL('../legacy/DRIVEGO_TRIAL_v24.html', import.meta.url), 'utf8');
const legacyNames = new Set();
for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))
  for (const st of acorn.parse(m[1], { ecmaVersion: 'latest', sourceType: 'script' }).body) {
    if (st.type === 'FunctionDeclaration') legacyNames.add(st.id.name);
    if (st.type === 'VariableDeclaration')
      for (const d of st.declarations) if (d.id.type === 'Identifier' && /Function|Arrow/.test(d.init?.type || '')) legacyNames.add(d.id.name);
  }
const plain = n => n.replace(/^window\./, '');
const newFns = scanFrontend({ names: legacyNames, handlerCodes: new Set(), listenerCodes: new Set() }).filter(i => i.type === 'F');
const newOf = arg => {
  const [file, nm] = arg.includes('#') ? arg.split('#') : [null, arg];
  return newFns.filter(i => plain(i.name) === plain(nm) && (!file || i.file === file));
};

const ranBy = new Map(names.map(n => [n, new Set()]));
for (const f of readdirSync(dir)) {
  const { test, ran, frontend = {} } = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
  const id = (test.match(/\bS\d+\b/) || [test])[0];
  // A function replaced by `window.x = function…` runs under the name "window.x".
  for (const r of [...ran, ...executedFromOffsets(frontend)]) {
    const n = plain(r.name);
    if (ranBy.has(n)) ranBy.get(n).add(id);
  }
  for (const n of names) if (newOf(n).some(it => itemRan(it, frontend))) ranBy.get(n).add(id);
}
for (const [n, s] of ranBy) {
  const where = newOf(n).map(i => `${i.file}:${i.line}`);
  const label = n + (where.length ? ` (${where.slice(0, 3).join(', ')}${where.length > 3 ? ', …' : ''})` : '');
  console.log(`${s.size ? 'ran    ' : 'NOT RUN'}  ${label}${s.size ? '  ← ' + [...s].sort().join(' ') : ''}`);
}
