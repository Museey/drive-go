import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';
import { legacyGolden, legacyStateChange } from '../support/legacy-golden';

// Replaces S385 in the new system (tests/intentional-changes.json): the payroll of task 3.7 (decisions R12, R13, F5, X2,
// as S165 replaces S40) and the payment vouchers of task 3.4 (decision R7-ข, as S146 replaces S43).
// - The payroll sheet has the 2026 social security (salary only, ceiling 17,500 / 875): 216,500 gross, 8,800 each side,
//   207,700 net, 17,600 to remit, checked by its text (S385's screenshot had the legacy figures).
// - "บันทึกจ่ายเงินเดือนงวดนี้" asks first and records the month owed ("ค้างจ่าย", 31/10/2569): MA-EX261000003 and
//   MA-EX261000004 as in S385 but unpaid, with a payroll period; the history row is paid or opened through its month
//   ("จ่าย", "เปิดงวด ต.ค. 2569") instead of "แก้ไข", so S385's step that opened it is left out.
// - Office supplies and the other expense, saved "จ่ายแล้ว", get payment vouchers MA-PV261000001 / 2 and their payment
//   date, paying is in the audit log, and their windows' titles name the voucher.
// Every other step and data change is S385's.
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
const closeWindow = (page: Page) => page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();
const saveWindow = (page: Page) => page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last().click();
const row = (page: Page, text: string) => page.getByRole('row').filter({ hasText: text }).filter({ visible: true })
  .filter({ has: page.getByRole('button', { name: 'แก้ไข' }) });

const S385 = 'S385-buy-menu-utilities-payroll-office-other.spec.ts';

test('S445 ระบบใหม่: บันทึกเงินเดือนเป็นค้างจ่าย บันทึกวัสดุสำนักงานและรายจ่ายอื่นที่จ่ายแล้วได้ใบสำคัญจ่าย เปิดรายการเดิมจากทุกหน้า และเลือกคลัง / สาขา', async ({ app, page }, testInfo) => {
  test.slow();
  const golden = legacyGolden(S385, { app, page, testInfo });
  await app.loginAsOwner();
  await page.getByRole('button', { name: '06 รายจ่าย / ซื้อสินค้า' }).click();

  // 2 · ค่าน้ำค่าไฟ: an entry opened with "แก้ไข", closed.
  await page.getByRole('tab', { name: '2 · ค่าน้ำค่าไฟ' }).click();
  await golden.step('หน้าค่าน้ำค่าไฟ');
  await row(page, 'ค่าทำบัญชีรายเดือน').getByRole('button', { name: 'แก้ไข' }).click();
  await expect(page.getByRole('heading', { name: 'แก้ไขค่าใช้จ่าย · MA-EX261000001' })).toBeVisible();
  await golden.step('เปิดค่าทำบัญชี MA-EX261000001 จากหน้าค่าน้ำค่าไฟ');
  await closeWindow(page);

  // The branch picker of the 06 pages: search, untick, tick all again.
  const picker = page.locator('details').filter({ visible: true }).first();
  await picker.locator('summary').click();
  await picker.getByPlaceholder('ค้นหาสาขา').fill('ไม่มีสาขานี้');
  await expect(picker.getByRole('checkbox')).toBeHidden();
  await golden.step('ค้นหาสาขาที่ไม่มี');
  await picker.getByPlaceholder('ค้นหาสาขา').fill('');
  // No branch ticked means every branch: tick the main branch, untick it, then "เลือกทั้งหมด".
  const main = picker.getByRole('checkbox', { name: 'สาขาหลัก MA' });
  await expect(main).not.toBeChecked();
  await main.check();
  await expect(picker.locator('summary')).toHaveText('สาขาหลัก');
  await expect(page.getByRole('row', { name: /^รวม 2 รายการ/ }).filter({ visible: true })).toBeVisible();
  await golden.step('ติ๊กสาขาหลัก');
  await main.uncheck();
  await expect(picker.locator('summary')).toHaveText('เลือกทั้งหมด');
  await golden.step('เอาติ๊กสาขาหลักออก');
  await picker.getByRole('button', { name: 'เลือกทั้งหมด' }).click();
  await expect(main).toBeChecked();
  await golden.step('กดเลือกทั้งหมด');

  // 4 · จ่ายเงินเดือน: the payroll sheet printed, the month recorded, its entry opened from the history.
  await page.getByRole('tab', { name: '4 · จ่ายเงินเดือน' }).click();
  await page.getByRole('button', { name: 'พิมพ์ใบจ่ายเงินเดือน' }).click();
  const sheet = page.locator('#printStage');
  await expect(sheet).toContainText('ใบจ่ายเงินเดือนพนักงาน');
  await expect(sheet).toContainText('ต.ค. 2569');
  await expect(sheet).toContainText('รวมนำส่งสำนักงานประกันสังคม');
  await golden.step('พิมพ์ใบจ่ายเงินเดือน ต.ค. 2569');
  // The sheet's figures follow the payroll of task 3.7 (S165): social security on salary only, ceiling 17,500 (875);
  // S382's screen had the legacy figures (ceiling 15,000, the fixed overtime and bonus), so it is checked by its text.
  const sheetRow = (code: string) => sheet.locator('tr').filter({ hasText: code });
  await expect(sheetRow('EMP001')).toContainText('25,000.00');
  await expect(sheetRow('EMP001')).toContainText('875.00');
  await expect(sheetRow('EMP001')).toContainText('24,125.00');
  await expect(sheetRow('EMP003')).toContainText('11,400.00');
  await expect(sheet.locator('tr').filter({ hasText: 'รวมทั้งสิ้น' })).toContainText('216,500.00');
  await expect(sheet.locator('tr').filter({ hasText: 'รวมทั้งสิ้น' })).toContainText('207,700.00');
  await expect(sheet.locator('tr').filter({ hasText: 'เงินสมทบประกันสังคมส่วนนายจ้าง' })).toContainText('8,800.00');
  await expect(sheet.locator('tr').filter({ hasText: 'รวมนำส่งสำนักงานประกันสังคม' })).toContainText('17,600.00');
  const before0 = (await app.state()).DB;
  // Recorded as owed on 31 Oct (S165): the legacy app recorded both expenses paid at once.
  await page.getByRole('button', { name: 'บันทึกจ่ายเงินเดือนงวดนี้' }).click();
  const rec = page.locator('div.panel').filter({ has: page.getByRole('heading', { name: 'บันทึกเงินเดือน งวด ต.ค. 2569', exact: true }) });
  await expect(rec.getByText('ลงค่าใช้จ่ายวันที่ 31/10/2569 (สิ้นงวด)', { exact: true })).toBeVisible();
  await rec.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(page.getByText('เงินเดือนค้างจ่าย', { exact: true })).toBeVisible();
  await app.settle();
  expect(await app.signature()).toEqual({ page: ['06 รายจ่าย / ซื้อสินค้า 0 ›', '4 · จ่ายเงินเดือน'], popups: [],
    messages: ['บันทึกเงินเดือน งวด ต.ค. 2569 แล้ว · เงินเดือน 216,500 + สมทบนายจ้าง 8,800 บาท · ค้างจ่าย'] });
  golden.skip('บันทึกจ่ายเงินเดือน ต.ค. 2569');
  const recorded = (await app.state()).DB;
  const period = recorded.payroll[0];
  expect(recorded.expenses.filter((x: any) => !before0.expenses.some((b: any) => b.id === x.id))).toEqual([
    expect.objectContaining({ no: 'MA-EX261000003', date: '2026-10-31', desc: 'จ่ายเงินเดือนและค่าล่วงเวลา งวด ต.ค. 2569', base: 216500, paid: false, payroll: period.id, payPart: 'pay' }),
    expect.objectContaining({ no: 'MA-EX261000004', date: '2026-10-31', desc: 'เงินสมทบประกันสังคมส่วนนายจ้าง งวด ต.ค. 2569', base: 8800, paid: false, payroll: period.id, payPart: 'sso' }),
  ]);
  expect(period).toMatchObject({ month: '2026-10', payNo: 'MA-EX261000003', ssoNo: 'MA-EX261000004', totals: { n: 11, gross: 216500, emp: 8800, er: 8800, net: 207700 } });
  expect(recorded.seq['MA-EX2610']).toBe(4);   /* as S385: the office supplies are MA-EX261000005 */
  // The payroll's expenses are paid or opened through their month, not edited (S165): the history row has "จ่าย" and
  // "เปิดงวด ต.ค. 2569" where S385 had "แก้ไข", whose window it opened.
  const payRow = page.getByRole('row').filter({ hasText: 'จ่ายเงินเดือนและค่าล่วงเวลา งวด ต.ค. 2569' }).filter({ visible: true });
  await expect(payRow).toContainText('MA-EX261000003');
  await expect(payRow.getByRole('button', { name: 'จ่าย', exact: true })).toBeVisible();
  await expect(payRow.getByRole('button', { name: 'เปิดงวด ต.ค. 2569', exact: true })).toBeVisible();
  await expect(payRow.getByRole('button', { name: 'แก้ไข' })).toHaveCount(0);
  golden.skip('เปิดรายการจ่ายเงินเดือนจากประวัติ');

  // An expense saved "จ่ายแล้ว" (the form's default) gets its payment voucher and payment date, and paying is in the
  // audit log (S146): S385's change with these.
  const paidWithVoucher = async (name: string, before: object, no: string, pv: string, amount: string, auditNo: string, seq: [number | null, number]) => {
    const legacy = JSON.parse(legacyStateChange(S385, name));
    const exp = legacy['DB.expenses'].added[0];
    expect(exp).toMatchObject({ no, paid: true, method: 'เงินโอน' });
    Object.assign(exp, { payDate: '2026-10-13', pvNo: pv });
    legacy['DB.audit'].added.push({ ...legacy['DB.audit'].added[0], id: `@DB.audit[${no}${auditNo}]`, act: 'pay',
      note: `จ่ายเงิน ${amount} บาท (เงินโอน) · ใบสำคัญจ่าย ${pv}` });
    await golden.stateChange(name, before, { 'DB.expenses': legacy['DB.expenses'], 'DB.audit': legacy['DB.audit'], 'DB.seq.MA-PV2610': seq });
  };
  // Its window's title names the voucher too (S146).
  const openedWithVoucher = async (label: string, pane: string, no: string, pv: string) => {
    await expect(page.getByRole('heading', { name: `แก้ไขค่าใช้จ่าย · ${no} · ใบสำคัญจ่าย ${pv}` })).toBeVisible();
    await app.settle();
    expect(await app.signature()).toEqual({ page: ['06 รายจ่าย / ซื้อสินค้า 0 ›', pane], popups: [`แก้ไขค่าใช้จ่าย · ${no} · ใบสำคัญจ่าย ${pv}`], messages: [] });
    golden.skip(label);
  };

  // 5 · อุปกรณ์สำนักงาน: paper and ink recorded, then opened again.
  await page.getByRole('tab', { name: '5 · อุปกรณ์สำนักงาน' }).click();
  await golden.step('หน้าอุปกรณ์สำนักงาน');
  await page.getByRole('button', { name: '+ วัสดุสำนักงาน' }).click();
  await golden.step('ฟอร์มบันทึกวัสดุสำนักงาน');
  await field(page, 'รายละเอียดค่าใช้จ่าย *').fill('กระดาษ A4 และหมึกพิมพ์');
  await field(page, 'มูลค่าก่อนภาษี (บาท) *').fill('1850');
  let before = await app.state();
  await saveWindow(page);
  await expect(row(page, 'กระดาษ A4 และหมึกพิมพ์')).toBeVisible();
  await golden.step('บันทึกวัสดุสำนักงานแล้ว');
  await paidWithVoucher('save-office', before, 'MA-EX261000005', 'MA-PV261000001', '1,979.50', '#52', [null, 1]);
  await row(page, 'กระดาษ A4 และหมึกพิมพ์').getByRole('button', { name: 'แก้ไข' }).click();
  await openedWithVoucher('เปิดวัสดุสำนักงานที่บันทึก', '5 · อุปกรณ์สำนักงาน', 'MA-EX261000005', 'MA-PV261000001');
  await closeWindow(page);

  // 6 · บันทึกรายจ่าย: a car park rent recorded, then opened again.
  await page.getByRole('tab', { name: '6 · บันทึกรายจ่าย' }).click();
  await page.getByRole('button', { name: '+ บันทึกรายจ่าย' }).click();
  await golden.step('ฟอร์มบันทึกรายจ่ายอื่น');
  await page.getByLabel('หมวดค่าใช้จ่าย *').filter({ visible: true }).selectOption('ค่าเช่าสถานที่');
  await field(page, 'รายละเอียดค่าใช้จ่าย *').fill('ค่าเช่าที่จอดรถลูกค้า');
  await field(page, 'มูลค่าก่อนภาษี (บาท) *').fill('3000');
  before = await app.state();
  await saveWindow(page);
  await expect(row(page, 'ค่าเช่าที่จอดรถลูกค้า')).toBeVisible();
  await golden.step('บันทึกรายจ่ายอื่นแล้ว');
  await paidWithVoucher('save-other', before, 'MA-EX261000006', 'MA-PV261000002', '3,210.00', '#54', [1, 2]);
  await row(page, 'ค่าเช่าที่จอดรถลูกค้า').getByRole('button', { name: 'แก้ไข' }).click();
  await openedWithVoucher('เปิดรายจ่ายอื่นที่บันทึก', '6 · อื่น ๆ', 'MA-EX261000006', 'MA-PV261000002');
  await closeWindow(page);
  golden.done();
});
