// What the staff web page's CSV imports record in staff_log (app/api/ops/catalog, library, techspec). A file is sent
// in chunks and the page says when it is done; the line in the log used to carry the numbers the browser sent with
// that last request (docs/TEAM-RETURN-2026-12-06.md 4.8). Now the server adds up what each chunk really did, per
// staff member and list, and the log's line is that sum; the browser only names the file.
// In this process's memory (one server; a restart in the middle of an import loses the sum: the log then says the
// counts are not known). No Node or database here.
export interface Counts { added: number; updated: number; same: number; skipped: number }
export interface Tally extends Counts { chunks: number; rows: number; first: number; last: number }

// An import that had no chunk for this long is over: its sum is recorded as unfinished when the next one starts.
export const IDLE_MS = 15 * 60_000;
const open = new Map<string, Tally>();

// Adds one chunk's result (rows: how many rows the chunk had). -> the sum of an earlier import that was never
// finished, for the caller to record, or null.
export function addChunk(key: string, rows: number, r: Counts, now = Date.now()): Tally | null {
  let t = open.get(key), stale: Tally | null = null;
  if (t && now - t.last > IDLE_MS) { stale = t; t = undefined; }
  if (!t) open.set(key, t = { chunks: 0, rows: 0, added: 0, updated: 0, same: 0, skipped: 0, first: now, last: now });
  t.chunks++; t.rows += rows; t.added += r.added; t.updated += r.updated; t.same += r.same; t.skipped += r.skipped; t.last = now;
  return stale;
}

// The sum of the import that is finished now (and forgets it); null when the server counted nothing.
export function takeTally(key: string): Tally | null {
  const t = open.get(key) ?? null;
  open.delete(key);
  return t;
}

// The detail of the import's line in staff_log: the file's name is the browser's word (a label), the counts are
// the server's.
export function importDetail(file: unknown, t: Tally | null, unfinished = false): Record<string, unknown> {
  const name = String(file ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 200);
  if (!t) return { file: name, counted: false };
  return { file: name, rows: t.rows, added: t.added, updated: t.updated, same: t.same, skipped: t.skipped, chunks: t.chunks, counted: 'server', ...unfinished ? { unfinished: true } : {} };
}
