// The uploaded file of one item of the technical data room's central library (lib/px-library.ts, team work 2026-12-06
// round 30): GET /api/library/<id>, for signed-in ProX and Franchise shops (a BaziX shop: 403), items the shops can
// see only. Sent a piece at a time, read from the pool while it is sent (lib/px-library.ts serveFile). Like a shop's
// attachment (/api/files/) the answer keeps its own Content-Security-Policy: next.config.ts leaves this path out of
// the shop page's.
import { inShop, json } from '@/lib/api';
import { pool } from '@/lib/db';
import { proxShop } from '@/lib/px-catalog';
import { fileOf, serveFile } from '@/lib/px-library';

export const dynamic = 'force-dynamic';

const none = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return inShop(req, async c => {
    if (!await proxShop(c)) return json({ error: 'package' }, 403);
    const f = await fileOf(c, id, { bytes: pool() });
    return f ? serveFile(req, f) : none();
  });
}
