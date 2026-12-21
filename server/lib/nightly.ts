// The scheduled job (LAUNCH-CHECKLIST stage 1 "ตารางเวลางานเบื้องหลัง"; .do/app.yaml job `nightly`, tools/nightly.mjs):
// each night, the removals of task 3.15 that are due (15.5, 15.6) and the attachments deleted more than 30 days ago
// or never saved (task 3.11, purgeFiles). Shops that must be told before their data is removed are not told here:
// during the pilot staff phone them (15.4) and then record it (tools/shop-admin.mjs told) — a notice nobody gave
// must never start the 30 days to a removal. The job lists them so that staff are alerted. Errors older than
// ERROR_DAYS go too (errors.ts), and the safety copies made before a wipe, restore, import or sample data once they
// are SAFETY_DAYS old (storage.ts pruneSafetyBackups). Document links past their day go too (share.ts purgeShares;
// a shop whose data is removed loses its links with everything else: carryOut empties every table with a shop_id).
// น้องโก's tables (the LINE helper) go by age too (help-purge.ts).
import type pg from 'pg';
import { withShop } from './db.ts';
import { ERROR_DAYS } from './errors.ts';
import { purgeHelp } from './help-purge.ts';
import { purgeFiles } from './files.ts';
import { type Due, carryOut, listShops, retentionDue } from './licence-admin.ts';
import { today } from './licence.ts';
import { purgeShares } from './share.ts';
import { DEMO_CODES } from './shop-open.ts';
import { pruneSafetyBackups } from './storage.ts';

export interface Night {
  on: string;
  done: { code: string; action: 'delete' | 'purge'; why: string }[];   // carried out tonight
  call: Due[];             // shops staff must tell (by phone) before their data can be removed
  demo: Due[];             // DriveGo's own demo shops whose trial ended: nobody to tell, staff open a new trial
  safety: { code: string; removed: number }[];   // safety copies older than SAFETY_DAYS removed
  files: { code: string; removed: number }[];
  links: { code: string; removed: number }[];    // document links (shared_docs) past their day removed
  errors: number;          // recorded errors removed (older than ERROR_DAYS)
  help: Record<string, number>;  // น้องโก's chats, counters, hand-overs, log and event ids removed by age (help-purge.ts)
}

export async function nightly(db: pg.Pool, { on = today(), actor = 'schedule' }: { on?: string; actor?: string } = {}): Promise<Night> {
  const night: Night = { on, done: [], call: [], demo: [], safety: [], files: [], links: [], errors: 0, help: {} };
  for (const d of await retentionDue(db, on)) {
    if (DEMO_CODES.includes(d.shop.code)) night.demo.push(d);
    else if (d.action === 'notice') night.call.push(d);
    else if (await carryOut(db, d, { actor, on, tell: async () => {} })) night.done.push({ code: d.shop.code, action: d.action, why: d.why });
  }
  for (const s of await listShops(db)) {
    if (s.status === 'removed') continue;
    const copies = await withShop(db, s.id, '*', c => pruneSafetyBackups(c));
    if (copies) night.safety.push({ code: s.code, removed: copies });
    const gone = await withShop(db, s.id, '*', c => purgeFiles(c));
    if (gone.length) night.files.push({ code: s.code, removed: gone.length });
    const links = await withShop(db, s.id, '*', c => purgeShares(c));
    if (links) night.links.push({ code: s.code, removed: links });
  }
  night.errors = (await db.query('delete from errors where at < now() - make_interval(days => $1)', [ERROR_DAYS])).rowCount ?? 0;
  night.help = await purgeHelp(db);
  return night;
}
