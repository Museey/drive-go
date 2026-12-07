// The technical specifications for a shop's screen (frontend/js/94-dg-ux.js PXTECH, team work 2026-12-06 round 30):
// every model DriveGo's staff imported. Signed-in ProX and Franchise shops only (BaziX has no P2 menu); read-only.
// Not a shop's data: lib/px-tech.ts.
import { inShop, json } from '@/lib/api';
import { proxShop } from '@/lib/px-catalog';
import { shopTech } from '@/lib/px-tech';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return inShop(req, async c => {
    if (!await proxShop(c)) return json({ error: 'package' }, 403);
    return json(await shopTech(c));
  });
}
