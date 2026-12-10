// The new system's own screen code for docs/behaviors.csv (tools/inventory.mjs): what frontend/ has that the legacy
// file does not, listed by file and line in frontend/ (the legacy rows keep their legacy line numbers).
//
//   - the files after the legacy split (frontend/js/56-… to 94-…, frontend/CHANGES.md): every named function
//     (function x(){}, const x = () => …, window.x = function…, obj.x = …, { x(){} }), every listener
//     (addEventListener, el.onclick = …) and every inline handler (onclick="…") in the HTML they build;
//   - the files split from the legacy file (frontend/js/01.js … 55.js, frontend/split-manifest.json): the top-level
//     functions whose name the legacy file never declares, and the listeners and inline handlers whose code is not
//     in the legacy file;
//   - frontend/index.html: the inline handlers whose code is not in the legacy markup.
// Left out: frontend/js/00-server-storage.js, built from server/client/ by tools/build-client.mjs and tested with the
// server code (npm run test:unit), not by this list.
//
// Each item has the offsets in its file where Chromium may start the function that is the item (from the start of
// the function or of its name to the start of its body): `npm run coverage` records, for every frontend file, the
// offsets of the functions that ran (tests/support/coverage.mjs executedFrontendOffsets), and an item counts as run by
// a scenario when one of them falls in that range.
import { readFileSync, readdirSync } from 'node:fs';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';

const FRONTEND = new URL('../frontend/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('split-manifest.json', FRONTEND), 'utf8'));
export const SPLIT_FILES = new Set(manifest.scripts.map(s => s.file));
// Built from server/client/ (frontend/CHANGES.md 1): covered by npm run test:unit.
export const GENERATED_FILES = new Set(['js/00-server-storage.js']);
export const NEW_FILES = readdirSync(new URL('js/', FRONTEND)).filter(f => f.endsWith('.js')).map(f => 'js/' + f).sort()
  .filter(f => !SPLIT_FILES.has(f) && !GENERATED_FILES.has(f));

const SAVE_FNS = new Set(['save', 'pxSave', 'frSave', 'dgbSave']);
const HANDLER_RE = /\son(click|change|input|submit|keyup|keydown|keypress|blur|focus|dblclick|mousedown|mouseup|pointerdown|contextmenu|paste|drop|dragover|dragstart|load|error|toggle|search)=(\\?["'])([\s\S]*?)\2/g;
const norm = t => t.replace(/\s+/g, ' ').trim();

function lineTable(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) starts.push(i + 1);
  return off => {
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= off) lo = mid; else hi = mid - 1; }
    return lo + 1;
  };
}

function callsIn(node) {
  const out = new Set();
  let saves = false;
  walk.full(node, n => {
    if (n.type !== 'CallExpression') return;
    const c = n.callee;
    if (c.type === 'Identifier') out.add(c.name);
    else if (c.type === 'MemberExpression' && !c.computed && c.object.type === 'Identifier') {
      if (c.object.name === 'window') out.add(c.property.name);
      if (c.object.name === 'STORE' && c.property.name === 'set') saves = true;
    }
  });
  for (const s of SAVE_FNS) if (out.has(s)) saves = true;
  return { calls: out, saves };
}

// Inline handlers (onclick="…") in a text, with the label after the element, as tools/inventory.mjs reads the markup.
function inlineHandlers(src, lineAt) {
  const out = [];
  for (const m of src.matchAll(HANDLER_RE)) {
    const tagStart = src.lastIndexOf('<', m.index);
    const tag = (src.slice(tagStart + 1, tagStart + 20).match(/^[a-zA-Z0-9-]+/) || ['?'])[0];
    const close = src.indexOf('>', m.index + m[0].length);
    let label = close > 0 ? src.slice(close + 1, close + 300).split('<')[0] : '';
    label = label.replace(/\$\{[^}]*\}/g, '…').replace(/'\s*\+[^+]*\+\s*'/g, '…').replace(/\$\{.*$/, '…')
      .replace(/\s+/g, ' ').trim().slice(0, 60);
    out.push({ at: m.index, line: lineAt(m.index), event: m[1], tag, label, code: m[3],
      calledNames: [...m[3].matchAll(/\b([A-Za-z_$][\w$]*)\s*\(/g)].map(x => x[1]) });
  }
  return out;
}

const isFn = n => n && /^(FunctionExpression|ArrowFunctionExpression)$/.test(n.type);

// legacy: { names: Set of the legacy file's top-level function names, handlerCodes: Set of normalized inline handler
// code, listenerCodes: Set of normalized listener code }
export function scanFrontend(legacy) {
  const items = [];
  const files = [...NEW_FILES, ...[...SPLIT_FILES].sort()];
  for (const file of files) {
    const own = !SPLIT_FILES.has(file);
    const src = readFileSync(new URL(file, FRONTEND), 'utf8');
    const lineAt = lineTable(src);
    const comments = [];
    const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', onComment: comments });
    const inComment = at => comments.some(c => at >= c.start && at < c.end);
    const text = n => src.slice(n.start, n.end);
    const fnItem = (name, fnNode, nameNode, kind) => {
      const { calls, saves } = callsIn(fnNode.body);
      const at = Math.min(nameNode ? nameNode.start : fnNode.start, fnNode.start);
      items.push({ type: 'F', file, kind, name, line: lineAt(at), start: at,
        from: at, to: fnNode.body.start, end: fnNode.end, calls, savesDirect: saves });
    };
    const listenerFns = new Set();   // function nodes that are listeners, not functions of their own
    const listenerItems = [];
    walk.full(ast, n => {
      // el.onclick = …
      if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && !n.left.computed &&
          /^on[a-z]+$/.test(n.left.property.name) && /Function|Arrow|Identifier/.test(n.right.type)) {
        if (isFn(n.right)) listenerFns.add(n.right);
        listenerItems.push({ node: n, event: n.left.property.name.slice(2), target: text(n.left.object), handler: n.right });
      }
      // x.addEventListener('type', h)
      const c = n.type === 'CallExpression' && n.callee;
      if (c && c.type === 'MemberExpression' && !c.computed && c.property.name === 'addEventListener' && n.arguments[0]?.type === 'Literal') {
        const h = n.arguments[1];
        if (isFn(h)) listenerFns.add(h);
        listenerItems.push({ node: n, event: n.arguments[0].value, target: text(c.object), handler: h });
      }
    });
    if (own) {
      walk.ancestor(ast, {
        FunctionDeclaration(n) { if (n.id) fnItem(n.id.name, n, null, 'function'); },
        VariableDeclarator(n, _s, anc) {
          if (n.id.type === 'Identifier' && isFn(n.init)) fnItem(n.id.name, n.init, n.id, (anc[anc.length - 2]?.kind || 'var') + ' function');
        },
        AssignmentExpression(n) {
          if (isFn(n.right) && !listenerFns.has(n.right)) fnItem(text(n.left).replace(/\s+/g, '').slice(0, 60), n.right, n.left, 'assigned function');
        },
        Property(n, _s, anc) {
          if (!isFn(n.value) || n.kind !== 'init' && n.kind !== 'get' && n.kind !== 'set') return;
          const key = n.key.type === 'Identifier' ? n.key.name : n.key.type === 'Literal' ? String(n.key.value) : text(n.key);
          // The object it is in, and the objects that hold that one: DOCS.mSale.keys for DOCS={mSale:{keys(){…}}}
          let owner = '';
          for (let i = anc.length - 2; i >= 1 && anc[i].type === 'ObjectExpression'; i -= 2) {
            const holder = anc[i - 1];
            if (holder.type === 'Property' && holder.value === anc[i]) {
              owner = (holder.key.type === 'Identifier' ? holder.key.name : holder.key.type === 'Literal' ? String(holder.key.value) : text(holder.key)) + '.' + owner;
              continue;
            }
            if (holder.type === 'VariableDeclarator' && holder.init === anc[i] && holder.id.type === 'Identifier') owner = holder.id.name + '.' + owner;
            else if (holder.type === 'AssignmentExpression' && holder.right === anc[i]) owner = text(holder.left).replace(/\s+/g, '').slice(0, 40) + '.' + owner;
            break;
          }
          fnItem(owner + key, n.value, n, 'method');   // (n: from `async` / `get` before the name, where Chromium starts it)
        },
        MethodDefinition(n, _s, anc) {
          const cls = anc[anc.length - 3];
          const key = n.key.type === 'Identifier' ? n.key.name : text(n.key);
          fnItem((cls?.id ? cls.id.name + '.' : '') + key, n.value, n, 'method');
        },
      });
    } else {
      // A split file: its top-level functions whose name the legacy file does not have.
      for (const st of ast.body) {
        if (st.type === 'FunctionDeclaration' && !legacy.names.has(st.id.name)) fnItem(st.id.name, st, null, 'function');
        if (st.type === 'VariableDeclaration')
          for (const d of st.declarations)
            if (d.id.type === 'Identifier' && isFn(d.init) && !legacy.names.has(d.id.name)) fnItem(d.id.name, d.init, d.id, st.kind + ' function');
      }
    }
    for (const l of listenerItems) {
      const h = l.handler;
      if (!own && legacy.listenerCodes.has(norm(h ? text(h) : ''))) continue;
      const { calls } = h ? callsIn(h) : { calls: new Set() };
      if (h?.type === 'Identifier') calls.add(h.name);
      const it = { type: 'L', file, kind: 'listener:' + l.event, line: lineAt(l.node.start), start: l.node.start, label: l.target.slice(0, 60),
        code: h ? text(h) : '', calls };
      // The code that runs: the function given, or the function of that name in this file (the nearest one before).
      if (isFn(h)) Object.assign(it, { from: h.start, to: h.body.start });
      else if (h?.type === 'Identifier') it.byName = h.name;
      items.push(it);
    }
    for (const h of inlineHandlers(src, lineAt)) {
      if (inComment(h.at) || !own && legacy.handlerCodes.has(norm(h.code))) continue;
      items.push({ type: 'H', file, kind: 'on' + h.event, ...h });
    }
  }
  // Listeners given by a name: that function's range (the nearest declaration before, else the first one, in the file).
  for (const it of items.filter(i => i.byName)) {
    const same = items.filter(i => i.type === 'F' && i.file === it.file && i.name.replace(/^window\./, '') === it.byName);
    const before = same.filter(i => i.start <= it.start);
    const fn = before.length ? before[before.length - 1] : same[0];
    if (fn) Object.assign(it, { from: fn.from, to: fn.to });
  }
  // The markup: handlers the legacy markup does not have.
  const html = readFileSync(new URL('index.html', FRONTEND), 'utf8');
  for (const h of inlineHandlers(html, lineTable(html)))
    if (!legacy.handlerCodes.has(norm(h.code))) items.push({ type: 'H', file: 'index.html', kind: 'on' + h.event, ...h });
  return items;
}

// offsets: { "js/56-tax-period.js": [startOffset, …] } of one scenario's run. True when the item's function ran.
export function itemRan(item, offsets) {
  if (item.from == null) return false;
  const list = offsets[item.file];
  if (!list) return false;
  let lo = 0, hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid] < item.from) lo = mid + 1; else hi = mid; }
  return lo < list.length && list[lo] <= item.to;
}
