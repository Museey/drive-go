// A finished document as a link for the customer (team work 2026-12-04, lib/share.ts):
//   POST   /api/share            {kind, no, title, cust, shopName, html} -> {url, expires} (30 days)
//   GET    /api/share?no=<no>    -> {open}: links of the document that still work
//   DELETE /api/share?no=<no>    -> {revoked}: stops them all
// Signed in only; the shop and the branch come from the session. The link itself is opened without signing in
// (app/api/share/[code]/[token]).
import { inShop, json, readJson } from '@/lib/api';
import { type NewShare, SHARE_MAX_HTML, countShares, createShare, revokeShares } from '@/lib/share';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

const branchOf = (scope: string) => (scope === '*' ? '' : scope);

export async function POST(req: Request) {
  if (!await getSession(req)) return json({ error: 'signed-out' }, 401);
  const body = await readJson<NewShare>(req, SHARE_MAX_HTML + 4096);
  if (body instanceof Response) return body;
  return inShop(req, async (c, s) => {
    const { rows: [shop] } = await c.query<{ code: string }>('select code from shops where id = app_shop()');
    const r = await createShare(c, branchOf(s.scope), body, s.userId ?? null);
    if (!r.ok) return json({ error: r.error }, r.error === 'too-large' ? 413 : r.error === 'too-many' ? 429 : 400);
    return json({ url: `/api/share/${shop.code}/${r.token}`, expires: r.expires.toISOString() });
  });
}

export async function GET(req: Request) {
  const no = new URL(req.url).searchParams.get('no') || '';
  return inShop(req, async c => json({ open: await countShares(c, no) }));
}

export async function DELETE(req: Request) {
  const no = new URL(req.url).searchParams.get('no') || '';
  if (!no) return json({ error: 'bad' }, 400);
  return inShop(req, async c => json({ revoked: await revokeShares(c, no) }));
}
