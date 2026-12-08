import { test, expect } from '../support/test';
import { auditNote, confirmWithWord } from '../support/whole-data';

// Replaces S76 in the new system (tests/intentional-changes.json, task 3.2,
// decisions A7, F1): the shop's 8 document counters stay through the wipe and
// the 36 months of test data (whose own counters are kept as they come), so
// there are 3,266 counters where S76 had 3,258. Wiping and loading the test data
// ask for the shop's name, keep a copy of the data first and are written in
// the audit log (F1); the test data starts its own audit log, so the loading is its last entry.
// Its own goldens are recorded from the new system (owner 2026-12-08, docs/NOTES.md).

test('S133 ระบบใหม่: ล้างข้อมูลแล้วโหลดข้อมูลทดสอบ 36 เดือน ตัวนับเลขที่เดิมของร้านยังอยู่', async ({ app, page, golden }) => {
  test.slow();
  await app.loginAsOwner();
  await golden.step('หน้าแรก');
  const start = (await app.state()).DB, counters = start.seq;

  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  await page.getByRole('button', { name: 'ล้างข้อมูลทั้งหมด' }).click();
  await confirmWithWord(page, 'ล้างข้อมูล');
  await expect(page.getByText('ล้างข้อมูลทั้งหมดออกจากระบบ?', { exact: true })).toBeHidden();
  await golden.step('เมนู 10 ล้างข้อมูลทั้งหมด');

  await page.getByRole('button', { name: 'โหลดข้อมูลทดสอบ 36 เดือน' }).click();
  await confirmWithWord(page, 'โหลดข้อมูล');
  await expect(page.getByRole('button', { name: 'ดูรายงานลูกหนี้' })).toBeVisible();
  await golden.step('กดโหลดข้อมูลทดสอบ 36 เดือน');
  // The sale flow stays on (owner 2026-11-09, S440): the wiped / loaded data gets the switch DB.pkgSaleFlow.
  await golden.counts('after-36-months');
  const data = (await app.state()).DB, seq = data.seq;
  expect(data.audit.at(-1)).toMatchObject({ kind: 'data', act: 'demo', note: auditNote('โหลดข้อมูลทดสอบ 36 เดือน') });
  for (const [base, last] of Object.entries(counters)) expect(seq[base], base).toBeGreaterThanOrEqual(last as number);
  // The sale flow stays on (owner 2026-11-09, frontend/CHANGES.md 145): the home page has the card "รอชำระ (ใบตัดสต็อก)",
  // which the legacy screen did not.
  const waiting = page.locator('#pkgSfHome');
  await expect(waiting).toHaveText('รอชำระ (ใบตัดสต็อก)0ไม่มีใบตัดสต็อกที่รอชำระ');
  await golden.screen('home-36-months');
});
