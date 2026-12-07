// The staff web page's side of the technical specifications (lib/px-tech.ts, team work 2026-12-06 round 30).
//   GET  ?q=&page=&size=      a page of the list, hidden rows included
//   POST { rows: [[model, ref, grams, oil, batt, cf, note], …] }   one chunk of a CSV import (at most 2,000 rows, 2 MB)
//   POST { done: { file } }   the import's line in staff_log, once at the end: the counts are what the server added up
//                             over the chunks (lib/px-import.ts), never numbers from the browser
//   POST { model, active }    shows or hides one model for the shops
import { json, readJson } from '@/lib/api';
import { importChunk, importDone, inTx, staffApi, staffLog } from '@/lib/staff-api';
import { importTech, searchTech, setTechActive } from '@/lib/px-tech';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return staffApi(req, 'signed-in', async ({ db }) => {
    const p = new URL(req.url).searchParams;
    return json(await searchTech(db, { q: p.get('q') ?? '', page: Number(p.get('page')), size: Number(p.get('size')) }));
  });
}

export async function POST(req: Request) {
  return staffApi(req, 'signed-in', async ({ db, s, address }) => {
    const b = await readJson<Record<string, unknown>>(req, 2 * 1024 * 1024);
    if (b instanceof Response) return b;
    if (Array.isArray(b.rows)) return importChunk(db, s!, address, 'techspec', b.rows, importTech);
    if (b.done && typeof b.done === 'object') return importDone(db, s!, address, 'techspec', b.done as Record<string, unknown>);
    if (typeof b.model === 'string') {
      const model = b.model;
      return json(await inTx(db, async c => {
        const r = await setTechActive(c, model, b.active);
        if (r.changed) await staffLog(c, s!, address)('techspec-active', { model: model.slice(0, 200), active: b.active === true });
        return r;
      }));
    }
    return json({ error: 'nothing to do' }, 400);
  });
}
