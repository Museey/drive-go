// The uploaded file of one item of the technical data room's central library, for the staff web page (lib/px-library.ts,
// team work 2026-12-06 round 30).
//   PUT  the file's bytes as the request's body (at most 25 MB), its name in the header x-file-name (URL-encoded)
//   GET  the file, to look at what the shops will open (hidden items too)
import { json } from '@/lib/api';
import { readBody } from '@/lib/files';
import { staffApi } from '@/lib/staff-api';
import { actorOf } from '@/lib/staff';
import { MAX_FILE_BYTES, fileOf, putFile, serveFile } from '@/lib/px-library';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return staffApi(req, 'signed-in', async ({ db }) => {
    const f = await fileOf(db, id, { all: true });
    return f ? serveFile(req, f) : new Response(null, { status: 404 });
  });
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return staffApi(req, 'signed-in', async ({ db, s, address }) => {
    let name = '';
    try { name = decodeURIComponent(req.headers.get('x-file-name') ?? ''); } catch {}
    const bytes = await readBody(req, MAX_FILE_BYTES);
    if (!bytes) return json({ error: 'file: too large' }, 400);
    const r = await putFile(db, id, { name, bytes });
    await db.query('insert into staff_log (login, actor, action, address, detail) values ($1, $2, $3, $4, $5)',
      [s!.staff.login, actorOf(s!), 'library-file', address, JSON.stringify({ id: Number(id), file: r.fname.slice(0, 200), size: r.size })]);
    return json(r);
  });
}
