import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';
import { LEGACY_ORIGIN } from '../support/config.mjs';
import { legacyApp } from '../support/legacy-app.mjs';
import { openRealTestShop, setOwnPassword } from '../support/new-shop.mjs';

// Problem from use (owner's video 2026-12-12, docs/INCIDENTS.md): in a new real franchise chain, after HQ added its
// first branch, every reopen showed "โหลดข้อมูลใหม่" and went back to the sign-in page, again and again. On opening,
// the program reads the plain key garage.v22 (none on the server) before signing in; a save begun then finished after
// HQ's data was in and wrote that empty start-up data to garage.v22, which the server keeps with HQ's own rows: every
// row conflicted (409). Fixed in frontend/js/03.js (CHANGES 231). Here: HQ reopens twice with no reload message and
// no save refused.
async function answerPrompt(page: Page, value: string, button: string) {
  const ok = page.getByRole('button', { name: button, exact: true }).filter({ visible: true });
  await ok.waitFor();
  await page.locator('input:focus').waitFor();
  await page.keyboard.type(value);
  await ok.click();
}

test('S671 ระบบใหม่: เครือแฟรนไชส์ใหม่ HQ เพิ่มสาขาแรกแล้วเปิดโปรแกรมใหม่ เข้าระบบได้ ไม่ขึ้นโหลดข้อมูลใหม่วนซ้ำ', async ({ page }) => {
  test.slow();
  const refused: string[] = [];
  page.on('response', r => { if (r.status() === 409 && r.url().includes('/api/')) refused.push(r.url()); });
  const chain = await openRealTestShop({ pkg: 'franchise', name: 'เครือ EV ทดลอง', owner: 'วิภา ใจงาม' });
  const real = legacyApp(page, { dataset: 'franchise-trial', url: `${LEGACY_ORIGIN}/${chain.code}/`, restore: async () => {} });
  await real.open();
  await real.login(chain.user, chain.password);
  const password = await setOwnPassword(page);
  await page.getByRole('button', { name: '🏬 สาขา · รหัสผู้ใช้ · สิทธิ' }).click();
  await page.getByRole('button', { name: '+ เพิ่มสาขาใหม่ + ออกรหัส HB อัตโนมัติ' }).click();
  await answerPrompt(page, 'สาขาหลัก', 'สร้างสาขา + ออกรหัส');
  await expect(page.getByText(/^สร้าง B001 · สาขาหลัก แล้ว/)).toBeVisible();
  await real.settle();

  const reload = page.getByText('โหลดข้อมูลใหม่').filter({ visible: true });
  for (const round of [1, 2]) {
    await page.reload();
    // The session is kept: the program opens HQ again by itself, or (after the reload message) asks to sign in.
    await page.waitForFunction(() => document.documentElement.classList.contains('pkg-open')
      || !!document.querySelector('#drivego-studio [type="submit"]:not([disabled])'));
    if (!await page.evaluate(() => document.documentElement.classList.contains('pkg-open'))) await real.login('hq', password);
    await expect(page.getByRole('button', { name: '🏬 สาขา · รหัสผู้ใช้ · สิทธิ' })).toBeVisible();
    await real.settle();
    await page.waitForTimeout(3000);   // the loop's message came a moment after signing in
    await expect(reload, `round ${round}`).toHaveCount(0);
  }
  expect(refused).toEqual([]);
});
