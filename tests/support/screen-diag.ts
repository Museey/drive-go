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
