// A finished document sent to a customer as a link (team work 2026-12-04, migration 0012_shared_docs.sql).
// The link's page shows the document's name and number, the customer and the shop's name, with the printed sheet
// (the original). The sheet is HTML the shop's page made, so it is never trusted: the page cannot run scripts.
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { FRONTEND_DIR } from './config.ts';

export const SHARE_DAYS = 30;
export const SHARE_MAX_HTML = 1_500_000;   // bytes of the sheet (a logo inside counts)
export const SHARE_MAX_ACTIVE = 5000;      // links a shop may have open at once
export const SHARE_TOKEN = /^[A-Za-z0-9_-]{43}$/;   // 32 random bytes, base64url

export type Shared = { kind: string; no: string; title: string; cust: string; shopName: string; html: string; expires: Date };

const hashOf = (token: string) => createHash('sha256').update(token).digest('hex');
const clip = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

export type NewShare = { kind?: unknown; no?: unknown; title?: unknown; cust?: unknown; shopName?: unknown; html?: unknown };

// -> the token (shown once, never stored) and when the link stops, or why not.
export async function createShare(c: pg.ClientBase, branch: string, d: NewShare, userId: string | null):
  Promise<{ ok: true; token: string; expires: Date } | { ok: false; error: 'bad' | 'too-large' | 'too-many' }> {
  const no = clip(d.no, 80), title = clip(d.title, 120), html = typeof d.html === 'string' ? d.html : '';
  if (!no || !title || !html.trim()) return { ok: false, error: 'bad' };
  if (Buffer.byteLength(html, 'utf8') > SHARE_MAX_HTML) return { ok: false, error: 'too-large' };
  await c.query('delete from shared_docs where expires_at < now()');   // this shop's stopped links go as new ones come
  const { rows: [{ n }] } = await c.query<{ n: number }>('select count(*)::int as n from shared_docs where revoked_at is null');
  if (n >= SHARE_MAX_ACTIVE) return { ok: false, error: 'too-many' };
  const token = randomBytes(32).toString('base64url');
  const { rows: [r] } = await c.query<{ expires_at: Date }>(
    `insert into shared_docs (shop_id, branch_id, token_hash, kind, doc_no, title, cust, shop_name, html, created_by, expires_at)
     values (app_shop(), $1, $2, $3, $4, $5, $6, $7, $8, $9, now() + make_interval(days => $10)) returning expires_at`,
    [branch, hashOf(token), clip(d.kind, 40), no, title, clip(d.cust, 160), clip(d.shopName, 160), html, userId, SHARE_DAYS]);
  return { ok: true, token, expires: r.expires_at };
}

// The document of a link that still works, inside its shop's transaction; null for anything else.
export async function openShare(c: pg.ClientBase, token: string): Promise<Shared | null> {
  if (!SHARE_TOKEN.test(token)) return null;
  const { rows: [r] } = await c.query(
    `select kind, doc_no, title, cust, shop_name, html, expires_at from shared_docs
     where token_hash = $1 and revoked_at is null and expires_at > now()`, [hashOf(token)]);
  return r ? { kind: r.kind, no: r.doc_no, title: r.title, cust: r.cust, shopName: r.shop_name, html: r.html, expires: r.expires_at } : null;
}

// Stops every open link of a document number (of the branches the transaction reaches). -> how many.
export async function revokeShares(c: pg.ClientBase, no: string): Promise<number> {
  const { rowCount } = await c.query('update shared_docs set revoked_at = now() where doc_no = $1 and revoked_at is null and expires_at > now()', [clip(no, 80)]);
  return rowCount ?? 0;
}

export async function countShares(c: pg.ClientBase, no: string): Promise<number> {
  const { rows: [{ n }] } = await c.query<{ n: number }>('select count(*)::int as n from shared_docs where doc_no = $1 and revoked_at is null and expires_at > now()', [clip(no, 80)]);
  return n;
}

const esc = (v: string) => v.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
const thDate = (d: Date) => d.toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'long', year: 'numeric' });

// The link's page is the shop's own HTML (the sheet) under our heading, so the whole page is sandboxed: no scripts, no
// forms, its own origin (no cookies), nothing loaded but the app's fonts. A sandboxed page has no origin of its own, so
// 'self' matches nothing there: the app's print styles are put inside the page (sheetStyles) and pictures must be data:.
// One page, no frame: in-app browsers (LINE) and print both just work.
export const SHARE_CSP = "sandbox; default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; " +
  "font-src data: https://fonts.gstatic.com; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

const HEAD = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">`;
const FONTS = '<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600&family=IBM+Plex+Sans+Thai:wght@400;500;600;700&display=swap" rel="stylesheet">';
const PAGE_STYLE = `html,body{margin:0;padding:0;background:#dfe4e8;color:#1d2939;display:block;height:auto;overflow:auto}
.dgs-top{background:#fff;border-bottom:1px solid #d5dbe1;padding:14px 16px;font-family:"Sarabun","IBM Plex Sans Thai",system-ui,sans-serif}
.dgs-wrap{max-width:794px;margin:0 auto}.dgs-shop{font-size:13px;color:#5b6873}.dgs-title{font-size:20px;font-weight:600;margin:2px 0 8px}
.dgs-top dl{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;margin:0;font-size:14px}.dgs-top dt{color:#5b6873}.dgs-top dd{margin:0;font-weight:600}
.dgs-note{margin-top:8px;font-size:12.5px;color:#5b6873}
.preview{display:block!important;padding:14px;overflow:auto;background:#dfe4e8}.preview .sheetpage{margin:0 auto 14px;background:#fff}
.dgs-gone{max-width:520px;margin:18vh auto;padding:24px;background:#fff;border:1px solid #d5dbe1;border-radius:14px;text-align:center;font-family:system-ui,sans-serif}
@media print{html,body{background:#fff}.dgs-top{display:none}.preview{padding:0;background:#fff}.preview .sheetpage{margin:0}}`;

// The style sheets the printed sheets are drawn with (frontend/css), read once. </style> cannot end the block early.
let styles: string | null = null;
export function sheetStyles(): string {
  return (styles ??= ['02.css', '03.css'].map(f => readFileSync(join(FRONTEND_DIR, 'css', f), 'utf8')).join('\n').replace(/<\/style/gi, '<\\/style'));
}

// What a customer sees: the document's name and number, the customer, the shop, then the sheet as the shop's page
// shows it in its preview box. Printing leaves the heading out.
export function sharePage(d: Shared, css = sheetStyles()): string {
  return `<!doctype html><html lang="th"><head>${HEAD}<title>${esc(d.title)} ${esc(d.no)}</title>${FONTS}<style>${css}</style><style>${PAGE_STYLE}</style></head><body>
<div class="dgs-top"><div class="dgs-wrap"><div class="dgs-shop">${esc(d.shopName)}</div><div class="dgs-title">${esc(d.title)}</div>
<dl><dt>เลขที่เอกสาร</dt><dd>${esc(d.no)}</dd>${d.cust ? `<dt>ลูกค้า</dt><dd>${esc(d.cust)}</dd>` : ''}<dt>ร้าน</dt><dd>${esc(d.shopName || '-')}</dd></dl>
<div class="dgs-note">ลิงก์นี้ใช้ได้ถึง ${esc(thDate(d.expires))} · พิมพ์หรือบันทึกเป็น PDF ได้จากเมนูของเบราว์เซอร์</div></div></div>
<div class="preview">${d.html}</div></body></html>`;
}

export function gonePage(): string {
  return `<!doctype html><html lang="th"><head>${HEAD}<title>DriveGo</title><style>${PAGE_STYLE}</style></head><body>
<div class="dgs-gone"><div class="dgs-title">ลิงก์นี้หมดอายุหรือถูกยกเลิกแล้ว</div><div class="dgs-shop">กรุณาติดต่อร้านเพื่อขอลิงก์เอกสารใหม่</div></div></body></html>`;
}
