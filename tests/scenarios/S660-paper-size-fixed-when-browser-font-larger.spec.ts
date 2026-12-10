import { test, expect } from '../support/test';
import type { Locator, Page } from '@playwright/test';

// ก22 (owner 2026-12-08, docs/NOTES.md "2026-12-08 ก22 กระดาษกลับเป็นขนาดคงที่"): the screen follows the browser's font
// size (rem, CHANGES.md 193 / 199), the papers do not — a quotation's paper on screen and as printed is the same size
// whatever font size the user set in the browser. The user changes it in the browser's settings (here: the same
// setting, through the DevTools protocol), with the quotation window open.
// Measured: layout sizes (offsetWidth / offsetHeight, which a preview's scaling does not change) and computed sizes
// of the parts of the paper: the paper, its title, the document fields, a table head and cell, a label, a signature line.
const PARTS = ['', '.dochd .dtitle', '.dochd .dfields th', '.dochd .dfields td', 'table:not(.dfields) th', 'table:not(.dfields) td', '.lbl', '.sign .line'];
const measure = (sheet: Locator, withBox = true) => sheet.evaluate((sp, [parts, box]) => (parts as string[]).map(sel => {
  const el = (sel ? sp.querySelector(sel) : sp) as HTMLElement | null;
  if (!el) return [sel, null];
  const cs = getComputedStyle(el);
  return [sel, cs.fontSize, cs.lineHeight, sel ? cs.borderTopWidth : '', ...(box ? [cs.paddingLeft, cs.paddingTop, el.offsetWidth, el.offsetHeight] : [])];
}), [PARTS, withBox]);

async function browserFontSize(page: Page, px: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: px, fixed: Math.round(px * 13 / 16) } });   // (kept attached: detaching undoes it)
}

test('S660 ระบบใหม่: ขนาดตัวอักษรของเบราว์เซอร์ใหญ่ขึ้น หน้าจอใหญ่ตาม แต่กระดาษใบเสนอราคา (ตัวอย่างบนจอและที่พิมพ์) ขนาดเท่าเดิม', async ({ app, page }) => {
  await app.loginAsOwner();
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  await page.getByText('MA-QT261000001', { exact: true }).filter({ visible: true }).first().click();
  const sheet = page.locator('#qPrev .sheetpage').first();
  await expect(sheet).toContainText('MA-QT261000001');
  // the screen around the paper: the grey frame of the preview (.875rem) and the page's rem
  const frame = () => sheet.evaluate(sp => [getComputedStyle(document.documentElement).fontSize, getComputedStyle(sp.parentElement!).paddingTop]);
  expect(await frame()).toEqual(['16px', '14px']);
  const paper16 = await measure(sheet);
  expect(paper16.every(p => p[1] !== null), 'every measured part is on the paper').toBe(true);

  await browserFontSize(page, 20);
  // the screen follows the browser's font size ...
  await expect.poll(frame).toEqual(['20px', '17.5px']);
  // ... the paper on screen does not
  expect(await measure(sheet)).toEqual(paper16);

  // printed at the larger size: the same paper (the paper's own padding, width and border are the print stylesheet's)
  await page.getByRole('button', { name: 'พิมพ์ใบเสนอราคา (ต้นฉบับ + สำเนา)' }).click();
  await page.emulateMedia({ media: 'print' });
  const printed = page.locator('#printStage .sheetpage').first();
  await expect(printed).toContainText('MA-QT261000001');
  expect(await measure(printed, false)).toEqual(paper16.map(p => p.slice(0, 4)));
});
