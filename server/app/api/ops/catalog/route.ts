// The staff web page's side of the ProX central catalogue (lib/px-catalog.ts, team work 2026-12-04).
//   GET  ?q=&page=&size=      a page of the catalogue, hidden rows included
//   POST { rows: [[code, name, oem, brand, cat, unit], …] }   one chunk of a CSV import (at most 5,000 rows, 2 MB)
//   POST { done: { file } }   the import's line in staff_log, once at the end: the counts are what the server added up
//                             over the chunks (lib/px-import.ts), never numbers from the browser
//   POST { code, active }     shows or hides one code for the shops
import { json, readJson } from '@/lib/api';
import { importChunk, importDone, inTx, staffApi, staffLog } from '@/lib/staff-api';
import { importCatalog, searchCatalog, setCatalogActive } from '@/lib/px-catalog';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return staffApi(req, 'signed-in', async ({ db }) => {
    const p = new URL(req.url).searchParams;
    return json(await searchCatalog(db, { q: p.get('q') ?? '', page: Number(p.get('page')), size: Number(p.get('size')), all: true }));
  });
}

export async function POST(req: Request) {
  return staffApi(req, 'signed-in', async ({ db, s, address }) => {
    const b = await readJson<Record<string, unknown>>(req, 2 * 1024 * 1024);
    if (b instanceof Response) return b;
    if (Array.isArray(b.rows)) return importChunk(db, s!, address, 'catalog', b.rows, importCatalog);
    if (b.done && typeof b.done === 'object') return importDone(db, s!, address, 'catalog', b.done as Record<string, unknown>);
    if (typeof b.code === 'string') {
      const code = b.code;
      return json(await inTx(db, async c => {
        const r = await setCatalogActive(c, code, b.active);
        if (r.changed) await staffLog(c, s!, address)('catalog-active', { code: code.slice(0, 60), active: b.active === true });
        return r;
      }));
    }
    return json({ error: 'nothing to do' }, 400);
  });
}
