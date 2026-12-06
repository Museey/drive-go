import { test, expect } from '../support/test';
import { legacyGolden } from '../support/legacy-golden';
import { hiddenPasswords, hqOwnData } from '../support/hq-own-data';
import type { Page } from '@playwright/test';
import { FIXTURE_LINE, licenceLine, settingsLicence } from '../support/licence';


// Replaces S118 in the new system (tests/intentional-changes.json; owner 2026-12-05 round 19, TEAM-CHANGES.md 5.15: HQ opens every menu on its own data; owner 2026-12-04 round 11, TEAM-CHANGES.md 5.7: the home lists show 5 rows a page (their page buttons are navigation landmarks); owner 2026-12-05 "ทำทาง ก"):
// HQ sees every menu (the legacy app showed HQ, 00 and 10 only): the first step checks the whole menu and is named so.
// the home page's lists have page buttons (navigation landmarks of their own), so the menu is read as nav#tabs. Every other step and expectation is S118's.
test.use({ dataset: 'franchise-trial' });

// Replaces S97 in the new system (tests/intentional-changes.json, decisions
// Q3 and A3): HQ works on its own data set, so HQ's screens show the chain's
// name, its own licence line and its own badges (tests/support/hq-own-data.ts)
// and the organisation settings under the HQ panel are HQ's own; the branch
// register shows ******** instead of passwords. Every step, data change,
// branch screen and the rest of every HQ screen are still S97's. Task 3.9 (finding 42, approved): the head
// mechanic has no "ดูยอดเงินและมูลค่าในหน้าแรก", so the home card of sales waiting for payment drops the amount.
const S97 = 'S97-what-each-franchise-role-sees.spec.ts';

async function signOut(page: Page) {
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
}

test('S549 ระบบใหม่ (S118 · HQ ใช้ระบบเต็ม): แต่ละบทบาทในเครือเห็นอะไร: HQ (ข้อมูลของ HQ เอง) พนักงานสาขา (SHB) และหัวหน้าสาขาที่ยังไม่มีข้อมูล', async ({ app, page }, testInfo) => {
  test.slow();
  const golden = legacyGolden(S97, { app, page, testInfo }, { numbers: [['HQ เห็นเฉพาะเมนู HQ, 00 และ 10', 'HQ เห็นทุกเมนู']] });
  await app.loginAsOwner();
  await expect(page.locator('nav#tabs')).toMatchAriaSnapshot(`
    - navigation:
      - /children: equal
      - button "◀ พับเมนู"
      - button /HQ ศูนย์กลางแฟรนไชส์/
      - button /00 Mr\\.DriveGo/
      - button /01 ลูกค้าสัมพันธ์/
      - button /P1 DriveGo ProX · Ecosystem/
      - button /02 ข้อมูลลูกค้า/
      - button /03 ใบเสนอราคา \\/ อนุมัติซ่อม/
      - button /04 ใบเสร็จรับเงิน \\/ ใบกำกับภาษี/
      - button /05 ข้อมูลผู้ขาย/
      - button /06 รายจ่าย \\/ ซื้อสินค้า/
      - button /07 รายการสินค้าคงคลัง/
      - button /08 บัญชี - การเงิน/
      - button /09 งานบุคคล/
      - button /P2 ห้องข้อมูลเทคนิค/
      - button /10 ตั้งค่าองค์กร/
      - button /11 ตั้งค่าเพิ่มเติม/
  `);
  await golden.step('HQ เห็นทุกเมนู');

  await page.getByRole('button', { name: /10 ตั้งค่าองค์กร/ }).click();
  await expect(page.getByRole('heading', { name: '🏬 สาขาแฟรนไชส์ — ส่วนนี้เห็นเฉพาะรหัส HQ' })).toBeVisible();
  // Below the HQ panel are HQ's own organisation settings (decision Q3; the test copy showed B001's).
  await expect(page.getByRole('heading', { name: 'ตั้งค่าองค์กร · ข้อมูลผู้ใช้งานที่แสดงบนหัวเอกสาร' })).toBeVisible();
  await golden.step('HQ เปิดเมนู 10 เห็นแผงสาขาแฟรนไชส์และการตั้งค่าองค์กร');
  await golden.screen('hq-settings', { mask: [...await hqOwnData(page), await hiddenPasswords(page.locator('.permbox').filter({ hasText: 'B001 · สาขาหลัก รังสิต' }).filter({ visible: true }), 2)] });

  await signOut(page);
  await app.login('staff001', '5678');
  await expect(page.locator('nav#tabs')).toMatchAriaSnapshot(`
    - navigation:
      - /children: equal
      - button "◀ พับเมนู"
      - button /00 Mr\\.DriveGo/
      - button /01 ลูกค้าสัมพันธ์/
      - button /02 ข้อมูลลูกค้า/
      - button /03 ใบเสนอราคา \\/ อนุมัติซ่อม/
      - button /04 ใบเสร็จรับเงิน \\/ ใบกำกับภาษี/
      - button /07 รายการสินค้าคงคลัง/
  `);
  await golden.step('หัวหน้าช่าง (SHB) ของ B001 เข้าระบบ เห็นเฉพาะเมนูตามสิทธิ');
  const waiting = page.locator('#pkgSfHome');
  await expect(waiting).toContainText('ค้างข้ามวัน');
  await expect(waiting).not.toContainText('฿');
  await golden.screen('staff001-home', { mask: [waiting] });

  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  const before = await app.state();
  await page.getByRole('button', { name: '⚡ เติมรายการอัตโนมัติจากเกณฑ์ Min-Max' }).click();
  await page.getByRole('button', { name: '📨 ส่งใบขอเบิกไป HQ' }).click();
  await expect(page.getByText('ยังไม่มีใบขอเบิก', { exact: false }).filter({ visible: true })).toBeVisible();
  await golden.step('หัวหน้าช่างส่งใบขอเบิกไม่ได้ เพราะไม่มีสิทธิจัดการสต๊อก');
  await golden.stateChange('staff-request-refused', before);

  await signOut(page);
  await app.login('b002', '1234');
  await expect(page.locator('nav#tabs')).toMatchAriaSnapshot(`
    - navigation:
      - /children: equal
      - button "◀ พับเมนู"
      - button /00 Mr\\.DriveGo/
      - button /01 ลูกค้าสัมพันธ์/
      - button /P1 DriveGo ProX · Ecosystem/
      - button /02 ข้อมูลลูกค้า/
      - button /03 ใบเสนอราคา \\/ อนุมัติซ่อม/
      - button /04 ใบเสร็จรับเงิน \\/ ใบกำกับภาษี/
      - button /05 ข้อมูลผู้ขาย/
      - button /06 รายจ่าย \\/ ซื้อสินค้า/
      - button /07 รายการสินค้าคงคลัง/
      - button /08 บัญชี - การเงิน/
      - button /09 งานบุคคล/
      - button /P2 ห้องข้อมูลเทคนิค/
      - button /10 ตั้งค่าองค์กร/
      - button /11 ตั้งค่าเพิ่มเติม/
  `);
  await golden.step('หัวหน้าสาขา B002 เข้าระบบ เห็นทุกเมนูยกเว้น HQ แต่ข้อมูลว่าง');
  // Task 3.15: the licence shown is the server's (tests/support/licence.ts), checked by its text and left out of the picture.
  await expect(licenceLine(page)).toHaveText(FIXTURE_LINE);   // one date for the chain (15.7); the legacy new branch had a year from today
  // The sale flow stays on (owner 2026-11-09, frontend/CHANGES.md 145): the new branch's home page has the card "รอชำระ (ใบตัดสต็อก)",
  // which the legacy screen did not; it is checked by its text and left out of the layout of the picture.
  await expect(waiting).toHaveText('รอชำระ (ใบตัดสต็อก)0ไม่มีใบตัดสต็อกที่รอชำระ');
  await golden.screen('b002-home', { mask: [licenceLine(page)], hide: [waiting] });

  await page.getByRole('button', { name: /10 ตั้งค่าองค์กร/ }).click();
  await expect(page.getByRole('heading', { name: '🟢 บัญชีเข้าระบบของพนักงาน (SHB) — สาขา B002 สาขาบางนา' })).toBeVisible();
  await expect(page.getByText('ยังไม่มีพนักงานในสาขา', { exact: false })).toBeVisible();
  await expect(page.getByText('สาขาแฟรนไชส์ — ส่วนนี้เห็นเฉพาะรหัส HQ')).toBeHidden();
  await golden.step('หัวหน้าสาขา B002 เปิดเมนู 10 เห็นเฉพาะแผงพนักงานของสาขาตัวเอง');
  await golden.screen('b002-settings', { mask: [licenceLine(page), ...await settingsLicence(page)] });
  golden.done();
});
