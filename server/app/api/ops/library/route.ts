// The staff web page's side of the technical data room's central library (lib/px-library.ts, team work 2026-12-06
// round 30).
//   GET  ?q=&kind=&page=&size=     a page of the library, hidden items included
//   POST { item: { id?, kind, title, cat, body, link } }      adds an item, or changes the one with this id
//   POST { rows: [[kind, title, cat, body, link], …] }        one chunk of a CSV import (at most 2,000 rows, 2 MB)
//   POST { done: { file, rows, added, updated, same, skipped } }   the import's line in staff_log, once at the end
//   POST { id, active }            shows or hides one item for the shops
//   POST { id, removeFile: true }  takes an item's uploaded file away
// The file itself: app/api/ops/library/[id]/file.
import { json, readJson } from '@/lib/api';
import { staffApi } from '@/lib/staff-api';
import { actorOf } from '@/lib/staff';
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
    const log = (action: string, detail: object) => db.query(
      'insert into staff_log (login, actor, action, address, detail) values ($1, $2, $3, $4, $5)',
      [s!.staff.login, actorOf(s!), action, address, JSON.stringify(detail)]);
    if (b.item && typeof b.item === 'object') {
      const item = b.item as Record<string, unknown>;
      const r = await saveItem(db, item);
      await log(r.added ? 'library-add' : 'library-edit', { id: r.id, kind: String(item.kind ?? '').slice(0, 10), title: String(item.title ?? '').slice(0, 200) });
      return json(r);
    }
    if (Array.isArray(b.rows)) return json(await importLibrary(db, b.rows));
    if (b.done && typeof b.done === 'object') {
      const d = b.done as Record<string, unknown>;
      const n = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
      await log('library-import', { file: String(d.file ?? '').slice(0, 200), rows: n(d.rows), added: n(d.added), updated: n(d.updated), same: n(d.same), skipped: n(d.skipped) });
      return json({ ok: true });
    }
    if (b.id !== undefined && b.removeFile === true) {
      const r = await removeFile(db, b.id);
      if (r.changed) await log('library-file-remove', { id: Number(b.id) });
      return json(r);
    }
    if (b.id !== undefined && typeof b.active === 'boolean') {
      const r = await setLibraryActive(db, b.id, b.active);
      if (r.changed) await log('library-active', { id: Number(b.id), active: b.active });
      return json(r);
    }
    return json({ error: 'nothing to do' }, 400);
  });
}
