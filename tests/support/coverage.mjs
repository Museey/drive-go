// Turns Chromium JS coverage of a scenario's run on the new system into "function name + line in
// DRIVEGO_TRIAL_v24.html" for every function that ran at least once: docs/behaviors.csv (tools/inventory.mjs) lists
// the functions the app took over from the legacy file by that line, whichever system runs them.
//
// The new system serves frontend/js/NN.js, each split from one <script> of the legacy file
// (frontend/split-manifest.json) and changed since in the places frontend/CHANGES.md lists. A line of such a file
// is taken back to the legacy line it came from by comparing the two texts line by line; code that is new in
// frontend/ (lines with no legacy line, and the files that were never in the legacy file: 00-server-storage.js,
// 56-… on) is not in behaviors.csv and is left out.
import { readFileSync } from 'node:fs';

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

export function executedFunctions(entries) {
  const out = [];
  for (const e of entries) {
    const file = (/\/(js\/\d\d\.js)(\?|$)/.exec(e.url || '') || [])[1];
    if (!e.source || !file || !blocks.has(file)) continue;   // not a script the app took over from the legacy file
    const map = legacyLineMap(file);
    for (const f of e.functions) {
      const r = f.ranges[0];
      if (!r || !(r.count > 0)) continue;
      const line = map[lineOf(e.source, r.startOffset)];
      if (line) out.push({ name: f.functionName, line });
    }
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
