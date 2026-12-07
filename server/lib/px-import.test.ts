// The CSV imports' line in staff_log carries what the server counted, never the browser's numbers
// (lib/px-import.ts; docs/TEAM-RETURN-2026-12-06.md 4.8).
//
//   npm run test:unit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDLE_MS, addChunk, importDetail, takeTally } from './px-import.ts';

test('the chunks of one import are added up per staff member and list', () => {
  const t = 1_800_000_000_000;
  assert.equal(addChunk('amy:catalog', 2000, { added: 1500, updated: 400, same: 90, skipped: 10 }, t), null);
  assert.equal(addChunk('amy:catalog', 500, { added: 0, updated: 1, same: 499, skipped: 0 }, t + 1000), null);
  assert.equal(addChunk('bob:catalog', 3, { added: 3, updated: 0, same: 0, skipped: 0 }, t), null);
  assert.equal(addChunk('amy:library', 1, { added: 0, updated: 0, same: 0, skipped: 1 }, t), null);
  const sum = takeTally('amy:catalog');
  assert.deepEqual(importDetail('parts.csv', sum), { file: 'parts.csv', rows: 2500, added: 1500, updated: 401, same: 589, skipped: 10, chunks: 2, counted: 'server' });
  assert.equal(takeTally('amy:catalog'), null, 'taken once');
  assert.deepEqual(importDetail('x\n.csv', null), { file: 'x .csv', counted: false }, 'nothing counted: no numbers at all');
  assert.equal(takeTally('bob:catalog')!.added, 3);
  assert.equal(takeTally('amy:library')!.skipped, 1);
});

test('an import that was never finished is handed back when the next one starts, not added to it', () => {
  const t = 1_800_000_000_000;
  addChunk('amy:techspec', 10, { added: 10, updated: 0, same: 0, skipped: 0 }, t);
  assert.equal(addChunk('amy:techspec', 10, { added: 5, updated: 5, same: 0, skipped: 0 }, t + IDLE_MS), null, 'still the same import');
  const stale = addChunk('amy:techspec', 7, { added: 7, updated: 0, same: 0, skipped: 0 }, t + 2 * IDLE_MS + 1);
  assert.deepEqual(importDetail('', stale, true), { file: '', rows: 20, added: 15, updated: 5, same: 0, skipped: 0, chunks: 2, counted: 'server', unfinished: true });
  assert.deepEqual(importDetail('new.csv', takeTally('amy:techspec')), { file: 'new.csv', rows: 7, added: 7, updated: 0, same: 0, skipped: 0, chunks: 1, counted: 'server' });
});
