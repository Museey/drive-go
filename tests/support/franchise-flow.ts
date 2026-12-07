// Steps shared by the franchisee scenarios (S600–S606): HQ's register, the branch's kind, a branch's request,
// HQ's shipping, and what HQ's browser sends to the server while it works.
import type { Page } from '@playwright/test';
import { expect } from './test';

type App = { state(): Promise<any>; settle(): Promise<void>; login(user: string, pass: string): Promise<void> };

export async function signOut(page: Page) {
  await page.getByText('ออกจากระบบ', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).filter({ visible: true }).click();
  await page.getByPlaceholder('กรอกรหัสผ่าน').waitFor();
}

// HQ adds a product to its own register (menu 07) with its cost and opening quantity.
export async function hqAddsProduct(app: App, page: Page, code: string, name: string, cost: string, qty: string) {
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '+ เพิ่มสินค้า' }).click();
  await page.getByRole('button', { name: '+ เพิ่มอะไหล่' }).filter({ visible: true }).click();
  await page.getByLabel('รหัสสินค้าของอู่ *').filter({ visible: true }).fill(code);
  await page.getByLabel('ชื่อสินค้า *').filter({ visible: true }).fill(name);
  if (cost) await page.getByRole('spinbutton', { name: 'ราคาซื้อ (ต้นทุน)' }).filter({ visible: true }).fill(cost);
  await page.getByLabel('ปริมาณคงคลัง').filter({ visible: true }).fill(qty);
  await page.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await expect.poll(async () => (await app.state()).DB.stock.some((s: any) => s.code === code)).toBe(true);
  await app.settle();
}

// The card of a branch in HQ's branch register (franchise centre › branches).
export const cardOf = (page: Page, code: string) => page.locator('#frBrCards > .permbox').filter({ hasText: new RegExp(`^\\s*${code} ·`) });
export async function branchCard(page: Page, code: string) {
  await page.getByRole('button', { name: /HQ ศูนย์กลางแฟรนไชส์/ }).click();
  await page.getByRole('button', { name: '🏬 สาขา · รหัสผู้ใช้ · สิทธิ' }).click();
  return cardOf(page, code);
}

// HQ marks a branch as a franchisee (a separate legal entity).
export async function hqMakesFranchisee(app: App, page: Page, code: string, legal: string, tax: string) {
  const card = await branchCard(page, code);
  await card.getByLabel('ประเภทสาขา').selectOption({ label: 'แฟรนไชซี (นิติบุคคลแยก)' });
  const legalBox = card.getByLabel('ชื่อนิติบุคคล');
  await legalBox.fill(legal); await legalBox.press('Tab');
  const taxBox = card.getByLabel('เลขประจำตัวผู้เสียภาษี');
  await taxBox.fill(tax); await taxBox.press('Tab');
  await expect.poll(async () => (await app.state()).FR.branches.find((b: any) => b.code === code)).toMatchObject({ kind: 'fr', legal, tax });
  await app.settle();
  return card;
}

// A branch (signed in, any screen) asks HQ for one product.
export async function branchAsks(page: Page, code: string, name: string, qty: string, no: string) {
  await page.getByRole('button', { name: /07 รายการสินค้าคงคลัง/ }).click();
  await page.getByRole('tab', { name: '★ เบิกสินค้าจาก HQ' }).click();
  await page.getByRole('button', { name: '+ เพิ่มบรรทัดเอง' }).click();
  const line = page.getByRole('table').filter({ hasText: 'จำนวนขอเบิก' }).getByRole('row').nth(1);
  const code_ = line.getByRole('combobox');
  await code_.fill(code); await code_.press('Tab');
  const name_ = line.getByRole('textbox').first();
  await name_.fill(name); await name_.press('Tab');
  const qty_ = line.getByRole('spinbutton');
  await qty_.fill(qty); await qty_.press('Tab');
  await page.getByRole('button', { name: '📨 ส่งใบขอเบิกไป HQ' }).click();
  await expect(page.getByRole('row').filter({ hasText: no })).toContainText('รอ HQ อนุมัติ');
}

// HQ (signed in) opens a request and presses the approve-and-ship button. Returns the request's row in HQ's list.
export async function hqShips(page: Page, no: string) {
  await page.getByRole('button', { name: /HQ ศูนย์กลางแฟรนไชส์/ }).click();
  await page.getByRole('button', { name: /📦 ใบขอเบิกจากสาขา/ }).click();
  const row = page.locator('#frHqReqTbl').getByRole('row').filter({ hasText: no });
  await row.getByRole('button', { name: 'ตรวจ / อนุมัติ' }).click();
  await page.getByRole('button', { name: '✔ อนุมัติและจัดส่ง (ตัดคลัง HQ)' }).click();
  return row;
}

// Every row of the chain's shared data (franchise.v22: what the branches' browsers read) that this browser sends to
// the server from now on.
export function sharedRowsSent(page: Page) {
  const rows: { unit: string; key: string; data: any }[] = [];
  page.on('request', req => {
    if (req.method() !== 'POST' || !/\/api\/storage\/franchise\.v22(\?|$)/.test(decodeURIComponent(req.url()))) return;
    try {
      const body = JSON.parse(req.postData() || '{}');
      for (const u of body.changes?.upsert || []) rows.push({ unit: u.unit, key: u.key, data: JSON.parse(u.data) });
    } catch { /* not a save of rows */ }
  });
  return rows;
}
