import { test, expect } from '../support/test';

// Owner's order 2026-12-06 (round 33, "แก้ 4"): in the quotation window, choosing another customer sets the price level
// to that customer's (level A when the customer has none, round 32) AND gives the stock lines already on the paper that
// level's price, exactly as choosing the level by hand does. Before the fix the level box changed but the lines kept the
// old level's prices. Labour lines and lines that are not from the stock register are not touched.
test('S578 ระบบใหม่: ใบเสนอราคา เปลี่ยนลูกค้าแล้วราคาอะไหล่ในรายการคิดใหม่ตามระดับราคาของลูกค้า (ไม่ตั้งระดับ = ราคา A)', async ({ page, app }) => {
  test.slow();
  await app.loginAsOwner();
  await page.getByRole('button', { name: /^03 ใบเสนอราคา/ }).click();
  await page.getByRole('tab', { name: 'ค้นหาข้อมูล' }).click();
  await page.getByText('MA-QT261000001', { exact: true }).filter({ visible: true }).first().click();
  await expect(page.locator('#qPrev')).toContainText('MA-QT261000001');
  await page.waitForTimeout(400);

  // Two other customers: one on level C, one with no level. The quotation's stock lines must have prices that differ by level.
  const setup = await page.evaluate(`(() => {
    const others = DB.cust.filter(c => c.id !== Q.custId);
    const c = others[0], none = others[1];
    c.tier = 'C'; none.tier = '';
    const parts = Q.items.filter(it => it.type === 'part' && it.stockId && DB.stock.some(s => s.id === it.stockId));
    return { cName: custName(c), noneName: custName(none), parts: parts.length,
      differ: parts.some(it => { const s = DB.stock.find(x => x.id === it.stockId); return priceByTier(s, 'A') !== priceByTier(s, 'C'); }) };
  })()`) as { cName: string; noneName: string; parts: number; differ: boolean };
  expect(setup.parts).toBeGreaterThan(0);
  expect(setup.differ).toBe(true);

  // what the paper holds now: the level, and whether every stock line is at that level's price
  const paper = () => page.evaluate(`(() => {
    const parts = Q.items.filter(it => it.type === 'part' && it.stockId && DB.stock.some(s => s.id === it.stockId));
    const at = t => parts.every(it => Number(it.price) === Number(priceByTier(DB.stock.find(s => s.id === it.stockId), t)));
    return { tier: Q.tier, box: document.getElementById('qTier').value, atA: at('A'), atC: at('C'),
      others: JSON.stringify(Q.items.filter(it => !parts.includes(it)).map(it => [it.type, it.name, it.price])) };
  })()`) as Promise<{ tier: string; box: string; atA: boolean; atC: boolean; others: string }>;
  const others0 = (await paper()).others;

  const cust = page.getByPlaceholder('พิมพ์ชื่อ / เบอร์โทร / ทะเบียนรถ').filter({ visible: true }).first();
  const choose = async (name: string) => {
    await page.getByRole('button', { name: 'ล้างลูกค้าที่เลือก' }).click();
    await cust.fill(name.split(' · ')[0]);
    await cust.press('Enter');
    await expect.poll(async () => (await cust.inputValue()).startsWith(name.split(' · ')[0])).toBe(true);
  };

  // 1 · the customer on level C: the box says C and the stock lines are at level C prices
  await choose(setup.cName);
  let p = await paper();
  expect(p).toMatchObject({ tier: 'C', box: 'C', atC: true, atA: false });
  expect(p.others).toBe(others0);

  // 2 · the customer with no level: level A, the stock lines back at level A prices
  await choose(setup.noneName);
  p = await paper();
  expect(p).toMatchObject({ tier: 'A', box: 'A', atA: true, atC: false });
  expect(p.others).toBe(others0);

  // 3 · back to the level C customer, then "ล้างลูกค้าที่เลือก" alone: no customer = level A prices
  await choose(setup.cName);
  expect(await paper()).toMatchObject({ tier: 'C', atC: true });
  await page.getByRole('button', { name: 'ล้างลูกค้าที่เลือก' }).click();
  p = await paper();
  expect(p).toMatchObject({ tier: 'A', box: 'A', atA: true, atC: false });
  expect(p.others).toBe(others0);
});
