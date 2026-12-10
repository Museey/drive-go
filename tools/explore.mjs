// Helper for writing scenarios: opens a shop of its own in the new system (as a test does: a build of server/, a
// throwaway database, the fixture's data; NO_BUILD=1 uses the last build), signs in as the owner,
// runs a few Playwright actions, then prints what the user would see
// (page, pop-ups, messages), the visible buttons and inputs of the top-most
// pop-up (or the page), and saves a screenshot.
//
//   node tools/explore.mjs <name> "<actions>" [dataset]
//   node tools/explore.mjs pay "await page.getByRole('button', { name: 'ดูใบตัดสต็อกที่รอชำระ' }).click();"
//
// <actions> is the body of an async function with `page` and `app` in scope.
// Screenshot: .explore/<name>.png (not cleared by test runs).
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { CONTEXT_OPTIONS, LAUNCH_OPTIONS, FIXED_NOW, LEGACY_ORIGIN, TEST_SEED } from '../tests/support/config.mjs';
import { prepareContext, restoreLocalStorage } from '../tests/support/browser.mjs';
import { legacyApp, messageRecorderInitScript } from '../tests/support/legacy-app.mjs';
import startNewSystem from '../tests/support/new-system-setup.mjs';
import { openTestShop } from '../tests/support/new-shop.mjs';

const [name = 'explore', actions = '', dataset = 'biz-trial'] = process.argv.slice(2);
const stop = await startNewSystem();
const browser = await chromium.launch(LAUNCH_OPTIONS);
let failed = false;
try {
  const shop = await openTestShop(dataset);
  const context = await browser.newContext(CONTEXT_OPTIONS);
  await prepareContext(context, { seed: TEST_SEED, now: FIXED_NOW });
  await context.addInitScript(messageRecorderInitScript);
  // as a test's shop (tests/support/test.ts): the central table of technical specifications reads empty
  await context.route('**/api/techspec', r => r.request().method() === 'GET' ? r.fulfill({ json: { rows: [] } }) : r.fallback());
  const page = await context.newPage();
  const app = legacyApp(page, { dataset, url: `${LEGACY_ORIGIN}/${shop.code}/`, restore: restoreLocalStorage });
  await app.loginAsOwner();
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  await new AsyncFunction('page', 'app', actions)(page, app);
  await app.settle();
  mkdirSync('.explore', { recursive: true });
  await page.screenshot({ path: `.explore/${name}.png` });
  console.log('signature', JSON.stringify(await app.signature()));
  const info = await page.evaluate(() => {
    const vis = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const t = el => el.textContent.replace(/\s+/g, ' ').trim();
    // The pop-up actually on top: the one under the middle of the screen.
    const POP = '[id^="m"].on, aside[id^="m"], [role="dialog"]';
    const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    const tops = [...document.querySelectorAll(POP)].filter(m => (m.getAttribute('role') === 'dialog' || /^m[A-Z]/.test(m.id)) && vis(m));
    const scope = (hit && hit.closest(POP)) || tops.pop() || document.querySelector('.view.on') || document.body;
    const buttons = [...scope.querySelectorAll('button, a.btn, [onclick]')].filter(vis)
      .map(b => `${t(b).slice(0, 60)}${b.getAttribute('onclick') ? '   {' + b.getAttribute('onclick').slice(0, 70) + '}' : ''}`);
    const inputs = [...scope.querySelectorAll('input, select, textarea')].filter(vis).map(i => {
      const lab = i.id && document.querySelector(`label[for="${i.id}"]`);
      return `${i.tagName.toLowerCase()}[${i.type || ''}] ${lab ? 'label="' + t(lab) + '" ' : ''}${i.placeholder ? 'placeholder="' + i.placeholder + '" ' : ''}value="${String(i.value).slice(0, 30)}"`;
    });
    return { scope: scope.id, buttons: [...new Set(buttons)].slice(0, 120), inputs: inputs.slice(0, 60) };
  });
  console.log(`scope #${info.scope}\n--- buttons\n${info.buttons.join('\n')}\n--- inputs\n${info.inputs.join('\n')}`);
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  await browser.close();
  await stop();
}
process.exit(failed ? 1 : 0);   // (the database connections of new-shop.mjs would keep the process open)
