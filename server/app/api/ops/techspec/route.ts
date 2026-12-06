// The staff web page's side of the technical specifications (lib/px-tech.ts, team work 2026-12-06 round 30).
//   GET  ?q=&page=&size=      a page of the list, hidden rows included
//   POST { rows: [[model, ref, grams, oil, batt, cf, note], …] }   one chunk of a CSV import (at most 2,000 rows, 2 MB)
//   POST { done: { file, rows, added, updated, same, skipped } }   the import's line in staff_log, once at the end
//   POST { model, active }    shows or hides one model for the shops
import { json, readJson } from '@/lib/api';
import { staffApi } from '@/lib/staff-api';
import { actorOf } from '@/lib/staff';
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
    const log = (action: string, detail: object) => db.query(
      'insert into staff_log (login, actor, action, address, detail) values ($1, $2, $3, $4, $5)',
      [s!.staff.login, actorOf(s!), action, address, JSON.stringify(detail)]);
    if (Array.isArray(b.rows)) return json(await importTech(db, b.rows));
    if (b.done && typeof b.done === 'object') {
      const d = b.done as Record<string, unknown>;
      const n = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
      await log('techspec-import', { file: String(d.file ?? '').slice(0, 200), rows: n(d.rows), added: n(d.added), updated: n(d.updated), same: n(d.same), skipped: n(d.skipped) });
      return json({ ok: true });
    }
    if (typeof b.model === 'string') {
      const r = await setTechActive(db, b.model, b.active);
      if (r.changed) await log('techspec-active', { model: b.model.slice(0, 200), active: b.active === true });
      return json(r);
    }
    return json({ error: 'nothing to do' }, 400);
  });
}
