// For scenarios that replace a legacy one in the new system
// (tests/intentional-changes.json): the steps that did not change must still
// match the replaced scenario's goldens, which were recorded from the legacy
// app. These helpers read those goldens; nothing here records or changes them.
import { screenDiag } from './screen-diag';
import { readFileSync } from 'node:fs';
import type { Locator, Page, TestInfo } from '@playwright/test';
// The image comparator behind toHaveScreenshot, and its PNG codec.
import { getComparator } from 'playwright-core/lib/utils';
import { PNG } from 'playwright-core/lib/utilsBundle';
import { expect } from './test';
import { formatDiff, stateCounts, stateDiff } from './state-diff.mjs';

const compare = getComparator('image/png');
const golden = (scenario: string, file: string) => new URL(`../golden/${scenario}/${file}`, import.meta.url);

type App = { settle(): Promise<void>; signature(): Promise<object>; layoutStable(): Promise<void>; screenshotStyle: string };

// Document numbers the new system gives on purpose where the legacy app gave
// others ([legacy number, new number], task 3.2): swapped into the replaced
// scenario's step labels, messages and data changes before comparing.
export type Numbers = [string, string][];
const swap = (text: string, numbers: Numbers) => numbers.reduce((t, [from, to]) => t.split(from).join(to), text);

// Walks the replaced scenario's flow.json step by step.
export function legacySteps(scenario: string, app: App, numbers: Numbers = []) {
  const flow: { step: string }[] = JSON.parse(swap(readFileSync(golden(scenario, 'flow.json'), 'utf8'), numbers));
  let i = 0;
  return {
    // The next legacy step must have this label and look the same.
    async same(label: string) {
      await app.settle();
      const legacy = flow[i++];
      expect(legacy?.step, `step ${i} of ${scenario}`).toBe(label);
      expect({ step: label, ...(await app.signature()) }).toEqual(legacy);
    },
    // A legacy step this scenario leaves out on purpose (its reason is in the scenario).
    skip(label: string) {
      expect(flow[i++]?.step).toBe(label);
    },
    done() { expect(i, `all steps of ${scenario}`).toBe(flow.length); },
  };
}

// Counts in the order stateCounts() writes them (store, then key), so a count the new system adds on purpose
// (`more`) sits where it would be taken.
export function inCountsOrder(counts: Record<string, unknown>): Record<string, unknown> {
  const split = (k: string) => { const i = k.indexOf('.'); return i < 0 ? [k, ''] : [k.slice(0, i), k.slice(i + 1)]; };
  const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => {
    const [sa, ka] = split(a), [sb, kb] = split(b);
    return cmp(sa, sb) || cmp(ka, kb);
  }));
}

// The screen must be the replaced scenario's screenshot, pixel for pixel:
// taken and compared the way golden.screen() (toHaveScreenshot with
// maxDiffPixels 0) does it, against the legacy PNG.
// `mask`: elements that show what was changed on purpose (the scenario checks
// their content itself); their boxes are painted over in both images, so
// everything around them must still match.
// `hide`: elements the new system adds on purpose that take a place of their own
// (e.g. a card in a grid, which moves the cards after it); the scenario checks
// them itself. They are left out of the layout (display: none) while the screen
// is taken, so everything else must be where the legacy screen has it, then shown again.
export async function sameScreen(page: Page, app: App, testInfo: TestInfo, scenario: string, name: string,
  { mask = [], hide = [] }: { mask?: Locator[]; hide?: Locator[] } = {}) {
  await app.settle();
  if (process.env.SKIP_SCREENS) return; // as golden.screen() (tests/support/test.ts)
  const hidden = (await Promise.all(hide.map(l => l.all()))).flat();
  if (hide.length) expect(hidden.length, `hidden elements of ${name}`).toBeGreaterThan(0);
  const before = await Promise.all(hidden.map(el => el.evaluate((e: HTMLElement) => {
    const was = [e.style.getPropertyValue('display'), e.style.getPropertyPriority('display')];
    e.style.setProperty('display', 'none', 'important');
    return was;
  })));
  try {
    await screenAsLegacy(page, app, testInfo, scenario, name, mask);
  } finally {
    await Promise.all(hidden.map((el, i) => el.evaluate((e: HTMLElement, [value, priority]) => {
      if (value) e.style.setProperty('display', value, priority); else e.style.removeProperty('display');
    }, before[i])));
  }
}

async function screenAsLegacy(page: Page, app: App, testInfo: TestInfo, scenario: string, name: string, mask: Locator[]) {
  await page.mouse.move(0, 0);
  await app.layoutStable();
  // Every masked locator must show at least one element, read again at each try: the page may be drawing the
  // list again at that moment (a queue that polls), and a box missed then left its element unmasked for every retry
  // (S130 queue-after-accept, INCIDENTS 2026-12-02).
  type Box = { x: number; y: number; width: number; height: number };
  const maskBoxes = async (): Promise<Box[] | null> => {
    const boxes: Box[] = [];
    for (const l of mask) {
      let n = 0;
      for (const el of await l.all()) {
        // Widened a little: a badge may stick out of the element it belongs to.
        const b = await el.boundingBox().catch(() => null);
        if (b) { boxes.push({ x: b.x - 3, y: b.y - 3, width: b.width + 6, height: b.height + 6 }); n++; }
      }
      if (!n) return null;
    }
    return boxes;
  };
  const golden_ = readFileSync(golden(scenario, `${name}.png`));
  const differs = (b: Buffer, boxes: Box[]) => compare(b, paint(golden_, boxes), { maxDiffPixels: 0 });
  // Like toHaveScreenshot: retry until the expect timeout.
  const until = Date.now() + 15_000;
  let actual: Buffer | null = null, result: ReturnType<typeof compare> = null, boxes: Box[] | null = null;
  for (let first = true; first || ((!boxes || result) && Date.now() < until); first = false) {
    if (!first) await page.waitForTimeout(250);
    boxes = await maskBoxes();
    if (!boxes) continue;
    const shot = await page.screenshot({ animations: 'disabled', caret: 'hide', scale: 'css', style: app.screenshotStyle });
    // the boxes must still be where they were read: the same ones after the shot
    const after = await maskBoxes();
    if (JSON.stringify(after) !== JSON.stringify(boxes)) { boxes = null; continue; }
    actual = paint(shot, boxes); result = differs(actual, boxes);
  }
  expect(boxes, `every masked element of ${name} is on the screen`).not.toBeNull();
  if (result) {
    console.log(`screen ${name} (${scenario}): ${JSON.stringify(await screenDiag(page))}`);
    await testInfo.attach(`${name}-actual.png`, { body: actual!, contentType: 'image/png' });
    if (result.diff) await testInfo.attach(`${name}-diff.png`, { body: result.diff, contentType: 'image/png' });
  }
  expect(result?.errorMessage ?? null, `screen ${name} is ${scenario}'s ${name}.png`).toBeNull();
}

// Fills each box (CSS pixels, widened to whole pixels) with one colour.
function paint(png: Buffer, boxes: { x: number; y: number; width: number; height: number }[]): Buffer {
  if (!boxes.length) return png;
  const img = PNG.sync.read(png);
  for (const b of boxes) {
    const x1 = Math.min(img.width, Math.ceil(b.x + b.width)), y1 = Math.min(img.height, Math.ceil(b.y + b.height));
    for (let y = Math.max(0, Math.floor(b.y)); y < y1; y++)
      for (let x = Math.max(0, Math.floor(b.x)); x < x1; x++) img.data.set([255, 0, 255, 255], (y * img.width + x) * 4);
  }
  return PNG.sync.write(img);
}

// What an action changed in the data must be what the replaced scenario's
// golden says (the same referee as golden.stateChange()).
export function legacyStateChange(scenario: string, name: string, numbers: Numbers = []): string {
  return swap(readFileSync(golden(scenario, `${name}-state.json`), 'utf8'), numbers);
}

// 2026-12-07 (owner's answer ก29, docs/NOTES.md): a customer another screen adds to the register (a booking accepted, a
// symptom report quoted) has its customer code from the moment it is created, where the legacy app left it without one.
// The legacy data change with that on top: the customers named get their code, and what points at them is labelled by
// the code (state-diff labels a customer by its code when it has one). Given to stateChange() as `more`.
export function withCustomerCodes(change: string, codes: Record<string, string>): Record<string, any> {
  for (const [name, code] of Object.entries(codes)) change = change.split(`"@DB.cust[${name}]"`).join(`"@DB.cust[${code}]"`);
  const out = JSON.parse(change);
  for (const c of out['DB.cust']?.added || []) if (codes[c.name]) c.code = codes[c.name];
  return out;
}

// The replaced scenario's goldens used the way the golden fixture is used:
// every step, screen and data change must be the legacy one (a screen may
// leave out what the new scenario checks itself, see sameScreen's mask).
// numbers: see Numbers above; a data change may then also have `more`
// changes the new system makes on purpose (a counter the legacy app did not move).
export function legacyGolden(scenario: string, { app, page, testInfo }: { app: App & { state(): Promise<object> }; page: Page; testInfo: TestInfo },
  { numbers = [] }: { numbers?: Numbers } = {}) {
  const steps = legacySteps(scenario, app, numbers);
  return {
    step: steps.same,
    skip: steps.skip,
    done: steps.done,
    screen: (name: string, opts?: { mask?: Locator[]; hide?: Locator[] }) => sameScreen(page, app, testInfo, scenario, name, opts),
    // Record counts after an action that replaces the whole data set, as
    // golden.counts() takes them; `more`: counts the new system has on purpose.
    async counts(name: string, more: Record<string, unknown> = {}) {
      await app.settle();
      const expected = inCountsOrder({ ...JSON.parse(readFileSync(golden(scenario, `${name}-counts.json`), 'utf8')), ...more });
      expect(formatDiff(stateCounts(await app.state())), `record counts ${name}`).toBe(formatDiff(expected));
    },
    async stateChange(name: string, before: object, more: Record<string, unknown> = {}) {
      await app.settle();
      const actual = formatDiff(stateDiff(before, await app.state())), expected = legacyStateChange(scenario, name, numbers);
      if (!Object.keys(more).length) expect(actual, `data change ${name}`).toBe(expected);
      else expect(JSON.parse(actual), `data change ${name}`).toEqual({ ...JSON.parse(expected), ...more });
    },
  };
}
