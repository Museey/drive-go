import { test, expect } from '../support/test';
import { LEGACY_ORIGIN } from '../support/config.mjs';
import { legacyApp } from '../support/legacy-app.mjs';
import { restoreLocalStorage } from '../support/browser.mjs';
import { openTestShopWithStore } from '../support/new-shop.mjs';
import { signOut } from '../support/franchise-flow';

// New behaviour (owner 2026-12-07: the franchise suite's bugs fixed first; docs/NOTES.md "บั๊กชุดแฟรนไชส์ของทีม",
// item 4; TEAM-CHANGES.md 5.16 HQSTOCK v1): the first time HQ signs in, the old central stock table (typed by hand)
// is moved into HQ's own stock register. A chain as it was before that change: the central table has three products
// (EV-140 30 metres at 1,200.00 with Min 5 / Max 50, EV-150 5 pieces at 800.00, EV-160 none), and HQ's register
// already has EV-140 (100 metres at 1,250.00). Before the fix the 30 metres of EV-140 were lost (a code already in
// the register was skipped, then the central table was overwritten with the register). Now they are added to the
// register's EV-140 with a stock move of their own; the other two become products of the register; signing in again
// moves nothing a second time; and the copy the branches read carries no cost.
const CENTRAL = [
  { id: 'h140', code: 'EV-140', name: 'สายไฟแรงสูง EV (เมตร)', unit: 'เมตร', qty: 30, min: 5, max: 50, cost: 1200 },
  { id: 'h150', code: 'EV-150', name: 'หัวชาร์จ EV Type 2', unit: 'ชิ้น', qty: 5, min: 0, max: 0, cost: 800 },
  { id: 'h160', code: 'EV-160', name: 'ฝาครอบหัวชาร์จ', unit: 'ชิ้น', qty: 0, min: 0, max: 0 },
];
const HQ_ITEM = { id: 'hqs140', code: 'EV-140', oem: '', name: 'สายไฟแรงสูง EV (เมตร)', cat: 'อื่น ๆ', unit: 'เมตร', cost: 1250, pa: 0, pb: 0, pc: 0,
  qty: 100, min: 0, max: 0, stale: 6, lastMove: '2026-10-01', warr: '', warrNote: '', zone: '', shelf: '', loc: '' };

test('S603 ระบบใหม่ (แฟรนไชส์): ย้ายคลังกลางเดิมเข้าทะเบียนสินค้าของ HQ รหัสที่ทะเบียน HQ มีอยู่แล้วได้ยอดคลังกลางบวกเข้าพร้อมรายการเคลื่อนไหว รหัสใหม่ถูกสร้าง เข้าระบบซ้ำไม่ย้ายซ้ำ', async ({ page }) => {
  test.slow();
  const shop = await openTestShopWithStore('franchise-trial', (store: Record<string, string>) => {
    const fr = JSON.parse(store['franchise.v22']);
    fr.hqStock = CENTRAL;
    store['franchise.v22'] = JSON.stringify(fr);
    store['garage.v22::HQ'] = JSON.stringify({ stock: [HQ_ITEM], cust: [], vendors: [], purchases: [], quotes: [], receipts: [],
      moves: [{ id: 'hqm140', stockId: 'hqs140', type: 'in', qty: 100, date: '2026-10-01', ref: 'ยอดยกมา', refNo: '', vendorId: '', cost: 0 }],
      crm: [], emp: [], curEmp: '', expenses: [], assets: [], capital: [], claims: [], invoices: [], cats: [], catsOff: [], units: [], coa: [], map: {},
      audit: [], hr: [], warns: [], seq: {},
      shop: { type: 'person', vatReg: false, person: '', company: '', email: '', web: '', logo: '', logoHead: true, logoOp: 7, licStart: '', licEnd: '',
        name: '', tax: '', tel: '', addr: '', branch: '', bank: '', stale: 6, warrM: 3, ssoRate: 5, ssoMin: 1650, ssoMax: 15000, ssoCap: 750, warr: '' } });
  });
  const app = legacyApp(page, { dataset: 'franchise-trial', url: `${LEGACY_ORIGIN}/${shop.code}/`, restore: restoreLocalStorage });
  await app.loginAsOwner();
  await expect.poll(async () => { const s = await app.state() as any; return !!(s.DB.dgHqStock && s.FR.hqLive); }, { timeout: 20_000 }).toBe(true);
  await app.settle();

  const moved = async () => {
    const s = await app.state() as any;
    const of = (code: string) => s.DB.stock.filter((x: any) => x.code === code);
    const moves = (code: string) => s.DB.moves.filter((m: any) => m.stockId === of(code)[0].id).map((m: any) => ({ type: m.type, qty: m.qty, ref: m.ref, cost: m.cost }));
    return { s, of, moves };
  };
  const check = async () => {
    const { s, of, moves } = await moved();
    // EV-140: one product, the register's 100 plus the central table's 30, the central Min / Max. The register's cost
    // becomes the weighted average, as for any quantity received at another cost: (100 x 1,250 + 30 x 1,200) / 130.
    expect(of('EV-140')).toHaveLength(1);
    expect(of('EV-140')[0]).toMatchObject({ id: 'hqs140', qty: 130, cost: 1238.46, min: 5, max: 50 });
    expect(moves('EV-140')).toEqual([{ type: 'in', qty: 100, ref: 'ยอดยกมา', cost: 0 },
      { type: 'in', qty: 30, ref: 'ยกยอดจากคลังกลาง HQ เดิม', cost: 1200 }]);
    expect(s.DB.fifo.lots.filter((l: any) => l.stockId === 'hqs140').map((l: any) => ({ qty: l.qty, left: l.left, cost: l.cost })))
      .toContainEqual({ qty: 30, left: 30, cost: 1200 });
    // EV-150 and EV-160: new products of the register; a move for the one that has a quantity
    expect(of('EV-150')).toHaveLength(1);
    expect(of('EV-150')[0]).toMatchObject({ qty: 5, cost: 800, unit: 'ชิ้น' });
    expect(moves('EV-150')).toEqual([{ type: 'in', qty: 5, ref: 'ยกยอดจากคลังกลาง HQ เดิม', cost: 800 }]);
    expect(of('EV-160')).toHaveLength(1);
    expect(of('EV-160')[0]).toMatchObject({ qty: 0 });
    expect(moves('EV-160')).toEqual([]);
    expect(s.DB.dgHqStock).toEqual({ mig: '2026-10-13', n: 2, merged: 1, rows: { 'ev-140': 30, 'ev-150': 5, 'ev-160': 0 } });
    // the copy the branches read: the register's quantities, no cost
    expect(s.FR.hqLive).toBe(true);
    expect(s.FR.hqStock.map((h: any) => ({ code: h.code, qty: h.qty, min: h.min, max: h.max, cost: h.cost })))
      .toEqual([{ code: 'EV-140', qty: 130, min: 5, max: 50, cost: undefined }, { code: 'EV-150', qty: 5, min: 0, max: 0, cost: undefined },
        { code: 'EV-160', qty: 0, min: 0, max: 0, cost: undefined }]);
  };
  await check();

  // On the screens: the central stock at the franchise centre, and the product's card in menu 07.
  await page.getByRole('button', { name: '🏭 คลังกลาง HQ (Min-Max)' }).click();
  const central = page.locator('#frHqStockTbl');
  await expect(central.getByRole('row').filter({ hasText: 'EV-140' }).getByRole('spinbutton').first()).toHaveValue('130');
  await expect(central.getByRole('row').filter({ hasText: 'EV-150' }).getByRole('spinbutton').first()).toHaveValue('5');
  await page.getByRole('button', { name: 'เปิดทะเบียนสินค้าของ HQ (เมนู 07)' }).click();
  await page.getByRole('tab', { name: 'รายการสินค้าและรายงาน' }).click();
  await page.getByPlaceholder('พิมพ์คำค้น: รหัสอู่ / OEM / ชื่อสินค้า / แบรนด์').fill('EV-140');
  await page.keyboard.press('Enter');
  await page.getByText('EV-140', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'บัตรสินค้า' }).click();
  await expect(page.locator('#mCard').getByRole('row').filter({ hasText: 'ยกยอดจากคลังกลาง HQ เดิม' })).toHaveCount(1);
  await expect(page.locator('#mCard').getByRole('row').filter({ hasText: 'ยกยอดจากคลังกลาง HQ เดิม' })).toContainText('30');
  await page.getByRole('button', { name: 'ปิด', exact: true }).filter({ visible: true }).last().click();
  await page.locator('#mStock').getByRole('button', { name: 'ปิด', exact: true }).filter({ hasText: 'ปิด' }).click();

  // Signing in again moves nothing a second time.
  await signOut(page);
  await app.login('hq', '1234');
  await page.waitForTimeout(5000);   // the move runs 2.5 seconds after HQ signs in, and is looked at again every 4 seconds
  await app.settle();
  await check();
});
