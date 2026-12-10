// The staff web page's side of the technical data room's central library (lib/px-library.ts, team work 2026-12-06
// round 30).
//   GET  ?q=&kind=&page=&size=     a page of the library, hidden items included
//   POST { item: { id?, kind, title, cat, body, link } }      adds an item, or changes the one with this id
//   POST { rows: [[kind, title, cat, body, link], …] }        one chunk of a CSV import (at most 2,000 rows, 2 MB)
//   POST { done: { file } }   the import's line in staff_log, once at the end: the counts are what the server added up
//                             over the chunks (lib/px-import.ts), never numbers from the browser
//   POST { id, active }            shows or hides one item for the shops
//   POST { id, removeFile: true }  takes an item's uploaded file away
// The file itself: app/api/ops/library/[id]/file. A change and its line in staff_log are one transaction.
import { json, readJson } from '@/lib/api';
import { importChunk, importDone, inTx, staffApi, staffLog } from '@/lib/staff-api';
import { importLibrary, removeFile, saveItem, searchLibrary, setLibraryActive } from '@/lib/px-library';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return staffApi(req, 'signed-in', async ({ db }) => {
    const p = new URL(req.url).searchParams;
    return json(await searchLibrary(db, { q: p.get('q') ?? '', kind: p.get('kind') ?? '', page: Number(p.get('page')), size: Number(p.get('size')), all: true }));
  });
}

export async function POST(req: Request) {
  return staffApi(req, 'signed-in', async ({ db, s, address }) => {
    const b = await readJson<Record<string, unknown>>(req, 2 * 1024 * 1024);
    if (b instanceof Response) return b;
    if (b.item && typeof b.item === 'object') {
      const item = b.item as Record<string, unknown>;
      return json(await inTx(db, async c => {
        const r = await saveItem(c, item);
        await staffLog(c, s!, address)(r.added ? 'library-add' : 'library-edit', { id: r.id, kind: String(item.kind ?? '').slice(0, 10), title: String(item.title ?? '').slice(0, 200) });
        return r;
      }));
    }
    if (Array.isArray(b.rows)) return importChunk(db, s!, address, 'library', b.rows, importLibrary);
    if (b.done && typeof b.done === 'object') return importDone(db, s!, address, 'library', b.done as Record<string, unknown>);
    if (b.id !== undefined && b.removeFile === true) {
      return json(await inTx(db, async c => {
        const r = await removeFile(c, b.id);
        if (r.changed) await staffLog(c, s!, address)('library-file-remove', { id: Number(b.id) });
        return r;
      }));
    }
    if (b.id !== undefined && typeof b.active === 'boolean') {
      const active = b.active;
      return json(await inTx(db, async c => {
        const r = await setLibraryActive(c, b.id, active);
        if (r.changed) await staffLog(c, s!, address)('library-active', { id: Number(b.id), active });
        return r;
      }));
    }
    return json({ error: 'nothing to do' }, 400);
  });
}
