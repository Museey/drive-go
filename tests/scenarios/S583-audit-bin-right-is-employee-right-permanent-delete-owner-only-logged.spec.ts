import { test, expect } from '../support/test';
import { secondDevice, heard } from '../support/live';
import { storageApi } from '../support/storage-api';
import { changesOf } from '../support/change-log';

test.use({ actionTimeout: 20_000 });

// New behaviour (check of the outside team's work, docs/TEAM-RETURN-2026-12-06.md ก9, 2026-12-07): who may open
// "เมนูตรวจสอบและถังขยะ" is a right in the employee's own record (perms.doc.dgAudit, which only the owner may change
// on the server), not a list every employee could write. An employee with it sees the bin and the summary, without
// "ลบถาวร": erasing for good is the owner's, on the screens and on the server, and what the owner erases stays in the
// server's change log with its value before. What another device deleted is in the bin once, under the name of the
// person who deleted it.
test('S583 ระบบใหม่: สิทธิ์เข้าเมนูตรวจสอบและถังขยะเป็นสิทธิ์ของพนักงาน พนักงานที่ได้สิทธิ์ไม่มีปุ่มลบถาวรและลบผ่าน API ไม่ได้ เจ้าของลบถาวรแล้วมีบันทึกที่ server ผู้ลบถูกต้องเมื่อเครื่องอื่นลบ', async ({ app, page, browser }) => {
  test.slow();
  await app.loginAsOwner();
  const confirmDelete = (question: string) => page.locator('div').filter({ hasText: question })
    .filter({ has: page.getByRole('button', { name: 'ไม่ลบ' }) }).last().getByRole('button', { name: 'ลบ', exact: true });

  // The owner deletes an expense: it goes to the bin under the owner's name.
  await page.getByRole('button', { name: '08 บัญชี - การเงิน' }).click();
  await page.getByRole('tab', { name: 'ค่าใช้จ่ายกิจการ', exact: true }).click();
  const rent = page.getByRole('row').filter({ hasText: 'ค่าเช่าอาคารประจำเดือน' }).filter({ visible: true });
  await rent.getByRole('button', { name: 'ลบ' }).click();
  await confirmDelete('ลบรายการค่าใช้จ่าย MA-EX261000002 ?').click();
  await expect(rent).toHaveCount(0);
  await app.settle();

  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  const auditTab = (p: typeof page) => p.locator('button[role="tab"], .dgtabs button').filter({ hasText: 'เมนูตรวจสอบและถังขยะ' }).filter({ visible: true });
  await auditTab(page).click();
  const pane = page.locator('#dgAuditPane');
  const binRow = (p: typeof page, text: string) => p.locator('#dgAuditPane').getByRole('row').filter({ hasText: text }).filter({ has: p.getByRole('button', { name: /^(ดู|ซ่อน)รายการ$/ }) });
  await expect(binRow(page, 'MA-EX261000002')).toContainText('เจ้าของกิจการ / ผู้ดูแลระบบ');
  await expect(binRow(page, 'MA-EX261000002').getByRole('button', { name: 'ลบถาวร' })).toBeVisible();

  // The right goes into the cashier's own record (EMP008); the employee form keeps it.
  await pane.getByRole('checkbox', { name: /EMP008/ }).check();
  await app.settle();
  await auditTab(page).locator('xpath=..').getByText('ตั้งค่าองค์กร', { exact: true }).first().click();
  const row = page.getByRole('row').filter({ hasText: 'EMP008' });
  await row.getByRole('button', { name: '+ ออกบัญชี (ตั้งรหัสผ่าน)' }).click();
  await page.locator('input:focus').waitFor();
  await page.keyboard.type('88888888');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).click();
  await expect(row.getByRole('button', { name: 'ตั้งรหัสใหม่' })).toBeVisible();
  await app.settle();
  await page.getByRole('button', { name: '09 งานบุคคล' }).click();
  await page.getByRole('row').filter({ hasText: 'EMP008' }).getByRole('button', { name: 'แก้ไข / สิทธิ' }).click();
  await page.getByRole('checkbox', { name: '10 · ตั้งค่าองค์กร · เข้าดู' }).check();
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).last().click();
  await app.settle();
  const state = (await app.state()) as any;
  const cashier = state.DB.emp.find((e: any) => e.code === 'EMP008');
  expect(cashier.perms.doc.dgAudit).toBe(true);
  expect(cashier.perms.tabs.setting).toBe(true);
  expect(state.DB.dgAudit.grant).toEqual({});
  // The bin keeps what its tab shows of a document, not the document.
  expect(Object.keys(state.DB.dgAudit.trash[0].data).sort()).toEqual(['id', 'items', 'n', 'no']);

  // The cashier on another device: the tab, the bin, no "ลบถาวร", no list of who may open it.
  const desk = await secondDevice(browser, page);
  await desk.app.open();
  await desk.app.login('092-333-4455', '88888888');
  await desk.page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  await auditTab(desk.page).click();
  const deskPane = desk.page.locator('#dgAuditPane');
  await expect(binRow(desk.page, 'MA-EX261000002')).toContainText('เจ้าของกิจการ / ผู้ดูแลระบบ');
  await expect(deskPane.getByRole('button', { name: 'ดูรายการ' }).first()).toBeVisible();
  await expect(deskPane.getByRole('button', { name: 'ลบถาวร' })).toHaveCount(0);
  await expect(deskPane.getByText('ผู้ได้รับสิทธิ์เข้าเมนูนี้')).toHaveCount(0);

  // Straight to the API with the cashier's session: the bin, the print counts and the log's entries stay.
  const api = storageApi(desk.page);
  const data = (await api.read('garage.v22')).data;
  const entry = data.audit.find((a: any) => a.no === 'MA-EX261000002' && a.act === 'del');
  expect(entry).toBeTruthy();
  const refused = { status: 403, body: { error: 'not allowed', what: 'audit erase' } };
  expect(await api.save('garage.v22', 'DB.dgAudit', '', { ...data.dgAudit, trash: [] })).toEqual(refused);
  expect(await api.removeRows('garage.v22', [{ unit: 'DB.audit', key: entry.id }])).toEqual(refused);
  // Nor can they give the right to themselves or anyone.
  const other = data.emp.find((e: any) => e.code === 'EMP005');
  expect((await api.save('garage.v22', 'DB.emp', other.id, { ...other, perms: { ...other.perms, doc: { ...other.perms.doc, dgAudit: true } } })).status).toBe(403);

  // (The settings page keeps what another device saved until it is left: the cashier goes to the home page.)
  await desk.page.getByRole('button', { name: /^00 / }).click();
  // The owner deletes another expense; the cashier's device hears it and saves at once (closes a row of the bin):
  // that expense is in the bin once, under the owner's name.
  await page.getByRole('button', { name: '08 บัญชี - การเงิน' }).click();
  await page.getByRole('tab', { name: 'ค่าใช้จ่ายกิจการ', exact: true }).click();
  const second = page.getByRole('row').filter({ hasText: 'MA-EX261000001' }).filter({ visible: true }).filter({ has: page.getByRole('button', { name: 'ลบ' }) });
  await second.getByRole('button', { name: 'ลบ' }).click();
  await confirmDelete('ลบรายการค่าใช้จ่าย MA-EX261000001 ?').click();
  await expect(second).toHaveCount(0);
  await app.settle();
  await heard(desk.page);
  await desk.page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  await auditTab(desk.page).click();
  await binRow(desk.page, 'MA-EX261000002').getByRole('button', { name: 'ปิด' }).click();
  await desk.app.settle();
  await heard(page);
  const bin = ((await app.state()) as any).DB.dgAudit.trash.filter((t: any) => t.no === 'MA-EX261000001');
  expect(bin.map((t: any) => t.user)).toEqual(['เจ้าของกิจการ / ผู้ดูแลระบบ']);
  await desk.context.close();

  // The owner erases the expense's history for good: gone from the screens, kept in the server's change log.
  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  await auditTab(page).click();
  const sum = pane.getByRole('row').filter({ hasText: 'MA-EX261000002' }).filter({ has: page.getByRole('button', { name: 'รายละเอียด' }) });
  await sum.getByRole('button', { name: 'ลบถาวร' }).click();
  await page.getByRole('button', { name: 'ลบถาวร', exact: true }).filter({ visible: true }).last().click();
  await expect(sum).toHaveCount(0);
  await app.settle();
  expect(((await app.state()) as any).DB.audit.filter((a: any) => a.no === 'MA-EX261000002')).toEqual([]);
  const erased = (await changesOf(page, 'DB.audit')).filter(c => c.op === 'delete' && c.before?.no === 'MA-EX261000002');
  expect(erased.length).toBeGreaterThan(0);
  expect(erased.every(c => c.signedIn && c.after === null)).toBe(true);
  expect(erased.map(c => c.before.act)).toContain('del');
});
