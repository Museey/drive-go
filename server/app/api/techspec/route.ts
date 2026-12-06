// The technical specifications for a shop's screen (frontend/js/94-dg-ux.js PXTECH, team work 2026-12-06 round 30):
// every model DriveGo's staff imported. Signed-in ProX and Franchise shops only (BaziX has no P2 menu); read-only.
// Not a shop's data: lib/px-tech.ts.
import { inShop, json } from '@/lib/api';
import { shopTech } from '@/lib/px-tech';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return inShop(req, async c => {
    const pkg = (await c.query<{ package: string }>('select package from shops where id = app_shop()')).rows[0]?.package;
    if (pkg !== 'prox' && pkg !== 'franchise') return json({ error: 'package' }, 403);
    return json(await shopTech(c));
  });
}
