// Screen blocks 01 and 02 (owner 2026-12-02, frontend/CHANGES.md 187) on a phone (390 × 844) and a tablet (820 × 1180):
// the page's tabs show (short labels on a narrow screen), the A4 paper of a quotation can be used (the blank line picks
// a product, a new line can be typed) and the page itself never scrolls sideways (the paper scrolls inside its box).
import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';
import { uiName } from '../support/approved-renames.mjs';

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

for (const [label, size, narrow] of [['มือถือ', { width: 390, height: 844 }, true], ['แท็บเล็ต', { width: 820, height: 1180 }, false]] as const) {
  test(`S494 แท็บและกระดาษ A4 บนจอ${label}: แท็บเห็นครบ เลือกสินค้าจากบรรทัดว่างได้ หน้าไม่เลื่อนออกข้าง`, async ({ app, page }) => {
    await app.loginAsOwner();
    await page.setViewportSize(size);
    await page.waitForTimeout(300);
    // a phone opens the side menu with ☰ first
    const menu = async (name: RegExp) => {
      if (narrow) await page.getByRole('button', { name: '☰' }).click();
      await page.getByRole('button', { name }).click();
    };

    // 07: the register's own tabs; a narrow screen shows the short labels
    await menu(uiName(/^07 สต๊อกอะไหล่/));
    const stockTabs = narrow ? ['+ เพิ่ม', 'รายการ', 'สรุป', 'ตาราง'] : ['+ เพิ่มสินค้า', 'รายการสินค้าและรายงาน', 'สรุปจำนวนและมูลค่า', 'แก้ไขแบบตาราง'];
    for (const name of stockTabs) await expect(page.getByRole('tab', { name, exact: true })).toBeVisible();
    await page.getByRole('tab', { name: stockTabs[3], exact: true }).click();
    await expect(page.getByPlaceholder('ค้นหา รหัส / OEM / ชื่อ / แบรนด์ / หมวด')).toBeVisible();
    expect(await noSideScroll(page), '07 does not scroll sideways').toBe(true);

    // 04: the sub-menus are the tabs at the top of the page
    await menu(/^04 ใบเสร็จรับเงิน/);
    await expect(page.getByRole('tab', { name: '4.6 ใบกำกับภาษี' })).toBeVisible();
    await page.getByRole('tab', { name: '4.6 ใบกำกับภาษี' }).click();
    await expect(page.getByRole('tab', { name: '4.6 ใบกำกับภาษี' })).toHaveAttribute('aria-selected', 'true');
    expect(await noSideScroll(page), '04 does not scroll sideways').toBe(true);

    // a phone: a menu with sub-menus, then ☰ at once: the side menu opens (it is not closed again by a delayed close)
    if (narrow) {
      await page.getByRole('button', { name: '☰' }).click();
      await page.getByRole('button', { name: uiName(/^07 สต๊อกอะไหล่/) }).click();
      await page.getByRole('button', { name: '☰' }).click();
      await page.waitForTimeout(300);
      await expect(page.getByRole('button', { name: /^03 ใบเสนอราคา/ })).toBeInViewport();
      await page.mouse.click(380, 600);   // tap the dimmed page beside it: closed again for what follows (as S303)
      await expect(page.getByRole('button', { name: /^03 ใบเสนอราคา/ })).not.toBeInViewport();
    }

    // 03: a new quotation on the paper
    await menu(/^03 ใบเสนอราคา/);
    await page.getByRole('tab', { name: narrow ? '+ สร้างใหม่' : '+ สร้างใบเสนอราคาใหม่', exact: true }).click();
    await page.getByRole('button', { name: '+ สร้างใบเสนอราคาใหม่' }).filter({ visible: true }).click();
    const blank = page.getByRole('textbox', { name: 'เพิ่มรายการ' }).filter({ visible: true });
    await blank.scrollIntoViewIfNeeded();
    await blank.fill('BR-001');
    await page.getByRole('option', { name: /^BR-001(?!\d)/ }).click();
    // one line on the paper, its code box holds BR-001 (rows of the printed copy below the form also say BR-001)
    const codes = page.getByRole('combobox', { name: 'พิมพ์รหัส' }).filter({ visible: true });
    await expect(codes).toHaveCount(1);
    await expect(codes).toHaveValue('BR-001');
    await blank.fill('ของทดลองจอเล็ก');
    await blank.press('Tab');
    await expect(page.getByText('ยังไม่มีในสต๊อก — บันทึกเข้าสต๊อกด้วยไหม?').filter({ visible: true })).toBeVisible();
    expect(await noSideScroll(page), 'the quotation does not scroll sideways').toBe(true);
  });
}
