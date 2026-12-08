// The uploaded file of one item of the technical data room's central library, for the staff web page (lib/px-library.ts,
// team work 2026-12-06 round 30).
//   PUT  a document's file as the request's body (at most 5 MB since 2026-12-08: MAX_FILE_BYTES), its name in the
//        header x-file-name (URL-encoded); a clip, a video or a sound file is refused ('file: clips are links')
//   GET  the file, to look at what the shops will open (hidden items too; files from before 2026-12-08 as well)
// The file, its item's row and the line in staff_log are one transaction; an upload takes its turn with the other
// heavy requests (lib/heavy.ts) before its body is read, so several uploads at once cannot fill the memory.
import { json } from '@/lib/api';
import { readBody } from '@/lib/files';
import { heavyOrBusy } from '@/lib/heavy';
import { inTx, staffApi, staffLog } from '@/lib/staff-api';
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
  return staffApi(req, 'signed-in', ({ db, s, address }) => heavyOrBusy(async () => {
    if (Number(req.headers.get('content-length')) > MAX_FILE_BYTES) return json({ error: 'file: too large' }, 400);
    let name = '';
    try { name = decodeURIComponent(req.headers.get('x-file-name') ?? ''); } catch {}
    const bytes = await readBody(req, MAX_FILE_BYTES);
    if (!bytes) return json({ error: 'file: too large' }, 400);
    return json(await inTx(db, async c => {
      const r = await putFile(c, id, { name, bytes });
      await staffLog(c, s!, address)('library-file', { id: Number(id), file: r.fname.slice(0, 200), size: r.size });
      return r;
    }));
  }, req.signal));
}
