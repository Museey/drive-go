// The rules of the staff tool tools/hq-cost-residue.mjs (HQ's cost left in old franchise requests); the database side is
// tests/db/hq-cost-residue.test.mjs.
//   node --test server/lib/hq-cost-residue.test.ts   (npm run test:unit)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { residueOf, without } from './hq-cost-residue.ts';

const branches = [{ id: 'B001' }, { id: 'B002', kind: 'fr' }];
const ship = { 'REQ-1': { items: [{ code: 'EV-140', qty: 10, hqCost: 1250, price: 1375 }] } };

test('a priced request whose line or amount still equals HQ\'s cost of the shipment is a finding; the price is not', () => {
  const reqs = [
    { key: 'a', data: { no: 'REQ-1', branchId: 'B002', status: 'received', kind: 'fr', amount: 12500, items: [{ code: 'ev-140 ', apQty: 10, cost: 1250 }] } },
    { key: 'b', data: { no: 'REQ-1', branchId: 'B002', status: 'received', kind: 'fr', amount: 13750, items: [{ code: 'EV-140', apQty: 10, cost: 1375 }] } },
  ];
  assert.deepEqual(residueOf(reqs, branches, ship), [
    { key: 'a', no: 'REQ-1', branch: 'B002', status: 'received', fields: ['items[0].cost', 'amount'], why: ['hq-cost'], fixable: ['items[0].cost', 'amount'] }]);
});

test('without HQ\'s shipping record a priced line is the price; a request never priced is HQ\'s cost, its amount too', () => {
  const reqs = [
    { key: 'a', data: { no: 'REQ-9', branchId: 'B002', status: 'received', kind: 'fr', amount: 100, items: [{ code: 'X', apQty: 1, cost: 100 }] } },
    { key: 'b', data: { no: 'REQ-8', branchId: 'B002', status: 'shipped', amount: 50, items: [{ code: 'X', apQty: 1, cost: 50 }, { code: 'Y', apQty: 0, cost: 7 }, { code: 'Z', apQty: 1, cost: 0 }] } },
    { key: 'c', data: { no: 'REQ-7', branchId: 'B003', status: 'received', items: [{ code: 'X', apQty: 1, cost: 50 }] } },   // not a branch of the chain any more
  ];
  assert.deepEqual(residueOf(reqs, branches, null), [
    { key: 'b', no: 'REQ-8', branch: 'B002', status: 'shipped', fields: ['items[0].cost', 'items[1].cost', 'amount'], why: ['no-price'], fixable: ['items[1].cost'] }]);
});

test('without() drops the named fields only, the order of the rest kept', () => {
  const r = { no: 'REQ-8', amount: 50, items: [{ code: 'X', cost: 50, apQty: 1 }, { code: 'Y', cost: 7 }], costed: true };
  assert.equal(JSON.stringify(without(r, ['items[0].cost', 'amount'])), '{"no":"REQ-8","items":[{"code":"X","apQty":1},{"code":"Y","cost":7}],"costed":true}');
  assert.equal(r.amount, 50, 'the original is not changed');
});
