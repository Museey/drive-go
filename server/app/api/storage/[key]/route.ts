// The legacy STORE, one key at a time (docs/PHASE2-DESIGN.md §4):
//   GET     main data key: "<versions JSON>\n<stored JSON>"; backup point or other key: the stored text
//   POST    main data key: one save, {base, changes, session, secrets, numbers} -> {versions, renumbered, counters} or 409 {conflicts}
//           (numbers: the document numbers the save issued; renumbered, counters: what the server changed, task 3.2)
//   PUT     backup point (made from the server's own data, body ignored) or other key (body = value)
//   DELETE  any key
// A key of a branch outside the session's scope (another branch, or HQ's own
// data for a branch account) answers 403 to every method; so does a save or a
// removal the account may not make (lib/permissions.ts, task T10), and any
// change but viewing while the shop's licence has run out (lib/licence.ts, task 3.15).
import { inShop, json, readJson } from '@/lib/api';
import { MIN_PASSWORD, endStaleSessions, storeSecrets } from '@/lib/auth';
import type { Claims } from '@/lib/numbers';
import { actorOf, refuseRemoveKey, refuseSave, rightsOf, traceWrite } from '@/lib/permissions';
import { saveSessionFields, sessionFields } from '@/lib/session';
import { branchOfKey, inScope, isBackupKey, isDataCopyKey, isSafetyBackupKey, makeBackup, readBackup, readBlob, readMain, removeKey, restoreHidden, saveMain, writeBlob } from '@/lib/storage';
import { type Changes, type Row, SECRET_PLACEHOLDER, rootOf } from '@/lib/units';
import { masksFor } from '@/lib/visibility';
import { fillCosts } from '@/lib/costing';
import { refuseRules } from '@/lib/rules';
import { MAX_SAVE_BYTES, inlineFile, readBody } from '@/lib/files';
import { licenceOf, pinData, refuseExpiredKey, refuseExpiredSave } from '@/lib/licence';
import { liveCursor } from '@/lib/live';
import { heavyOrBusy } from '@/lib/heavy';
import { getSession } from '@/lib/session';
import { MAX_REMOVED, keepBeforeWhole, refuseMassRemoval } from '@/lib/whole-data';
import { auditEraseProblem, auditProblem, backupAllowed, layoutComplete, layoutProblem, rowsProblem, sessionProblem, wholeProblem } from '@/lib/save-guard';
import { today } from '@/lib/licence';
import { formatProblem } from '@/lib/formats';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ key: string }> };
const text = (body: string, more: Record<string, string> = {}) =>
  new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', ...more } });
const missing = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
// Another branch's data (or HQ's) for a branch account: refused, not empty.
const forbidden = () => json({ error: 'another branch' }, 403);

// Security review 2026-11-23 (docs/SECURITY-AUDIT-2026-11.md ก1): a request without a session is answered before it
// takes a turn of the heavy ones or a byte of its body is read. Before, the body (up to MAX_SAVE_BYTES) was read and
// parsed first: two or three such requests at once, from anyone, ran the 512 MB server out of memory.
const signedOut = () => json({ error: 'signed-out' }, 401);

// The shape of a save's changes: anything else is a bad request (400), not a server error that is recorded (ก2).
const isStr = (v: unknown): v is string => typeof v === 'string';
const rowsOk = (a: unknown, data: boolean) => Array.isArray(a) && a.every(r => !!r && typeof r === 'object'
  && isStr((r as Row).unit) && isStr((r as Row).key) && (!data || isStr((r as Row).data)));
function changesOk(c: unknown): c is Changes {
  if (!c || typeof c !== 'object') return false;
  const x = c as Changes;
  return rowsOk(x.upsert, true) && rowsOk(x.remove, false) && !!x.order && typeof x.order === 'object' && !Array.isArray(x.order)
    && (x.layout === undefined || isStr(x.layout));
}

// The keys the screens keep beside their data (ก2: any key of up to 29 MB was taken, with no limit on how many):
// the first-start flags of 05.js and the copy 55.js keeps before it builds trial data (the owner's only).
const BLOBS: { re: RegExp; max: number; owner: boolean }[] = [
  { re: /^dgb\.(fresh|guide)\.v22$/, max: 64, owner: false },
  { re: /^garage\.v22(::[^.]+)?\.trialkeep$/, max: MAX_SAVE_BYTES, owner: true },
];

export async function GET(req: Request, ctx: Ctx) {
  const { key } = await ctx.params;
  if (!await getSession(req)) return signedOut();
  // The whole data, or a backup point: one of the few at a time (lib/heavy.ts).
  const turn = rootOf(key) || isBackupKey(key) ? (work: () => Promise<Response>) => heavyOrBusy(work, req.signal) : (work: () => Promise<Response>) => work();
  return turn(() => inShop(req, async (c, s) => {
    const branch = await branchOfKey(c, key);
    if (!inScope(s.scope, branch)) return forbidden();
    // What this person may see (task 3.9): the masks go with the data, so the browser can compare its copy.
    const rights = await rightsOf(c, await actorOf(c, s));
    if (rootOf(key)) {
      const masks = masksFor(rights);
      // Where the browser starts hearing other devices' saves (task 3.10): taken first, so none made while it reads is missed.
      const cursor = await liveCursor(c);
      const main = await readMain(c, branch, key, sessionFields(s, key), masks);
      if (!main) return missing();
      return text(JSON.stringify(main.versions) + '\n' + main.json,
        { 'x-drivego-masks': encodeURIComponent(JSON.stringify(masks)), 'x-drivego-live': String(cursor) });
    }
    if (isDataCopyKey(key) && !rights.owner) return json({ error: 'not allowed', what: key }, 403);
    const value = isBackupKey(key) ? await readBackup(c, branch, key) : await readBlob(c, branch, key);
    return value === null ? missing() : text(value);
  }));
}

// A big request (a save that replaces the whole data, 21 MB for a shop with three years of documents; a big blob) takes
// its turn with the other heavy requests before its body is read (lib/heavy.ts). Found on the test server
// (2026-11-13): the load balancer gave up on such a save while the database was still writing it, the browser sent it
// again and again (it retries what the server could not answer), and the copies held in memory together brought the
// server down. Now they wait their turn, holding nothing; once the first is written, a copy answers 409 and the
// browser reads the data again.
const BIG = 2 * 1024 * 1024;
// A body whose size is not said is not queued (2026-11-28: a proxy on the way may send a save in chunks, and every save
// of every shop then waited behind the one turn); it is read at most MAX_SAVE_BYTES like any other (readBody).
const big = (req: Request) => Number(req.headers.get('content-length')) > BIG;

// A save or write refused, in conflict or not served is written to the server's log (DigitalOcean: Runtime Logs) with
// its shop, so staff can tell what a shop's screens met (2026-11-28: a garage reported the program slow and "kicked
// out"; a refused save makes the screen ask to reload, and none of it was seen anywhere).
async function noted(res: Response, shopId: string, method: string, key: string): Promise<Response> {
  if ([400, 403, 409, 413, 503].includes(res.status))
    console.warn(`storage: shop ${shopId} ${method} ${key}: ${res.status} ${(await res.clone().text()).slice(0, 300)}`);
  return res;
}
const tooLarge = (req: Request) => Number(req.headers.get('content-length')) > MAX_SAVE_BYTES;

export async function POST(req: Request, ctx: Ctx) {
  const s = await getSession(req);
  if (!s) return signedOut();
  const { key } = await ctx.params;
  if (tooLarge(req)) return noted(json({ error: 'too-large' }, 413), s.shopId, 'POST', key);
  return noted(await (big(req) ? heavyOrBusy(() => post(req, ctx), req.signal) : post(req, ctx)), s.shopId, 'POST', key);
}

async function post(req: Request, ctx: Ctx) {
  const { key } = await ctx.params;
  if (!rootOf(key)) return json({ error: 'not a main data key' }, 400);
  const body = await readJson<{ base: Record<string, number>; changes: Changes; session?: Record<string, string>;
    secrets?: { unit: string; key: string; field: string; value: string }[]; numbers?: Claims; whole?: unknown }>(req, MAX_SAVE_BYTES);
  if (body instanceof Response) return body;
  if (!changesOk(body?.changes)) return json({ error: 'bad request' }, 400);
  // Only the root's session fields, each a JSON value (SECURITY-AUDIT-2026-11 ก4, lib/save-guard.ts).
  const badSession = sessionProblem(rootOf(key)!, body.session);
  if (badSession) return json({ error: 'bad request', what: badSession }, 400);
  // Files are uploaded before a save, the data keeps links (task 3.11).
  const inline = inlineFile(body.changes);
  if (inline) return json({ error: 'file inside the data', what: inline }, 400);
  return inShop(req, async (c, s) => {
    const branch = await branchOfKey(c, key);
    if (!inScope(s.scope, branch)) return forbidden();
    const actor = await actorOf(c, s);
    // The licence's dates over whatever the browser sent; read-only after its last day (task 3.15).
    const lic = await licenceOf(c);
    body.changes = pinData(body.changes, lic);
    const late = await refuseExpiredSave(c, actor, branch, key, body.changes, body.secrets || [], lic);
    if (late) return json(late, 403);
    // Sample data over a shop's data (03.js seedDemo, seedDemo36): a trial shop only (the owner's decision of 2026-10-30).
    if ((body.whole === 'sample' || body.whole === 'demo36') && lic?.kind !== 'trial') return json({ error: 'not allowed', what: 'sample data' }, 403);
    await traceWrite(c, actor, branch, key, body.changes, body.secrets || [], req.headers.get('x-drivego-test') || '');
    // The shape of the data, and replacing it whole, as the screens do it and by whose right (SECURITY-AUDIT-2026-11 ก4);
    // no value that would end the quote or tag the screens put it in (ก5, lib/formats.ts).
    const root = rootOf(key)!;
    const wholeKind = typeof body.whole === 'string' ? body.whole : undefined;
    const shape = rowsProblem(root, body.changes) ?? formatProblem(body.changes)
      ?? await layoutProblem(c, actor, root, branch, key, body.changes.layout, wholeKind)
      ?? await wholeProblem(c, actor, branch, wholeKind)
      ?? (root === 'DB' ? await auditProblem(c, branch, body.changes, MAX_REMOVED, wholeKind) : null)
      ?? (root === 'DB' ? await auditEraseProblem(c, actor, branch, body.changes, wholeKind) : null);
    if (shape) return json({ error: 'not allowed', what: shape }, 403);
    const refused = await refuseSave(c, actor, branch, key, body.changes, body.secrets || []);
    if (refused) return json({ error: 'not allowed', what: refused }, 403);
    // New passwords: at least MIN_PASSWORD characters (the screens refuse them first), after the account's right to set
    // them. PINs are not passwords; a save that replaces the whole data (restore, import, sample data: 3.2d) brings back
    // passwords that were set before.
    if (!body.whole && (body.secrets || []).some(x => x.field !== 'pin' && x.value !== '' && x.value !== SECRET_PLACEHOLDER && String(x.value).length < MIN_PASSWORD))
      return json({ error: 'password too short', min: MIN_PASSWORD }, 400);
    // What the person could not see goes back in, and the costs they could not work out are worked out here (task 3.9).
    const rights = await rightsOf(c, actor);
    let changes = await restoreHidden(c, branch, body.changes, masksFor(rights));
    if (!rights.cost && rootOf(key) === 'DB') changes = await fillCosts(c, branch, changes);
    // Money, tax, people and settings: what the screens would not have let this person do (task 3.9).
    const broken = await refuseRules(c, actor, branch, key, changes);
    if (broken) return json({ error: 'not allowed', what: broken }, 403);
    // whole: the browser is replacing the whole data set (3.2d: wipe, restore, import, sample data); the other devices reload (10.5).
    const whole = typeof body.whole === 'string' && /^[a-z][a-z0-9-]{0,19}$/.test(body.whole) ? body.whole : undefined;
    // Many documents or master records removed by anything else: refused; a whole replacement always has a copy first
    // (lib/whole-data.ts, team's check of 2026-11-18).
    if (rootOf(key) === 'DB') {
      const mass = refuseMassRemoval(changes, whole);
      if (mass) return json({ error: 'not allowed', what: mass }, 403);
    }
    if (whole) await keepBeforeWhole(c, branch, key, whole);
    const r = await saveMain(c, branch, key, body.base || {}, changes, body.numbers || {}, s.userId, whole);
    if (!r.ok) return json({ conflicts: r.conflicts }, 409);
    // A new layout must leave data that can be read back: refused otherwise, nothing of the save kept (ก4).
    if (changes.layout !== undefined) {
      const incomplete = await layoutComplete(c, root, branch, key);
      if (incomplete) throw Object.assign(new Error(`not allowed: ${incomplete}`), { status: 400 });
    }
    if (body.session) await saveSessionFields(c, s, key, body.session);
    // New passwords become hashes; a save that touches accounts may end other
    // people's sessions (decision Q2).
    const changedPasswords = await storeSecrets(c, branch, (body.secrets || []).filter(x => x.unit.startsWith(key === 'dgb.v22' ? 'DGB.' : key === 'franchise.v22' ? 'FR.' : 'DB.')));
    const accountUnits = ['DB.emp', 'FR.accounts', 'FR.branches', 'DGB.shop'];
    const touched = [...body.changes.upsert, ...body.changes.remove].some(x => accountUnits.includes(x.unit));
    if (touched || changedPasswords.length) {
      const pkg = (await c.query<{ package: string }>('select package from shops where id = app_shop()')).rows[0].package;
      await endStaleSessions(c, pkg, s.tokenHash, changedPasswords);
    }
    return json({ versions: r.versions, renumbered: r.renumbered, counters: r.counters, live: r.logId });
  });
}

export async function PUT(req: Request, ctx: Ctx) {
  // (a backup point takes its turn below, from the server's own data: never two turns at once)
  const { key } = await ctx.params;
  const s = await getSession(req);
  if (!s) return signedOut();
  if (tooLarge(req)) return noted(json({ error: 'too-large' }, 413), s.shopId, 'PUT', key);
  return noted(await (big(req) && !isBackupKey(key) ? heavyOrBusy(() => put(req, key), req.signal) : put(req, key)), s.shopId, 'PUT', key);
}

async function put(req: Request, key: string) {
  if (rootOf(key)) return json({ error: 'main data keys are saved with POST' }, 400);
  const raw = await readBody(req, MAX_SAVE_BYTES);
  if (!raw) return json({ error: 'too-large' }, 413);
  const value = raw.toString('utf8');
  // A backup point is made from the whole data: one of the few at a time (lib/heavy.ts).
  const turn = isBackupKey(key) ? (work: () => Promise<Response>) => heavyOrBusy(work, req.signal) : (work: () => Promise<Response>) => work();
  return turn(() => inShop(req, async (c, s) => {
    const branch = await branchOfKey(c, key);
    if (!inScope(s.scope, branch)) return forbidden();
    const late = await refuseExpiredKey(c, key, 'PUT', isBackupKey(key), isSafetyBackupKey(key), await licenceOf(c));
    if (late) return json(late, 403);
    if (isBackupKey(key)) {
      // The screens' names only; the day's point by anyone (once), the others by the backup right; made from the stored
      // data alone, never from this person's session fields (SECURITY-AUDIT-2026-11 ก4).
      const may = await backupAllowed(c, await actorOf(c, s), branch, key, today());
      if (may === 'refuse') return json({ error: 'not a known key', what: key }, 400);
      if (may === 'skip') return json({ ok: true });
      return (await makeBackup(c, branch, key)) ? json({ ok: true }) : missing();
    }
    const known = BLOBS.find(b => b.re.test(key));
    if (!known) return json({ error: 'not a known key', what: key }, 400);
    if (raw.length > known.max) return json({ error: 'too-large' }, 413);
    if (known.owner && !(await rightsOf(c, await actorOf(c, s))).owner) return json({ error: 'not allowed', what: key }, 403);
    await writeBlob(c, branch, key, value);
    return json({ ok: true });
  }));
}

export async function DELETE(req: Request, ctx: Ctx) {
  const { key } = await ctx.params;
  return inShop(req, async (c, s) => {
    const branch = await branchOfKey(c, key);
    if (!inScope(s.scope, branch)) return forbidden();
    const refused = refuseRemoveKey(await actorOf(c, s), branch, key);
    if (refused) return json({ error: 'not allowed', what: refused }, 403);
    const late = await refuseExpiredKey(c, key, 'DELETE', isBackupKey(key), isSafetyBackupKey(key), await licenceOf(c));
    if (late) return json(late, 403);
    await removeKey(c, branch, key);
    return json({ ok: true });
  });
}
