// Turns Chromium JS coverage of a scenario's run on the new system into "function name + line in
// DRIVEGO_TRIAL_v24.html" for every function that ran at least once: docs/behaviors.csv (tools/inventory.mjs) lists
// the functions the app took over from the legacy file by that line, whichever system runs them.
//
// The new system serves frontend/js/NN.js, each split from one <script> of the legacy file
// (frontend/split-manifest.json) and changed since in the places frontend/CHANGES.md lists. A line of such a file
// is taken back to the legacy line it came from by comparing the two texts line by line; a function whose first line
// was changed in place (so the texts do not agree there) is taken back by its name to the line that declares that name
// in the legacy block. Code that is new in frontend/ (lines with no legacy line, and the files that were never in the
// legacy file: 00-server-storage.js, 56-… on) is listed separately by tools/frontend-inventory.mjs (rows NF/NH/NL of
// behaviors.csv), from the offsets that executedFrontendOffsets records.
import { readFileSync } from 'node:fs';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';

const frontend = new URL('../../frontend/', import.meta.url);
const legacyLines = readFileSync(new URL('../../legacy/DRIVEGO_TRIAL_v24.html', import.meta.url), 'utf8').split('\n');
const manifest = JSON.parse(readFileSync(new URL('split-manifest.json', frontend), 'utf8'));
const blocks = new Map(manifest.scripts.map(s => [s.file, s.legacyLines]));

// For frontend/js/NN.js: the legacy line (1-based) of each of its lines (0 = none).
const maps = new Map();
export function legacyLineMap(file) {
  if (maps.has(file)) return maps.get(file);
  const [from, to] = blocks.get(file);
  const a = readFileSync(new URL(file, frontend), 'utf8').split('\n');
  const b = legacyLines.slice(from - 1, to);
  // The block's first and last lines also hold the markup around the script.
  b[0] = b[0].slice(b[0].indexOf('<script>') + '<script>'.length);
  b[b.length - 1] = b[b.length - 1].split('</script>')[0];
  const map = new Array(a.length).fill(0);
  const LOOK = 600;
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { map[i++] = from + j++; continue; }
    // Lines were added, removed or changed here: go on from the nearest place where both texts agree again
    // (on a line that says something, so that a lone "}" does not count).
    let found = null;
    for (let d = 1; d <= LOOK && !found; d++)
      for (let di = 0; di <= d; di++) {
        const x = a[i + di], dj = d - di;
        if (x !== undefined && x.trim().length > 8 && x === b[j + dj]) { found = [di, dj]; break; }
      }
    if (!found) { i++; j++; continue; }
    i += found[0]; j += found[1];
  }
  // Lines changed in place (as many lines on both sides between two that agree) keep their place.
  for (let k = 0; k < a.length; k++) {
    if (map[k]) continue;
    let p = k - 1, n = k;
    while (n < a.length && !map[n]) n++;
    const before = p >= 0 ? map[p] : from - 1, after = n < a.length ? map[n] : to + 1;
    if (after - before === n - p) for (let x = k; x < n; x++) map[x] = before + (x - p);
    k = n;
  }
  maps.set(file, map);
  return map;
}

const starts = new Map();   // script source -> offsets where its lines start
function lineOf(source, offset) {
  let s = starts.get(source);
  if (!s) {
    s = [0];
    for (let i = 0; i < source.length; i++) if (source.charCodeAt(i) === 10) s.push(i + 1);
    starts.set(source, s);
  }
  let lo = 0, hi = s.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (s[mid] <= offset) lo = mid; else hi = mid - 1; }
  return lo;   // 0-based
}

// The legacy lines of a block that declare a name: function x(, x=…, const x=…, window.x=…, x(){ (a method).
const declLines = new Map();   // "<file>\n<name>" -> [legacy lines]
function legacyDeclLines(file, name) {
  const key = file + '\n' + name;
  if (declLines.has(key)) return declLines.get(key);
  const [from, to] = blocks.get(file);
  const n = name.replace(/[$]/g, '\\$');
  const re = new RegExp(`(?:\\bfunction\\s*\\*?\\s*${n}\\s*\\(|(?<![\\w$.])(?:window\\.)?${n}\\s*=(?!=)|(?<![\\w$])${n}\\s*\\([^()]*\\)\\s*\\{)`);
  const out = [];
  for (let l = from; l <= to; l++) if (re.test(legacyLines[l - 1])) out.push(l);
  declLines.set(key, out);
  return out;
}

// The legacy line of the function of frontend/js/NN.js (a split file) that starts at `offset` of its text `source`
// (0 = none). `name` is the function's name as Chromium gives it ("x", "window.x", "obj.x"; "" when it has none).
export function legacyLineAt(file, source, offset, name) {
  const map = legacyLineMap(file);
  const k = lineOf(source, offset);
  if (map[k]) return map[k];
  const plain = (name || '').split('.').pop();
  if (!/^[A-Za-z_$][\w$]{2,}$/.test(plain)) return 0;   // (not a short name such as f or go, declared in many places)
  const cands = legacyDeclLines(file, plain);
  if (!cands.length) return 0;
  // Several declarations of the name in the block: the one nearest to where the nearest agreeing line before puts it.
  let p = k - 1;
  while (p >= 0 && !map[p]) p--;
  const at = p >= 0 ? map[p] + (k - p) : blocks.get(file)[0] + k;
  return cands.reduce((a, b) => Math.abs(b - at) < Math.abs(a - at) ? b : a);
}

export function executedFunctions(entries) {
  const out = [];
  for (const e of entries) {
    const file = (/\/(js\/\d\d\.js)(\?|$)/.exec(e.url || '') || [])[1];
    if (!e.source || !file || !blocks.has(file)) continue;   // not a script the app took over from the legacy file
    for (const f of e.functions) {
      const r = f.ranges[0];
      if (!r || !(r.count > 0)) continue;
      const line = legacyLineAt(file, e.source, r.startOffset, f.functionName);
      if (line) out.push({ name: f.functionName, line });
    }
  }
  return out;
}

// The names Chromium gives the functions of a frontend file, by the offset where each starts (for coverage recorded
// as offsets only: executedFromOffsets).
const namesAt = new Map();
function functionNamesAt(file) {
  if (namesAt.has(file)) return namesAt.get(file);
  const src = readFileSync(new URL(file, frontend), 'utf8');
  const out = new Map();
  const text = n => src.slice(n.start, n.end).replace(/\s+/g, '');
  const isFn = n => n && /^(FunctionExpression|ArrowFunctionExpression)$/.test(n.type);
  walk.full(acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script' }), n => {
    if (n.type === 'FunctionDeclaration' && n.id) out.set(n.start, n.id.name);
    if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && isFn(n.init)) out.set(n.init.start, n.id.name);
    if (n.type === 'AssignmentExpression' && isFn(n.right) && /Identifier|MemberExpression/.test(n.left.type)) out.set(n.right.start, text(n.left));
    if ((n.type === 'Property' || n.type === 'MethodDefinition') && isFn(n.value) && n.key.type === 'Identifier') {
      out.set(n.start, n.key.name); out.set(n.key.start, n.key.name); out.set(n.value.start, n.key.name);
    }
  });
  namesAt.set(file, { src, out });
  return namesAt.get(file);
}

// executedFunctions from what executedFrontendOffsets recorded ({"js/03.js": [offsets]}), against the files as they
// are now in frontend/ (the same as the run's only when frontend/ has not changed since).
export function executedFromOffsets(frontendOffsets) {
  const out = [];
  for (const [file, offsets] of Object.entries(frontendOffsets || {})) {
    if (!blocks.has(file)) continue;
    const { src, out: names } = functionNamesAt(file);
    for (const o of offsets) {
      const line = legacyLineAt(file, src, o, names.get(o) || '');
      if (line) out.push({ name: names.get(o) || '', line });
    }
  }
  return out;
}

// Every function of frontend/js that ran at least once, by the offset in its file where Chromium starts it (in
// characters), for each file: {"js/56-tax-period.js": [312, 1840, …], "js/03.js": […]}. tools/inventory.mjs lists
// the new system's own code (the files after the legacy split, and the functions added inside the split files) by
// file and line, and takes the tested_by column of those rows from this.
export function executedFrontendOffsets(entries) {
  const out = {};
  for (const e of entries) {
    const file = (/\/(js\/[\w.-]+\.js)(\?|$)/.exec(e.url || '') || [])[1];
    if (!e.source || !file) continue;
    const set = new Set(out[file] || []);
    for (const f of e.functions) {
      const r = f.ranges[0];
      if (r && r.count > 0) set.add(r.startOffset);
    }
    out[file] = [...set].sort((a, b) => a - b);
  }
  return out;
}

// Which inline handlers of the page (onclick="…", onchange="…" and the like)
// a scenario actually fired. Coverage alone cannot tell: a button counts as
// used only when the user pressed it, not when the functions it calls ran
// from another button. Each handler is reported once per page load as
// "<event>\n<attribute text>" through the binding window.__drivegoTrigger.
export const TRIGGER_EVENTS = ['click', 'change', 'input', 'submit', 'keyup', 'keydown', 'keypress', 'blur', 'focus',
  'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'contextmenu', 'paste', 'drop', 'dragover', 'dragstart', 'load',
  'error', 'toggle', 'search'];
export function triggerRecorderInitScript(events) {
  const seen = new Set();
  for (const type of events)
    document.addEventListener(type, e => {
      for (const el of e.composedPath()) {
        if (!el || el.nodeType !== 1) continue;
        let code = el.getAttribute('on' + type);
        // A handler set as a property (el.onchange = fn): "<event>\nfn:<the function's source>"
        if (code == null && typeof el['on' + type] === 'function') code = 'fn:' + Function.prototype.toString.call(el['on' + type]);
        if (code == null) continue;
        const key = type + '\n' + code;
        if (seen.has(key)) continue;
        seen.add(key);
        if (typeof window.__drivegoTrigger === 'function') window.__drivegoTrigger(key);
      }
    }, true);
}
