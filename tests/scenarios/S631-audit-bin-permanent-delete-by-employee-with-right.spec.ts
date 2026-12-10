import { test, expect } from '../support/test';
import { storageApi } from '../support/storage-api';
import { changesOf } from '../support/change-log';

test.use({ actionTimeout: 20_000 });

// Owner's decision 2026-12-08 (docs/NOTES.md "2026-12-08 ก9 ลบถาวร: ผู้ได้รับสิทธิ์เมนูตรวจสอบ"): "ลบถาวร" in
// "เมนูตรวจสอบและถังขยะ" is for whoever may open that menu, not the owner only, so the owner can hand it to the shop
// manager without giving away the owner's password. The owner ticks the manager (EMP004) in the menu; the manager
// signs in, erases a deleted expense from the bin and that expense's history for good, and the server keeps both in
// its change log. The internal auditor (EMP009), who may open menu 10 but was not given this menu, has no tab and no
// "ลบถาวร", and the server refuses the same erasing from their session.
test('S631 ระบบใหม่: เจ้าของให้สิทธิ์เมนูตรวจสอบและถังขยะแก่ผู้จัดการ ผู้จัดการลบถาวรรายการในถังขยะและประวัติเอกสารได้ พนักงานที่ไม่ได้สิทธิ์ไม่เห็นปุ่มและลบผ่าน API ไม่ได้', async ({ app, page, golden }) => {
  test.slow();
  await app.loginAsOwner();
  await golden.step('หน้าแรก');
  const confirmDelete = (question: string) => page.locator('div').filter({ hasText: question })
    .filter({ has: page.getByRole('button', { name: 'ไม่ลบ' }) }).last().getByRole('button', { name: 'ลบ', exact: true });
  const auditTab = () => page.locator('button[role="tab"], .dgtabs button').filter({ hasText: 'เมนูตรวจสอบและถังขยะ' }).filter({ visible: true });
  const pane = page.locator('#dgAuditPane');
  const binRow = (text: string) => pane.getByRole('row').filter({ hasText: text }).filter({ has: page.getByRole('button', { name: /^(ดู|ซ่อน)รายการ$/ }) });
  const sumRow = (text: string) => pane.getByRole('row').filter({ hasText: text }).filter({ has: page.getByRole('button', { name: /รายละเอียด$/ }) });
  const signOut = async () => {
    await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
    await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
    await app.settle();
  };

  // The owner deletes an expense: it goes to the bin.
  await page.getByRole('button', { name: '08 บัญชี - การเงิน' }).click();
  await page.getByRole('tab', { name: 'ค่าใช้จ่ายกิจการ', exact: true }).click();
  const rent = page.getByRole('row').filter({ hasText: 'ค่าเช่าอาคารประจำเดือน' }).filter({ visible: true });
  await rent.getByRole('button', { name: 'ลบ' }).click();
  await confirmDelete('ลบรายการค่าใช้จ่าย MA-EX261000002 ?').click();
  await expect(rent).toHaveCount(0);
  await app.settle();
  await golden.step('เจ้าของลบค่าใช้จ่าย MA-EX261000002');

  // The owner gives the shop manager (EMP004) the right to this menu, and accounts to the manager and the auditor.
  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  await auditTab().click();
  await expect(binRow('MA-EX261000002')).toBeVisible();
  await pane.getByRole('checkbox', { name: /EMP004/ }).check();
  await app.settle();
  await golden.step('เจ้าของให้สิทธิ์ผู้จัดการ EMP004');
  await auditTab().locator('xpath=..').getByText('ตั้งค่าองค์กร', { exact: true }).first().click();
  for (const code of ['EMP004', 'EMP009']) {
    const row = page.getByRole('row').filter({ hasText: code });
    await row.getByRole('button', { name: '+ ออกบัญชี (ตั้งรหัสผ่าน)' }).click();
    await page.locator('input:focus').waitFor();
    await page.keyboard.type('88888888');
    await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).click();
    await expect(row.getByRole('button', { name: 'ตั้งรหัสใหม่' })).toBeVisible();
    await app.settle();
  }
  const granted = ((await app.state()) as any).DB.emp.filter((e: any) => e.perms?.doc?.dgAudit === true).map((e: any) => e.code);
  expect(granted).toEqual(['EMP004']);
  await signOut();

  // The auditor (EMP009): menu 10 opens, this menu's tab is not there, nor any "ลบถาวร".
  await app.login('081-888-9900', '88888888');
  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  await expect(page.getByText('ตั้งค่าองค์กร', { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(auditTab()).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'ลบถาวร' }).filter({ visible: true })).toHaveCount(0);
  await golden.step('ผู้ตรวจสอบภายใน EMP009 ไม่มีแท็บเมนูตรวจสอบและถังขยะ');
  // Straight to the API with the auditor's session: the bin and the expense's history stay.
  const api = storageApi(page);
  const data = (await api.read('garage.v22')).data;
  const entry = data.audit.find((a: any) => a.no === 'MA-EX261000002' && a.act === 'del');
  expect(entry).toBeTruthy();
  const refused = { status: 403, body: { error: 'not allowed', what: 'audit erase' } };
  expect(await api.save('garage.v22', 'DB.dgAudit', '', { ...data.dgAudit, trash: [] })).toEqual(refused);
  expect(await api.removeRows('garage.v22', [{ unit: 'DB.audit', key: entry.id }])).toEqual(refused);
  await signOut();

  // The manager (EMP004): the tab, the bin, "ลบถาวร"; not the list of who may open the menu (the owner's).
  await app.login('081-900-1122', '88888888');
  await page.getByRole('button', { name: '10 ตั้งค่าองค์กร' }).click();
  await auditTab().click();
  await expect(binRow('MA-EX261000002')).toContainText('เจ้าของกิจการ / ผู้ดูแลระบบ');
  await expect(pane.getByText('ผู้ได้รับสิทธิ์เข้าเมนูนี้')).toHaveCount(0);
  await golden.step('ผู้จัดการ EMP004 เปิดเมนูตรวจสอบและถังขยะ');
  await golden.screen('manager-audit-bin');
  const before = await app.state();

  // The deleted expense, out of the bin for good.
  await binRow('MA-EX261000002').getByRole('button', { name: 'ลบถาวร' }).click();
  await golden.step('ผู้จัดการกดลบถาวรรายการในถังขยะ');
  await page.getByRole('button', { name: 'ลบถาวร', exact: true }).filter({ visible: true }).last().click();
  await expect(binRow('MA-EX261000002')).toHaveCount(0);
  await app.settle();
  await golden.step('ลบถาวรรายการในถังขยะแล้ว');

  // The expense's history (saves, the deletion), for good.
  await sumRow('MA-EX261000002').getByRole('button', { name: 'ลบถาวร' }).click();
  await golden.step('ผู้จัดการกดลบถาวรประวัติของ MA-EX261000002');
  await page.getByRole('button', { name: 'ลบถาวร', exact: true }).filter({ visible: true }).last().click();
  await expect(sumRow('MA-EX261000002')).toHaveCount(0);
  await app.settle();
  await golden.step('ลบถาวรประวัติเอกสารแล้ว');
  await golden.screen('manager-erased');
  await golden.stateChange('manager-erase', before);

  const after = (await app.state()) as any;
  expect(after.DB.dgAudit.trash.filter((t: any) => t.no === 'MA-EX261000002')).toEqual([]);
  expect(after.DB.audit.filter((a: any) => a.no === 'MA-EX261000002')).toEqual([]);
  // Kept in the server's change log, with the value before and a signed-in person.
  const erased = (await changesOf(page, 'DB.audit')).filter(c => c.op === 'delete' && c.before?.no === 'MA-EX261000002');
  expect(erased.length).toBeGreaterThan(0);
  expect(erased.every(c => c.signedIn && c.after === null)).toBe(true);
  expect(erased.map(c => c.before.act)).toContain('del');
  const inBin = (v: any) => (v?.trash || []).some((t: any) => t.no === 'MA-EX261000002');
  const binErased = (await changesOf(page, 'DB.dgAudit')).filter(c => inBin(c.before) && !inBin(c.after));
  expect(binErased.length).toBe(1);
  expect(binErased[0].signedIn).toBe(true);
});
