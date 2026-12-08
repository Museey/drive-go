// The technical data room's central library (db/migrations/0014_px_library.sql, team work 2026-12-06 round 30):
// documents and clips DriveGo's staff put in from the staff web page (app/api/ops/library) and every ProX / Franchise
// shop reads in "P2 ห้องข้อมูลเทคนิค" › ProX Data (app/api/library; frontend/js/94-dg-ux.js PXLIB). An item has a
// link, an uploaded file, or only its text. Shops never write here.
// The owner's decision of 2026-12-08 (docs/NOTES.md "ก16"): a clip is a link (an unlisted YouTube video, a shared
// Google Drive file), never a file kept here; a document's file (a PDF, a picture, an office file) is at most 5 MB.
// Files put in before that (clips, or bigger than 5 MB) stay and are served as they were; they cannot be put in again.
import type pg from 'pg';

type Db = Pick<pg.ClientBase, 'query'>;

export type Kind = 'doc' | 'clip';
export interface LibraryRow { id: number; kind: Kind; title: string; cat: string; body: string; link: string; fname: string; mime: string; size: number; addedAt: string; active?: boolean }
export interface LibraryQuery { q?: string; cat?: string; kind?: string; page?: number; size?: number; all?: boolean }

export const MAX_FILE_BYTES = 5 * 1024 * 1024;   // one upload (25 MB until 2026-12-08); below a request's limit (lib/files.ts MAX_SAVE_BYTES)
// A file is read from the database and sent a piece at a time (docs/TEAM-RETURN-2026-12-06.md 4.9: opening a 25 MB
// clip held about 50 MB, the whole file twice; such files from before 2026-12-08 are still served). A player's range
// request gets at most RANGE_MAX bytes and asks again.
export const PIECE = 1024 * 1024, RANGE_MAX = 2 * PIECE;
const SIZES = [10, 20, 50];
// What may be uploaded, by the file name's ending (the browser's own content type is not trusted): a document's file
// is a PDF, a picture or an office file. A clip takes no file (a link instead). Served under these types
// (app/api/library/[id]); a clip's file from before 2026-12-08 keeps the type in its row (px_library.mime).
const TYPES: Record<Kind, Record<string, string>> = {
  doc: {
    pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
    txt: 'text/plain', csv: 'text/csv',
    doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  },
  clip: {},
};
export const endingsOf = (kind: Kind) => Object.keys(TYPES[kind]);
// A video or a sound file is refused whatever its item, by its name's ending or, renamed, by its first bytes: MP4 /
// MOV / M4A / 3GP (`ftyp` at 4), WebM / MKV (EBML), AVI / WAV (RIFF), Ogg, FLAC, FLV, WMV / WMA (ASF), MPEG
// program streams, MP3 / AAC (an ID3 tag, or a frame's sync bits of layer III, II or ADTS). A document's own kinds
// never start so (a PDF `%PDF`, a PNG, a JPEG FF D8, a GIF, a WebP RIFF…WEBP, an office file PK or D0 CF 11 E0, a
// text file is text, a UTF-16 one FF FE or FE FF).
const MEDIA_ENDINGS = new Set(['mp4', 'm4v', 'webm', 'mov', 'qt', 'avi', 'mkv', 'wmv', 'flv', '3gp', '3g2', 'mpg', 'mpeg',
  'm2ts', 'mts', 'ogv', 'ogg', 'oga', 'opus', 'mp3', 'm4a', 'aac', 'wav', 'flac', 'wma', 'amr', 'aiff', 'aif']);
export function isMedia(name: string, b: Uint8Array): boolean {
  if (MEDIA_ENDINGS.has((/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? '').toLowerCase())) return true;
  const at = (i: number, ...v: number[]) => v.every((x, j) => b[i + j] === x);
  const text = (i: number, t: string) => at(i, ...[...t].map(c => c.charCodeAt(0)));
  return text(4, 'ftyp') || at(0, 0x1a, 0x45, 0xdf, 0xa3) || (text(0, 'RIFF') && (text(8, 'AVI ') || text(8, 'WAVE')))
    || text(0, 'OggS') || text(0, 'fLaC') || (text(0, 'FLV') && b[3] === 1)
    || at(0, 0x30, 0x26, 0xb2, 0x75, 0x8e, 0x66, 0xcf, 0x11) || at(0, 0, 0, 1, 0xba)
    || (text(0, 'ID3') && b[3] >= 2 && b[3] <= 4)
    || (b.length > 1 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0x06);   // not FF FE (UTF-16 text)
}

const bad = (message: string) => Object.assign(new Error(message), { status: 400 });
const like = (s: string) => `%${s.toLowerCase().replace(/[\\%_]/g, m => `\\${m}`)}%`;
const line = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const para = (v: unknown, max: number) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').trim().slice(0, max);
const kindOf = (v: unknown): Kind | null => {
  const s = String(v ?? '').trim().toLowerCase();
  if (['doc', 'document', 'เอกสาร'].includes(s)) return 'doc';
  if (['clip', 'video', 'คลิป', 'วิดีโอ'].includes(s)) return 'clip';
  return null;
};
// A link is opened by the shop's browser in a new tab: only web addresses. (The screens check again before they
// make the link: frontend/js/94-dg-ux.js PXLIB, staff-ui/staff.js.)
export function linkOf(v: unknown): string {
  const s = line(v, 1000);
  if (!s) return '';
  let u: URL;
  try { u = new URL(s); } catch { throw bad('link: not a web address'); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw bad('link: not a web address');
  return u.href;
}

const COLS = 'id, kind, title, cat, body, link, fname, mime, size, added_at, active';
const rowOf = (r: Record<string, unknown>, all?: boolean): LibraryRow => ({
  id: Number(r.id), kind: r.kind as Kind, title: String(r.title), cat: String(r.cat), body: String(r.body), link: String(r.link),
  fname: String(r.fname), mime: String(r.mime), size: Number(r.size), addedAt: new Date(r.added_at as string).toISOString(),
  ...all ? { active: r.active === true } : {},
});

// One page of the library, newest first. `all` (the staff page) includes hidden items.
export async function searchLibrary(db: Db, o: LibraryQuery) {
  const size = SIZES.includes(Number(o.size)) ? Number(o.size) : 10;
  const where: string[] = [];
  const args: unknown[] = [];
  if (!o.all) where.push('active');
  for (const word of String(o.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 6)) { args.push(like(word)); where.push(`search like $${args.length}`); }
  if (o.cat) { args.push(String(o.cat)); where.push(`cat = $${args.length}`); }
  const kind = kindOf(o.kind);
  if (kind) { args.push(kind); where.push(`kind = $${args.length}`); }
  const cond = where.length ? `where ${where.join(' and ')}` : '';
  const total = Number((await db.query<{ n: string }>(`select count(*) as n from px_library ${cond}`, args)).rows[0].n);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(o.page) || 1)));
  const { rows } = await db.query(`select ${COLS} from px_library ${cond} order by added_at desc, id desc limit ${size} offset ${(page - 1) * size}`, args);
  const head = (await db.query<{ n: string; docs: string; clips: string }>(
    `select count(*) as n, count(*) filter (where kind = 'doc') as docs, count(*) filter (where kind = 'clip') as clips from px_library where active`)).rows[0];
  const cats = (await db.query<{ cat: string }>(`select distinct cat from px_library where ${o.all ? 'true' : 'active'} and cat <> '' order by cat limit 500`)).rows.map(r => r.cat);
  return { total, page, pages, size, cats, all: Number(head.n), docs: Number(head.docs), clips: Number(head.clips), rows: rows.map(r => rowOf(r, o.all)) };
}

// Adds an item, or changes the one with this id. The file is put in apart (putFile).
export async function saveItem(db: Db, o: Record<string, unknown>): Promise<{ id: number; added: boolean }> {
  const kind = kindOf(o.kind);
  if (!kind) throw bad('item kind: doc or clip');
  const title = line(o.title, 300);
  if (!title) throw bad('title is required');
  const vals = [kind, title, line(o.cat, 120), para(o.body, 20000), linkOf(o.link)];
  const id = Math.floor(Number(o.id) || 0);
  if (id > 0) {
    const cur = (await db.query<{ kind: Kind; fname: string }>('select kind, fname from px_library where id = $1', [id])).rows[0];
    if (!cur) throw bad('no such item');
    // The uploaded file was checked as a document or as a clip: the kind stays while there is one.
    if (cur.fname && cur.kind !== kind) throw bad('item kind: remove the file first');
    await db.query('update px_library set kind = $2, title = $3, cat = $4, body = $5, link = $6, updated_at = now() where id = $1', [id, ...vals]);
    return { id, added: false };
  }
  const r = await db.query<{ id: string }>('insert into px_library (kind, title, cat, body, link) values ($1, $2, $3, $4, $5) returning id', vals);
  return { id: Number(r.rows[0].id), added: true };
}

// Adds or updates a chunk of rows from a CSV file by kind and title (letter case ignored):
// [kind, title, cat, body, link]. A row that is there already keeps its file and its added_at, and is shown again.
// Rows without a kind or a title, or with a link that is not a web address, are counted as skipped.
export async function importLibrary(db: Db, rows: unknown): Promise<{ added: number; updated: number; same: number; skipped: number }> {
  if (!Array.isArray(rows) || rows.length > 2000) throw bad('rows: an array of at most 2000');
  const byKey = new Map<string, string[]>();
  let skipped = 0;
  for (const r of rows) {
    const a = Array.isArray(r) ? r : [];
    const kind = kindOf(a[0]), title = line(a[1], 300);
    let link = '';
    try { link = linkOf(a[4]); } catch { skipped++; continue; }
    if (!kind || !title) { skipped++; continue; }
    byKey.set(`${kind}\n${title.toLowerCase()}`, [kind, title, line(a[2], 120), para(a[3], 20000), link]);
  }
  const list = [...byKey.values()];
  if (!list.length) return { added: 0, updated: 0, same: 0, skipped };
  const col = (i: number) => list.map(r => r[i]);
  const res = await db.query<{ inserted: boolean }>(
    `insert into px_library (kind, title, cat, body, link)
     select * from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[])
     on conflict (kind, lower(title)) do update
       set title = excluded.title, cat = excluded.cat, body = excluded.body, link = excluded.link, active = true, updated_at = now()
       where (px_library.title, px_library.cat, px_library.body, px_library.link, px_library.active)
             is distinct from (excluded.title, excluded.cat, excluded.body, excluded.link, true)
     returning (xmax = 0) as inserted`, [col(0), col(1), col(2), col(3), col(4)]);
  const added = res.rows.filter(r => r.inserted).length;
  return { added, updated: res.rows.length - added, same: list.length - res.rows.length, skipped: skipped + (rows.length - skipped - list.length) };
}

// Shows or hides one item for the shops.
export async function setLibraryActive(db: Db, id: unknown, active: unknown): Promise<{ changed: number }> {
  const r = await db.query('update px_library set active = $2, updated_at = now() where id = $1 and active <> $2', [Math.floor(Number(id) || 0), active === true]);
  return { changed: r.rowCount ?? 0 };
}

// Puts an item's file in (in place of the one it had). The type comes from the name's ending and must suit the
// item's kind: a document's file of at most MAX_FILE_BYTES. A clip, a video or a sound file: 'file: clips are links'.
export async function putFile(db: Db, id: unknown, f: { name: string; bytes: Buffer }): Promise<{ fname: string; mime: string; size: number }> {
  const n = Math.floor(Number(id) || 0);
  const item = (await db.query<{ kind: Kind }>('select kind from px_library where id = $1', [n])).rows[0];
  if (!item) throw bad('no such item');
  const fname = line(f.name, 300).replace(/[\\/]/g, '_');
  if (item.kind === 'clip' || isMedia(fname, f.bytes)) throw bad('file: clips are links');
  const mime = TYPES[item.kind][(/\.([a-z0-9]+)$/i.exec(fname)?.[1] ?? '').toLowerCase()];
  if (!mime) throw bad(`file: not a ${item.kind} file`);
  if (!f.bytes.length) throw bad('file: empty');
  if (f.bytes.length > MAX_FILE_BYTES) throw bad('file: too large');
  await db.query('insert into px_library_files (id, bytes) values ($1, $2) on conflict (id) do update set bytes = excluded.bytes', [n, f.bytes]);
  await db.query('update px_library set fname = $2, mime = $3, size = $4, updated_at = now() where id = $1', [n, fname, mime, f.bytes.length]);
  return { fname, mime, size: f.bytes.length };
}

// Takes an item's file away (the item stays, with its text and link).
export async function removeFile(db: Db, id: unknown): Promise<{ changed: number }> {
  const n = Math.floor(Number(id) || 0);
  const r = await db.query('delete from px_library_files where id = $1', [n]);
  await db.query(`update px_library set fname = '', mime = '', size = 0, updated_at = now() where id = $1 and fname <> ''`, [n]);
  return { changed: r.rowCount ?? 0 };
}

// An item's file for serving: what it is, and its bytes (a part of them for a video player's range request).
// A shop only gets the files of items it can see. bytes: where the pieces are read from while the answer is being
// sent, after the request's own transaction is over (the pool; the table is not a shop's).
export async function fileOf(db: Db, id: unknown, o: { all?: boolean; bytes?: Db } = {}): Promise<{ fname: string; mime: string; size: number; tag: string; read(range?: [number, number]): Promise<Buffer | null> } | null> {
  const n = Math.floor(Number(id) || 0);
  if (!(n > 0)) return null;
  const r = (await db.query<{ fname: string; mime: string; size: number; updated_at: Date }>(
    `select fname, mime, size, updated_at from px_library where id = $1 and fname <> ''${o.all ? '' : ' and active'}`, [n])).rows[0];
  if (!r) return null;
  return {
    fname: r.fname, mime: r.mime, size: Number(r.size), tag: `lib-${n}-${new Date(r.updated_at).getTime().toString(36)}`,
    async read(range) {
      const from = o.bytes ?? db;
      const q = range
        ? await from.query<{ bytes: Buffer }>('select substring(bytes from $2::int for $3::int) as bytes from px_library_files where id = $1', [n, range[0] + 1, range[1]])
        : await from.query<{ bytes: Buffer }>('select bytes from px_library_files where id = $1', [n]);
      return q.rows[0]?.bytes ?? null;
    },
  };
}

const INLINE = /^(image\/(png|jpeg|gif|webp)|video\/[\w.+-]+|audio\/[\w.+-]+|application\/pdf)$/;

// The answer to GET of an item's file, like a shop's attachment (app/api/files/[id]): never sniffed, scripts never
// run, a picture, a video, a sound file or a PDF opens in the page and anything else is downloaded; ranges for players.
export async function serveFile(req: Request, f: NonNullable<Awaited<ReturnType<typeof fileOf>>>): Promise<Response> {
  const tag = f.tag;
  const inline = INLINE.test(f.mime);
  const headers: Record<string, string> = {
    'content-type': inline ? f.mime : 'application/octet-stream',
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, no-cache',
    etag: `"${tag}"`,
    'accept-ranges': 'bytes',
    'content-disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.fname)}`,
  };
  // Chrome's PDF viewer does not open in a sandboxed document.
  if (f.mime !== 'application/pdf') headers['content-security-policy'] = "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'";
  if (req.headers.get('if-none-match') === `"${tag}"`) return new Response(null, { status: 304, headers });
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : Math.max(0, f.size - Number(range[2]));
    let end = range[1] && range[2] ? Math.min(Number(range[2]), f.size - 1) : f.size - 1;
    if (start >= f.size || start > end) return new Response(null, { status: 416, headers: { ...headers, 'content-range': `bytes */${f.size}` } });
    start = Math.max(0, start);
    end = Math.min(end, start + RANGE_MAX - 1);   // a part of what was asked for: the player asks for the rest
    const part = await f.read([start, end - start + 1]);
    if (!part) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(part), { status: 206, headers: { ...headers, 'content-range': `bytes ${start}-${end}/${f.size}`, 'content-length': String(part.length) } });
  }
  if (f.size > PIECE) {
    // The whole file, a piece at a time: one piece in memory, the next read when the browser has taken this one.
    const first = await f.read([0, PIECE]);
    if (!first) return new Response(null, { status: 404 });
    let at = first.length, pending: Buffer | null = first;
    const body = new ReadableStream<Uint8Array>({
      async pull(ctl) {
        const piece = pending ?? (at < f.size ? await f.read([at, Math.min(PIECE, f.size - at)]) : null);
        if (pending) pending = null; else if (piece) at += piece.length;
        if (!piece || !piece.length) {
          if (at < f.size) ctl.error(new Error('library file: cut short')); else ctl.close();   // the file was replaced meanwhile
          return;
        }
        ctl.enqueue(new Uint8Array(piece));
        if (at >= f.size) ctl.close();
      },
    }, { highWaterMark: 0 });
    return new Response(body, { headers: { ...headers, 'content-length': String(f.size) } });
  }
  const bytes = await f.read();
  if (!bytes) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: { ...headers, 'content-length': String(bytes.length) } });
}
