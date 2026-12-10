// For the job log when a screen differs (a CI run's files are not always reachable): the shown registers' column widths
// (they follow what was drawn before, frontend/js/25.js), what the register measured, the fonts, the live updates.
import type { Page } from '@playwright/test';

export const screenDiag = (page: Page): Promise<unknown> =>
  page.evaluate(() => ({
            tables: [...document.querySelectorAll<HTMLTableElement>('table.pkg-reg')].filter(t => t.getBoundingClientRect().width).map(t => ({
              id: t.id, width: Math.round(t.getBoundingClientRect().width), min: t.style.getPropertyValue('--pkg-minw'),
              scroll: t.parentElement?.scrollLeft, cols: [...t.querySelectorAll<HTMLElement>(':scope > colgroup.pkg-cols > col')].map(c => c.style.width).join(','),
              rows: [...(t.tBodies[0]?.rows ?? [])].filter(r => r.offsetHeight).map(r => r.offsetHeight).join(','),
              // what the register measured for its one-line columns (frontend/js/25.js colPx, only ever grows) next to the same
              // measurement taken now, header and widest cell: a column whose colPx is above both was measured while its
              // content was drawn wider (INCIDENTS 2026-12-02, S50 / S85 / S54)
              need: ((window as any).PKG_REG_LAYOUT?.colPx?.[t.id] ?? []).join(','),
              now: [...(t.tHead?.rows[0]?.cells ?? [])].map((th, i) => {
                const probe = (el: Element) => { const p = document.createElement('div'); p.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;white-space:nowrap;width:max-content;height:auto'; p.innerHTML = el.innerHTML; p.querySelectorAll('.sarr').forEach(x => x.remove()); el.appendChild(p); const w = p.getBoundingClientRect().width; p.remove(); return Math.ceil(w); };
                const cells = [...(t.tBodies[0]?.rows ?? [])].slice(0, 40).map(r => r.cells[i]).filter(c => c && c.firstChild);
                return probe(th) + '/' + Math.max(0, ...cells.map(probe));
              }).join(','),
            })),
            fontsStatus: (document as any).fonts.status, fonts: [...(document as any).fonts].filter((f: any) => f.status !== 'unloaded').map((f: any) => `${f.family} ${f.weight} ${f.status}`).join(';'),
            live: (window as any).__drivegoLive ?? [],
          })).catch(() => null);

// Where the screenshot differs (2026-12-08, S10 quote-filled / S514 sale-window differed by 5% on CI only, and the run's
// files could not be fetched): the box of changed pixels between Playwright's -expected and -actual files, and what is
// drawn there now (a few points in the box: tag#id.class "text"), with the window's scroll and the side buttons' place.
export async function diffWhere(page: Page, dir: string, name: string): Promise<unknown> {
  try {
    const { readFileSync, existsSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { createRequire } = await import('node:module');
    const { PNG } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle');
    const exp = join(dir, `${name}-expected.png`), act = join(dir, `${name}-actual.png`);
    if (!existsSync(exp) || !existsSync(act)) return 'no expected/actual file';
    const a = PNG.sync.read(readFileSync(exp)), b = PNG.sync.read(readFileSync(act));
    if (a.width !== b.width || a.height !== b.height) return `size ${a.width}x${a.height} vs ${b.width}x${b.height}`;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
    const rowsHit: number[] = [];
    for (let y = 0; y < a.height; y++) {
      let hit = 0;
      for (let x = 0; x < a.width; x++) {
        const i = (y * a.width + x) * 4;
        if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) {
          n++; hit++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      rowsHit.push(hit);
    }
    if (x1 < 0) return 'no pixel differs';
    // bands of rows with changes (a shift shows as one tall band, a label as short ones)
    const bands: string[] = [];
    for (let y = 0, s = -1; y <= a.height; y++) {
      const on = y < a.height && rowsHit[y] > 0;
      if (on && s < 0) s = y; else if (!on && s >= 0) { bands.push(`${s}-${y - 1}`); s = -1; }
    }
    const pts = [[x0, y0], [(x0 + x1) >> 1, (y0 + y1) >> 1], [x1, y1], [x0, y1], [x1, y0]];
    const here = await page.evaluate((pts) => {
      const d = (el: Element | null) => el ? `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : ''} "${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"` : '-';
      const win = [...document.querySelectorAll('.modal.on, .pkg-modal.on, [id^="m"].on')].filter(m => (m as HTMLElement).offsetWidth)
        .map(m => `${m.id}: scroll ${Math.round((m as HTMLElement).scrollTop)}/${(m as HTMLElement).scrollHeight}`);
      const rail = [...document.querySelectorAll<HTMLElement>('.pkg-rail')].filter(r => r.offsetWidth)
        .map(r => { const q = r.getBoundingClientRect(); return `rail ${Math.round(q.left)},${Math.round(q.top)} ${Math.round(q.width)}x${Math.round(q.height)}`; });
      return { at: pts.map(([x, y]) => `${x},${y} ${d(document.elementFromPoint(x, y))}`), win, rail, scrollY: Math.round(scrollY) };
    }, pts);
    return { changed: n, box: `${x0},${y0}-${x1},${y1}`, bands: bands.slice(0, 12).join(' '), ...here };
  } catch (e) { return `diffWhere failed: ${e}`; }
}
