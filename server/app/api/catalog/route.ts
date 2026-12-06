// The ProX central catalogue for a shop's screen (frontend/js/94-dg-ux.js PXCAT, team work 2026-12-04): one page of
// what was searched for, and how many items are new since this user last looked. Signed-in ProX and Franchise shops
// only (BaziX has no ProX menu); read-only. The catalogue is not a shop's data: lib/px-catalog.ts.
import { inShop, json } from '@/lib/api';
import { searchCatalog } from '@/lib/px-catalog';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return inShop(req, async c => {
    const pkg = (await c.query<{ package: string }>('select package from shops where id = app_shop()')).rows[0]?.package;
    if (pkg !== 'prox' && pkg !== 'franchise') return json({ error: 'package' }, 403);
    const p = new URL(req.url).searchParams;
    return json(await searchCatalog(c, { q: p.get('q') ?? '', cat: p.get('cat') ?? '', page: Number(p.get('page')), size: Number(p.get('size')),
      since: p.get('since') ?? '', onlyNew: p.get('new') === '1' }));
  });
}
