// The technical data room's central library for a shop's screen (frontend/js/94-dg-ux.js PXLIB, team work 2026-12-06
// round 30): one page of the documents and clips DriveGo's staff put in. Signed-in ProX and Franchise shops only
// (BaziX has no P2 menu); read-only. The library is not a shop's data: lib/px-library.ts.
import { inShop, json } from '@/lib/api';
import { searchLibrary } from '@/lib/px-library';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return inShop(req, async c => {
    const pkg = (await c.query<{ package: string }>('select package from shops where id = app_shop()')).rows[0]?.package;
    if (pkg !== 'prox' && pkg !== 'franchise') return json({ error: 'package' }, 403);
    const p = new URL(req.url).searchParams;
    return json(await searchLibrary(c, { q: p.get('q') ?? '', cat: p.get('cat') ?? '', kind: p.get('kind') ?? '', page: Number(p.get('page')), size: Number(p.get('size')) }));
  });
}
