import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';

// New behaviour (customer report 2026-12-10 "ใบเสร็จรับเงินไม่แสดงเลขไมล์และเลขตัวถัง", the owner's answer "ตามที่แนะนำเลยครับ"
// the same day, docs/NOTES.md "เลขไมล์ เลขเครื่องยนต์ และหมายเลขตัวถังบนเอกสารทุกใบของรถ", docs/INCIDENTS.md 2026-12-10):
// - the stock-cut form has a box "เลขไมล์": from the quote it starts with the quote's mileage, a direct sale with the
//   car's "เลขไมล์ล่าสุด"; it can be changed, a negative number is refused with the existing message, and it is kept on the cut;
// - the stock cut (A4), its invoice, its receipt and its tax invoice print "เลขไมล์ … กม." and
//   "เลขเครื่องยนต์ … · หมายเลขตัวถัง …" under the plate (the quote already did).
// Checked with expect only (no golden).
const sheet = (page: Page) => page.locator('#printStage');
const carLines = async (page: Page, mile: string) => {
  await expect(sheet(page).getByText(`เลขไมล์ ${mile} กม.`).first()).toBeAttached();
  await expect(sheet(page).getByText(/เลขเครื่องยนต์ 2GD-806166\s+·\s+หมายเลขตัวถัง MR0244637/).first()).toBeAttached();
};

test('S669 ระบบใหม่ (ลูกค้าแจ้ง 2026-12-10): ใบตัดสต็อกมีช่องเลขไมล์ ดึงจากใบเสนอราคาหรือรถ และใบตัดสต็อก ใบแจ้งหนี้ ใบเสร็จรับเงิน ใบกำกับภาษี พิมพ์เลขไมล์ เลขเครื่องยนต์ และหมายเลขตัวถัง', async ({ app, page }) => {
  test.slow();
  await app.loginAsOwner();
  await page.evaluate(() => { window.print = () => {}; });   // the sheets stay in #printStage; no print dialog in the test browser

  // A direct sale: วิภา ศรีสมบูรณ์'s only car (Neta V-II ษร 3099) starts with its "เลขไมล์ล่าสุด" 126669 (nothing saved)
  await page.getByRole('button', { name: /^04 ใบเสร็จรับเงิน/ }).click();
  await page.getByRole('button', { name: '+ สร้างข้อมูลใหม่' }).filter({ visible: true }).click();
  const mile = page.getByRole('spinbutton', { name: 'เลขไมล์' }).filter({ visible: true });
  await expect(mile).toHaveValue('');
  const custBox = page.getByPlaceholder('พิมพ์ชื่อลูกค้า / เบอร์โทร / ทะเบียน').filter({ visible: true });
  await custBox.fill('วิภา');
  await custBox.locator('..').getByText('วิภา ศรีสมบูรณ์').click();
  await expect(mile).toHaveValue('126669');
  await page.locator('#mSale').getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

  // From the quote MA-QT261000003 (ปรีชา ทองสุข · MG4 1กข 3021 · quote mileage 55004)
  await page.getByRole('button', { name: 'ใบเสนอราคาที่รอตัดสต็อก 2' }).click();
  await page.getByText('MA-QT261000003', { exact: true }).filter({ visible: true }).click();
  await expect(mile).toHaveValue('55004');

  // a negative mileage is refused, nothing is saved
  await mile.fill('-5');
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByText('เลขไมล์ต้องเป็นตัวเลข 0 ขึ้นไป').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true })).toHaveCount(0);

  await mile.fill('56100');
  await page.getByRole('button', { name: 'บันทึก / รอรับชำระ' }).filter({ visible: true }).first().click();
  await expect(page.getByText('บันทึกข้อมูลสำเร็จ').filter({ visible: true })).toBeVisible();
  expect((await app.serverDB()).stockCuts.find((c: { no: string }) => c.no === 'MA-SA261000015')).toMatchObject({ mile: '56100', quoteNo: 'MA-QT261000003' });

  // the saved cut shows its mileage (read only) and prints it
  await page.locator('#mSaleDone').getByRole('button', { name: 'คงหน้าตัดสต็อกขายเดิม' }).click();
  await expect(mile).toHaveValue('56100');
  await expect(mile).toBeDisabled();
  await page.getByRole('button', { name: 'ใบตัดสต็อกขายสินค้า (A4)' }).filter({ visible: true }).click();
  await carLines(page, '56,100');

  // its invoice
  await page.getByRole('button', { name: 'สร้างใบแจ้งหนี้' }).filter({ visible: true }).first().click();
  const inv = page.locator('#mSaleInv');
  await inv.locator('#sivFoot').getByRole('button', { name: 'บันทึก', exact: true }).click();
  await inv.getByRole('button', { name: 'อนุมัติ', exact: true }).filter({ visible: true }).first().click();
  await inv.getByRole('button', { name: 'ใบแจ้งหนี้ (A4)' }).click();
  await expect(sheet(page).getByText('INVOICE', { exact: true }).first()).toBeAttached();
  await carLines(page, '56,100');
  await inv.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

  // its receipt
  await page.getByRole('button', { name: 'รับชำระ', exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'ชำระเงินสดเต็มจำนวน' }).click();
  await page.getByRole('button', { name: 'บันทึกรับชำระ' }).click();
  const rcpt = page.locator('#mSaleRcpt');
  await expect(rcpt.getByRole('heading', { name: /^ใบเสร็จรับเงิน MA-RE/ })).toBeVisible();
  await rcpt.getByRole('button', { name: 'พิมพ์ใบเสร็จ (A4)' }).click();
  await expect(sheet(page).getByText('RECEIPT', { exact: true }).first()).toBeAttached();
  await carLines(page, '56,100');
  await rcpt.getByRole('contentinfo').getByRole('button', { name: 'ปิด', exact: true }).click();

  // its tax invoice
  await page.getByRole('button', { name: 'ออกใบกำกับภาษี' }).filter({ visible: true }).first().click();
  const tax = page.locator('#mTaxDoc');
  await tax.getByRole('button', { name: 'บันทึก', exact: true }).filter({ visible: true }).first().click();
  await tax.getByRole('button', { name: 'พิมพ์ใบกำกับภาษี (ต้นฉบับ + สำเนา)' }).click();
  await expect(sheet(page).getByText('TAX INVOICE', { exact: true }).first()).toBeAttached();
  await carLines(page, '56,100');
});
