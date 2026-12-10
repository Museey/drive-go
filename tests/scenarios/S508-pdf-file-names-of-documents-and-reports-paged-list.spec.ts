import type { Page } from '@playwright/test';
import { test, expect } from '../support/test';


// Replaces S220 in the new system (tests/intentional-changes.json; owner 2026-12-04, TEAM-CHANGES.md 5.2 item 36 and 5.7: registers show 10 rows a page (10 / 20 / 50 to choose) behind one search card; owner 2026-12-05 "ทำทาง ก"):
// the register shows 10 rows a page, so "แสดง" is set to "50 รายการ" before the row is used.
// Every other step and expectation is S220's.
// A document printed a second time asks for the reason ("พิมพ์เอกสารซ้ำ", owner 2026-12-04 round 15): answered with "เครื่องพิมพ์มีปัญหา".
// New behaviour (task 3.14, decision F9 and the owner's answers 14.1–14.4 of 2026-10-26): the browser's print page
// stays, and "Save as PDF" offers a name made from what is printed — <type>_<number>_<party>.pdf for a document
// (the printed heading up to its first " / ", the walk-in customer as "ลูกค้าทั่วไป", "_ยกเลิก" when cancelled),
// <title>_<period> for a report. Browsers take that name from the page's title, which is set while printing and
// put back afterwards (on "afterprint", or on the next print where no "afterprint" comes).
// window.print here records the page's title at the moment the print page would open.
async function recordPrints(page: Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.__printed = [];
    w.__noAfterprint = false;
    window.print = () => {
      window.dispatchEvent(new Event('beforeprint'));
      w.__printed.push(document.title);
      if (!w.__noAfterprint) window.dispatchEvent(new Event('afterprint'));
    };
  });
}
const printedSoFar = (page: Page) => page.evaluate(() => (window as any).__printed.length as number);
/* clicks a print button and expects one print, saved under `name`, and the page's own title back after it */
/* `again`: the document was printed before in this scenario, so "พิมพ์เอกสารซ้ำ" must ask for the reason first (owner 2026-12-04
   round 15) and nothing is printed until it is answered; a first print must not ask (2026-12-07: before, the window was
   answered "when it shows", so the scenario passed even when it never showed) */
async function printsAs(page: Page, click: () => Promise<void>, name: string, after = OWN, again = false) {
  const n = await printedSoFar(page);
  await click();
  const reprint = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'พิมพ์เอกสารซ้ำ' }) });
  if (again) {
    await expect(reprint).toBeVisible();
    expect(await printedSoFar(page)).toBe(n);
    await reprint.getByRole('radio', { name: 'เครื่องพิมพ์มีปัญหา' }).check();
    await reprint.getByRole('button', { name: 'พิมพ์', exact: true }).click();
  }
  await expect.poll(() => page.evaluate(k => (window as any).__printed.slice(k), n)).toEqual([name]);
  await expect(reprint).toHaveCount(0);
  await expect(page).toHaveTitle(after);
}
const OWN = 'ระบบบริหารงานอู่ซ่อมรถ';

async function go(page: Page, menu: RegExp, item: string) {
  const sub = page.getByRole('tab', { name: item, exact: true });
  if (!(await sub.isVisible())) await page.getByRole('button', { name: menu }).click();
  await sub.click();
}
async function openSale(page: Page, no: string) {
  await go(page, /^04 ใบเสร็จรับเงิน/, '4.1 ตัดสต็อกสินค้า');
  await page.getByRole('combobox', { name: 'ช่วงวันที่' }).filter({ visible: true }).selectOption('เลือกทั้งหมด');
  await page.getByRole('combobox', { name: 'แสดง', exact: true }).filter({ visible: true }).selectOption('50 รายการ');
  await page.getByText(no, { exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole('heading', { name: 'ใบตัดสต็อกขายสินค้า ' + no })).toBeVisible();
}
const close = (page: Page) => page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).first().click();

test('S508 ระบบใหม่ (S220 · ทะเบียนแบ่งหน้า 10 แถว): พิมพ์เอกสารและรายงานแล้วบันทึกเป็น PDF ได้ชื่อไฟล์ ประเภท_เลขที่_ลูกค้า หรือ ชื่อรายงาน_งวด แล้วชื่อหน้าต่างกลับเป็นเหมือนเดิม', async ({ app, page }) => {
  test.slow();
  await recordPrints(page);
  await app.loginAsOwner();
  await expect(page).toHaveTitle(OWN);

  // A quotation: the heading "ใบเสนอราคา / ใบอนุมัติซ่อม" gives its first part.
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  await page.getByText('MA-QT261000001', { exact: true }).filter({ visible: true }).first().click();
  await printsAs(page, () => page.getByRole('button', { name: 'พิมพ์ใบเสนอราคา (ต้นฉบับ + สำเนา)' }).click(), 'ใบเสนอราคา_MA-QT261000001_สมชาย ใจดี.pdf');
  await close(page);

  // A tax invoice from the list of 4.6.
  await go(page, /^04 ใบเสร็จรับเงิน/, '4.6 ใบกำกับภาษี');
  const tx = page.getByRole('row').filter({ hasText: 'MA-TX261000001' }).filter({ visible: true }).first();
  await printsAs(page, () => tx.getByRole('button', { name: 'พิมพ์', exact: true }).click(),
    'ใบกำกับภาษี_MA-TX261000001_บริษัท ขนส่งไทยรุ่งเรือง จำกัด.pdf');

  // A billing note to a customer whose name has dots: the name still ends with .pdf.
  await go(page, /^04 ใบเสร็จรับเงิน/, '4.5 ใบวางบิล');
  await page.getByText('MA-BL261000001', { exact: true }).filter({ visible: true }).first().click();
  await printsAs(page, () => page.getByRole('button', { name: 'พิมพ์ใบวางบิล' }).click(), 'ใบวางบิล_MA-BL261000001_หจก. บางมดขนส่ง.pdf');
  await close(page);

  // The 80 mm stock cut of a walk-in sale with VAT: "ใบกำกับภาษีอย่างย่อ", the customer "ลูกค้าทั่วไป".
  await openSale(page, 'MA-SA261000001');
  await printsAs(page, () => page.getByRole('button', { name: 'เอกสารอย่างย่อ', exact: true }).click(),
    'ใบกำกับภาษีอย่างย่อ_MA-SA261000001_ลูกค้าทั่วไป.pdf');
  await printsAs(page, () => page.getByRole('button', { name: 'ใบตัดสต็อกขายสินค้า (A4)' }).click(),
    'ใบตัดสต็อกขายสินค้า_MA-SA261000001_ลูกค้าทั่วไป.pdf', OWN, true);   // the same document a second time: asked why
  await close(page);

  // A cancelled sale: "_ยกเลิก" at the end.
  await openSale(page, 'MA-SA261000012');
  await printsAs(page, () => page.getByRole('button', { name: 'ใบตัดสต็อกขายสินค้า (A4)' }).click(),
    'ใบตัดสต็อกขายสินค้า_MA-SA261000012_ปรีชา ทองสุข_ยกเลิก.pdf');
  await printsAs(page, () => page.getByRole('button', { name: 'เอกสารอย่างย่อ', exact: true }).click(),
    'ใบกำกับภาษีอย่างย่อ_MA-SA261000012_ปรีชา ทองสุข_ยกเลิก.pdf', OWN, true);
  await close(page);

  // Reports: the title and the period they cover, or the day they are printed.
  await go(page, /^08 บัญชี/, 'ผังบัญชี');
  await printsAs(page, () => page.getByRole('button', { name: 'พิมพ์งบทดลอง' }).click(), 'งบทดลอง_2026.pdf');
  await go(page, /^08 บัญชี/, 'รายงานภาษี');
  await printsAs(page, () => page.getByRole('button', { name: 'พิมพ์รายงานภาษีทั้งชุด' }).click(), 'รายงานภาษีขาย_2026-10.pdf');
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  await printsAs(page, () => page.getByRole('button', { name: 'PDF' }).filter({ visible: true }).first().click(), 'ใบเสนอราคา ใบอนุมัติซ่อม_2026-10-13.pdf');

  // A browser that does not say when printing is over: the name stays until the next print, which names its own
  // file, and the page's own title comes back after that one.
  await page.evaluate(() => { (window as any).__noAfterprint = true; });
  await go(page, /^04 ใบเสร็จรับเงิน/, '4.6 ใบกำกับภาษี');
  await printsAs(page, () => tx.getByRole('button', { name: 'พิมพ์', exact: true }).click(),
    'ใบกำกับภาษี_MA-TX261000001_บริษัท ขนส่งไทยรุ่งเรือง จำกัด.pdf', 'ใบกำกับภาษี_MA-TX261000001_บริษัท ขนส่งไทยรุ่งเรือง จำกัด.pdf', true);
  await page.evaluate(() => { (window as any).__noAfterprint = false; });
  const tx2 = page.getByRole('row').filter({ hasText: 'MA-TX261000002' }).filter({ visible: true }).first();
  const n = await printedSoFar(page);
  await tx2.getByRole('button', { name: 'พิมพ์', exact: true }).click();
  await expect.poll(() => page.evaluate(k => (window as any).__printed.slice(k), n)).toEqual([expect.stringMatching(/^ใบกำกับภาษี_MA-TX261000002_.+\.pdf$/)]);
  await expect(page).toHaveTitle(OWN);
});
