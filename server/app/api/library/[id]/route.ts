// The uploaded file of one item of the technical data room's central library (lib/px-library.ts, team work 2026-12-06
// round 30): GET /api/library/<id>, for signed-in ProX and Franchise shops, items the shops can see only.
import { inShop } from '@/lib/api';
import { fileOf, serveFile } from '@/lib/px-library';

export const dynamic = 'force-dynamic';

const none = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return inShop(req, async c => {
    const pkg = (await c.query<{ package: string }>('select package from shops where id = app_shop()')).rows[0]?.package;
    if (pkg !== 'prox' && pkg !== 'franchise') return none();
    const f = await fileOf(c, id);
    return f ? serveFile(req, f) : none();
  });
}
