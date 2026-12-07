// A finished document as a link for the customer (team work 2026-12-04, lib/share.ts):
//   POST   /api/share            {kind, no, title, cust, shopName, html} -> {url, expires} (30 days)
//   GET    /api/share?no=<no>    -> {open}: links of the document that still work
//   DELETE /api/share?no=<no>    -> {revoked}: stops them all
// Signed in only; the shop and the branch come from the session. The link itself is opened without signing in
// (app/api/share/[code]/[token]).
// Who (2026-12-07, docs/TEAM-RETURN-2026-12-06.md 4.6): an employee needs the right to print the kind of document
// (lib/share.ts SHARE_ROWS; the owner, HQ and a branch head may always), and counts or stops only the links of the
// kinds they may print. A new link is a change: refused (403) once the shop's licence has run out or the shop is
// not active, like a save (lib/licence.ts); stopping links stays possible. At most SHARE_PER_USER new links a
// minute per person (429).
import { inShop, json, readJson } from '@/lib/api';
import { expired, licenceOf } from '@/lib/licence';
import { actorOf, employeePerms } from '@/lib/permissions';
import { type NewShare, SHARE_MAX_HTML, allowShare, countShares, createShare, mayShare, revokeShares, shareKinds } from '@/lib/share';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

const branchOf = (scope: string) => (scope === '*' ? '' : scope);
const forbidden = () => json({ error: 'forbidden' }, 403);

export async function POST(req: Request) {
  const s0 = await getSession(req);
  if (!s0) return json({ error: 'signed-out' }, 401);
  if (Number(req.headers.get('content-length')) > SHARE_MAX_HTML + 4096) return json({ error: 'too-large' }, 413);
  const body = await readJson<NewShare>(req, SHARE_MAX_HTML + 4096);
  if (body instanceof Response) return body;
  return inShop(req, async (c, s) => {
    if (!mayShare(await employeePerms(c, await actorOf(c, s)), body.kind)) return forbidden();
    const { rows: [shop] } = await c.query<{ code: string; status: string }>('select code, status from shops where id = app_shop()');
    if (shop.status !== 'active') return json({ error: 'suspended' }, 403);
    if (expired(await licenceOf(c))) return json({ error: 'expired' }, 403);
    if (!allowShare(s.shopId, s.userId)) return json({ error: 'too-many' }, 429);
    const r = await createShare(c, branchOf(s.scope), body, s.userId ?? null);
    if (!r.ok) return json({ error: r.error }, r.error === 'too-large' ? 413 : r.error === 'too-many' ? 429 : 400);
    return json({ url: `/api/share/${shop.code}/${r.token}`, expires: r.expires.toISOString() });
  });
}

export async function GET(req: Request) {
  const no = new URL(req.url).searchParams.get('no') || '';
  return inShop(req, async (c, s) => {
    const kinds = shareKinds(await employeePerms(c, await actorOf(c, s)));
    if (kinds && !kinds.length) return forbidden();
    return json({ open: await countShares(c, no, kinds) });
  });
}

export async function DELETE(req: Request) {
  const no = new URL(req.url).searchParams.get('no') || '';
  if (!no) return json({ error: 'bad' }, 400);
  return inShop(req, async (c, s) => {
    const kinds = shareKinds(await employeePerms(c, await actorOf(c, s)));
    if (kinds && !kinds.length) return forbidden();
    return json({ revoked: await revokeShares(c, no, kinds) });
  });
}
