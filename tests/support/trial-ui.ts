// TRIAL ONLY (branch claude/zen-goodall-3gbggz, 2026-12-01): the team's 5 UI blocks (frontend/index.html, end) move the
// left sub-menus into tabs at the top of each page, split 07 and 03 into in-page tabs, and replace the product search
// boxes of 03 / 04 / 06 with a blank line on an A4 "paper". The scenarios were written for the old screens; this file
// lets them run unchanged so that what is left over is what the blocks really change. Not for the main branch.
//
//   1. old name → new place: a sub-menu button "└ 4.6 ใบกำกับภาษี" is now the tab "4.6 ใบกำกับภาษี" in the page's top
//      bar (.dgtabs.l1); the product search boxes are the blank line "เพิ่มรายการ"; a picked product "BR-001 · …" is an
//      option of the blank line's list; "+ เพิ่มบรรทัดค่าแรง / ค่าบริการ" is "+ ค่าแรง / ค่าบริการ" under the paper.
//   2. a target in a tab that is not open (07: list / summary / add, 03: new / search): as a user would, the in-page
//      tabs are tried one by one until it shows (then the action goes on), else the tab that was open is put back.
import type { Locator, Page } from '@playwright/test';

export const TRIAL_UI = (process.env.TARGET || 'legacy') === 'new';

const NAV = '.dgtabs.l1';
const GHOST = '.dg-ghost input';
const strip = (n: unknown) => (typeof n === 'string' ? n.replace(/^└\s*/, '') : n);

type RoleOpts = Parameters<Page['getByRole']>[1];

export function adaptPage(page: Page) {
  if (!TRIAL_UI || (page as any).__trialUi) return;
  (page as any).__trialUi = true;
  const role = page.getByRole.bind(page), label = page.getByLabel.bind(page),
    holder = page.getByPlaceholder.bind(page), text = page.getByText.bind(page);
  const ghost = () => page.locator(GHOST);
  page.getByRole = ((r: Parameters<Page['getByRole']>[0], o?: RoleOpts) => {
    const own = role(r, o);
    if (r === 'button' && o?.name !== undefined) {
      const tab = page.locator(NAV).getByRole('tab', { ...o, name: strip(o.name) as any });
      if (o.name === '+ เพิ่มบรรทัดค่าแรง / ค่าบริการ') return own.or(role('button', { name: '+ ค่าแรง / ค่าบริการ' })).or(tab);
      return own.or(tab);
    }
    if (r === 'combobox' && o?.name === 'ค้นหาสินค้าเร็ว') return own.or(ghost());
    return own;
  }) as Page['getByRole'];
  page.getByLabel = ((t: any, o?: any) => {
    const own = label(t, o);
    return t === 'ค้นหาสินค้าเร็ว' ? own.or(ghost()) : own;
  }) as Page['getByLabel'];
  page.getByPlaceholder = ((t: any, o?: any) => {
    const own = holder(t, o);
    if (t === 'ค้นหาสินค้า — พิมพ์ชื่อ / รหัส / OEM / แบรนด์ แล้วเลือก') return own.or(ghost());
    if (t === 'ค้นหา รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์') return own.or(holder('พิมพ์คำค้น: รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์'));
    return own;
  }) as Page['getByPlaceholder'];
  page.getByText = ((t: any, o?: any) => {
    const own = text(t, o);
    const m = typeof t === 'string' && /^([A-Z]{2,}-\d+) · /.exec(t);   // a product picked from the old search list
    return m ? own.or(page.locator('.dg-acdd [role=option]').filter({ hasText: m[1] })) : own;
  }) as Page['getByText'];
}

// 2. hunting the in-page tabs (07 / 03 and any other DGTabs bar) for a target that is in a tab not open.
async function reveal(loc: Locator) {
  const page = loc.page();
  if (!(page as any).__trialUi) return;
  const one = loc.first();
  try { await one.waitFor({ state: 'visible', timeout: 2500 }); return; } catch { /* hunt */ }
  const bars = page.locator('.dgtabs:not(.l1)').filter({ visible: true });
  const was = await bars.locator('button[role=tab].on').elementHandles();
  const tabs = await bars.locator('button[role=tab]:not(.on)').elementHandles();
  for (const t of tabs) {
    try { await t.click({ timeout: 1000 }); } catch { continue; }
    if (await one.isVisible()) return;
  }
  for (const t of was) { try { await t.click({ timeout: 1000 }); } catch { /* gone */ } }
}

let patched = false;
export function adaptLocators(page: Page) {
  if (!TRIAL_UI || patched) return;
  patched = true;
  const proto = Object.getPrototypeOf(page.locator('body'));
  // expect(locator).toBeVisible / toHaveText / toContainText / toHaveValue: also looked for in the in-page tabs
  // (not toBeHidden and the like: those must not open a tab to find it)
  const exp = proto._expect;
  proto._expect = async function (this: Locator, expression: string, options: any) {
    if (!options?.isNot && /^to\.(be\.visible|have\.text|contain\.text|have\.value)$/.test(expression)) await reveal(this);
    return exp.call(this, expression, options);
  };
  for (const name of ['click', 'dblclick', 'fill', 'check', 'uncheck', 'selectOption', 'press', 'pressSequentially', 'setInputFiles', 'scrollIntoViewIfNeeded']) {
    const orig = proto[name];
    if (typeof orig !== 'function') continue;
    proto[name] = async function (this: Locator, ...args: unknown[]) {
      await reveal(this);
      return orig.apply(this, args);
    };
  }
}

(globalThis as any).__trialAdapt = (page: Page) => { adaptPage(page); adaptLocators(page); };
