// Test fixtures for every scenario. Import { test, expect } from here, not
// from @playwright/test.
//
//   app     drives the app under test (today: the legacy HTML)
//   golden  the three referees, each compared with goldens recorded from the
//           legacy app under tests/golden/<spec file>/:
//             golden.stateChange(name, before)  referee 1: what the action changed in the data
//             golden.screen(name)               referee 2: screenshot
//             golden.step(label)                referee 3: page, pop-ups and messages at each step
//                                               (all steps of a test are checked together as flow.json)
//             golden.counts(name)               referee 1 for actions that replace the whole data set
//                                               (wipe, restore, import, demo data): record counts per collection
import { test as base, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { prepareContext, restoreLocalStorage } from './browser.mjs';
import { FIXED_NOW, LEGACY_ORIGIN, LEGACY_URL, TEST_SEED } from './config.mjs';
import { openTestShop, readTestShop } from './new-shop.mjs';
import { legacyApp, messageRecorderInitScript } from './legacy-app.mjs';
import { stateDiff, stateCounts, formatDiff } from './state-diff.mjs';
import { executedFunctions, triggerRecorderInitScript, TRIGGER_EVENTS } from './coverage.mjs';
import { SABOTAGE } from './sabotage.mjs';

const TARGET = process.env.TARGET || 'legacy';
declare const STORAGE_MODE: string;   // the legacy app's storage mode, read in the page

// serverDB(): the shop's data as the server holds it (TARGET=new; task 3.9: an employee's browser holds less).
type App = ReturnType<typeof legacyApp> & { serverDB(): Promise<any> };
type TestLicence = { kind: 'trial' | 'pilot' | 'paid'; start: string; end: string };
type Golden = {
  step(label: string): Promise<void>;
  screen(name: string): Promise<void>;
  stateChange(name: string, before: unknown): Promise<void>;
  counts(name: string): Promise<void>;
};

export const test = base.extend<{ dataset: string; licence: TestLicence | undefined; app: App; golden: Golden }>({
  // Starting data put into the browser before the app first opens (tests/fixtures/<dataset>.json).
  dataset: ['biz-trial', { option: true }],
  // TARGET=new: the shop's licence on the server (task 3.15); by default the fixture's own dates.
  licence: [undefined, { option: true }],

  context: async ({ context }, use, testInfo) => {
    await prepareContext(context, { seed: TEST_SEED, now: FIXED_NOW });
    await context.addInitScript(messageRecorderInitScript);
    if (process.env.SABOTAGE) await context.addInitScript(SABOTAGE[process.env.SABOTAGE]);
    // PRINT_CAPTURE=<folder> (tools/accountant-pack.mjs): what the app prints is saved there as a PDF, named after the
    // scenario and the file name the app gives it (task 3.14). What is on the print stage is copied when the app prints
    // (the scenario goes on meanwhile) and made into a PDF on a page of its own, with the app's styles.
    const capture = process.env.PRINT_CAPTURE;
    const making = new Set<Promise<void>>();
    if (capture) {
      const scenario = basename(testInfo.file).split('-')[0];
      let n = 0;
      await context.exposeBinding('__drivegoPrinted', ({ page }, title: string, html: string) => {
        mkdirSync(capture, { recursive: true });
        const name = String(title || 'print').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 120);
        const file = join(capture, `${scenario}-${String(++n).padStart(2, '0')}-${name}.pdf`);
        const job = (async () => {
          const sheet = await page.context().newPage();
          try {
            await sheet.setContent(html, { waitUntil: 'load' });
            await sheet.evaluate(() => document.fonts.ready);
            await sheet.pdf({ path: file, printBackground: true, preferCSSPageSize: true });
          } finally { await sheet.close(); }
        })();
        making.add(job);
        return job.finally(() => making.delete(job));
      });
      // (kept when a scenario puts its own window.print in place to see what was printed, as S220 does)
      await context.addInitScript(() => {
        let own = () => {};
        const attrs = (el: Element) => [...el.attributes].map(a => `${a.name}="${a.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join(' ');
        const copy = () => {
          const stage = document.getElementById('printStage');
          const staged = !!stage && stage.innerHTML.trim() !== '';
          let html = staged ? stage!.outerHTML : document.body.outerHTML;
          for (let el = staged ? stage!.parentElement : null; el && el !== document.documentElement; el = el.parentElement)
            html = `<${el.localName} ${attrs(el)}>${html}</${el.localName}>`;
          const head = [...document.querySelectorAll('link[rel="stylesheet"], style')].map(x => x.outerHTML).join('');
          return `<!doctype html><html ${attrs(document.documentElement)}><head><meta charset="utf-8"><base href="${location.href}">${head}</head>${html}</html>`;
        };
        Object.defineProperty(window, 'print', {
          configurable: true,
          get: () => () => { void (window as any).__drivegoPrinted(document.title, copy()); return own(); },
          set: (f: () => void) => { own = f; },
        });
      });
    }
    await use(context);
    await Promise.allSettled([...making]);
  },

  page: async ({ page }, use, testInfo) => {
    const coverage = !!process.env.COVERAGE;
    const triggers = new Set<string>();
    if (coverage) {
      await page.coverage.startJSCoverage({ resetOnNavigation: false });
      // Which buttons (onclick="…" and the like) the scenario really used (tools/inventory.mjs, column tested_by of H rows).
      await page.exposeBinding('__drivegoTrigger', (_source, key: string) => { triggers.add(key); });
      await page.addInitScript(triggerRecorderInitScript, TRIGGER_EVENTS);
    }
    // Every file of the app itself must load (a split-out script that fails
    // to load would otherwise only show up in scenarios that use it).
    const missing: string[] = [];
    // (The new system's API answers 404 for a key with no data, as IndexedDB
    // has none; its answers are checked by window.storage.problems instead.)
    const appFile = (u: string) => u.startsWith(LEGACY_ORIGIN) && !u.startsWith(`${LEGACY_ORIGIN}/api/`);
    page.on('response', r => { if (appFile(r.url()) && r.status() >= 400) missing.push(`${r.status()} ${r.url()}`); });
    page.on('requestfailed', r => {
      if (appFile(r.url()) && !/ERR_ABORTED/.test(r.failure()?.errorText || '')) missing.push(`${r.failure()?.errorText} ${r.url()}`);
    });
    await use(page);
    expect(missing, 'files of the app that failed to load').toEqual([]);
    if (coverage) {
      const ran = executedFunctions(await page.coverage.stopJSCoverage());
      mkdirSync('coverage/raw', { recursive: true });
      writeFileSync(`coverage/raw/${testInfo.testId}.json`, JSON.stringify({ test: testInfo.titlePath.join(' › '), ran, triggers: [...triggers] }));
    }
  },

  // legacy: the original HTML (goldens are recorded from it).
  // new: the new system (Phase 2, server/); must match every golden too. Each
  // test opens a shop of its own from the dataset, and at the end the server
  // must hold exactly what the app last saved, with no save refused or lost.
  app: async ({ page, context, dataset, licence }, use, testInfo) => {
    if (TARGET === 'legacy') {
      const legacy = legacyApp(page, { dataset, url: LEGACY_URL });
      return use(Object.assign(legacy, { serverDB: async () => ((await legacy.state()) as any).DB }));
    }
    if (TARGET !== 'new') throw new Error(`No app adapter for TARGET=${TARGET}.`);
    const shop = await openTestShop(dataset, licence);
    // Tells window.storage to also check the server's copy when signing out.
    await context.addInitScript(() => { (window as any).__drivegoTest = true; });
    // Each test is a device of its own (the sign-in limit per device, server/lib/auth.ts DEVICE: every test comes from
    // this machine's address). Working out the server's rules (DRIVEGO_WRITE_TRACE, lib/permissions.ts): which
    // scenario made each save.
    await context.setExtraHTTPHeaders({ 'x-forwarded-for': `test-${testInfo.testId}-${testInfo.retry}`,
      ...process.env.DRIVEGO_WRITE_TRACE ? { 'x-drivego-test': encodeURIComponent(testInfo.titlePath[0] || '') } : {} });
    const app = legacyApp(page, { dataset, url: `${LEGACY_ORIGIN}/${shop.code}/`, restore: restoreLocalStorage });
    await use(Object.assign(app, { serverDB: async () => { await app.settle(); return readTestShop(shop.code); } }));
    if (testInfo.status !== testInfo.expectedStatus || page.isClosed()) return;
    const storage = await page.evaluate(async () => {
      const s = (window as any).storage;
      if (!s || !s.verify || typeof STORAGE_MODE === 'undefined') return null;
      const { checked, wrong } = await s.verify();
      // Signed in: the shop's data must have been read from (and saved to) the server.
      return { mode: STORAGE_MODE, usesShopData: !s.signedIn || checked.some((k: string) => k.startsWith('garage.v22')), problems: s.problems, notOnServer: wrong };
    });
    expect(storage, 'every save reached the server unchanged').toEqual({ mode: 'host', usesShopData: true, problems: [], notOnServer: [] });
  },

  golden: async ({ page, app }, use, testInfo) => {
    const steps: object[] = [];
    await use({
      async step(label) {
        await app.settle();
        steps.push({ step: label, ...(await app.signature()) });
      },
      async screen(name) {
        await app.settle();
        // SKIP_SCREENS=1: a machine whose Chromium is not CI's (tests/support/config.mjs CHROMIUM_PATH) draws a few
        // pixels differently; every other golden is still checked. Never set in CI.
        if (process.env.SKIP_SCREENS) return;
        // Park the pointer so hover effects never depend on the last click.
        await page.mouse.move(0, 0);
        await app.layoutStable();
        try {
          // toHaveScreenshot has no `style` option (it is ignored; the goldens were recorded the same way): only the files
          // of stylePath are applied, here the new system's additions to the golden screens (screenshot-new-items.css).
          await expect(page).toHaveScreenshot(`${name}.png`, { style: app.screenshotStyle, stylePath: app.screenshotStylePath });
        } catch (e) {
          // For the job log (a CI run's files are not always reachable): the shown registers' column widths (they
          // follow what was drawn before, frontend/js/25.js) and what the live updates put in.
          console.log(`screen ${name}: ${JSON.stringify(await page.evaluate(() => ({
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
            fonts: [...(document as any).fonts].filter((f: any) => f.status !== 'unloaded').map((f: any) => `${f.family} ${f.weight} ${f.status}`).join(';'),
            live: (window as any).__drivegoLive ?? [],
          })).catch(() => null))}`);
          throw e;
        }
      },
      async stateChange(name, before) {
        await app.settle();
        const after = await app.state();
        expect(formatDiff(stateDiff(before, after))).toMatchSnapshot(`${name}.state.json`);
      },
      async counts(name) {
        await app.settle();
        expect(formatDiff(stateCounts(await app.state()))).toMatchSnapshot(`${name}.counts.json`);
      },
    });
    if (steps.length && testInfo.status === testInfo.expectedStatus)
      expect(JSON.stringify(steps, null, 2) + '\n').toMatchSnapshot('flow.json');
  },
});

export { expect };
