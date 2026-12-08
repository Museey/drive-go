import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
// (also makes the new system the only target: TARGET is 'new' or the run stops, tests/support/config.mjs)
import { CONTEXT_OPTIONS, LAUNCH_OPTIONS } from './tests/support/config.mjs';

// The scenarios run against the new system (frontend/ + server/), the only target since the owner retired the legacy
// file as the referee (2026-12-07, docs/NOTES.md). Goldens are compared in every run and recorded only when asked for
// by name (below), from the new system, after the owner approved the change they show (CLAUDE.md rule 3).

// Every scenario in tests/scenarios runs; nothing may be left out. Scenarios of behaviour the legacy app does not have
// are listed in tests/intentional-changes.json ("added"), each with the owner's decision. Its "retired" list is the
// record of the scenarios replaced while the legacy app was the referee (some of them "added" ones replaced later):
// their files were deleted on 2026-12-08 with the owner's approval (docs/REFEREE-SWITCH.md).
const { added = [], retired = [] } = JSON.parse(readFileSync('tests/intentional-changes.json', 'utf8')) as
  { added?: { scenario: string; decision: string }[]; retired?: { scenario: string }[] };
const gone = new Set(retired.map(r => r.scenario));
for (const r of added) {
  if (!r.decision) throw new Error(`${r.scenario}: no approved decision given`);
  if (!gone.has(r.scenario) && !existsSync(`tests/scenarios/${r.scenario}`))
    throw new Error(`tests/intentional-changes.json: tests/scenarios/${r.scenario} does not exist`);
}

// Recording is never a side effect of a run: a golden is written only by `npm run test:record -- <file>…`
// (RECORD=1, --update-snapshots=all and the scenario files named) or by the workflow "Record screenshot goldens"
// (RECORD=1, --update-snapshots=changed, which keeps screenshots only). A normal run writes nothing, not even a
// golden that is missing. (Checked in the process started by hand; Playwright starts its workers without these arguments.)
const args = process.argv.slice(2);
const updating = args.some(a => a === '-u' || a.startsWith('--update-snapshots'));
if (updating && !process.env.RECORD)
  throw new Error('Goldens are recorded with `npm run test:record -- <scenario file>…` only, after the owner approved the change (CLAUDE.md rule 3).');
if (process.env.RECORD && !process.env.TEST_WORKER_INDEX) {
  if (!updating) throw new Error('RECORD=1 is for recording goldens: use `npm run test:record -- <scenario file>…`.');
  const everyGolden = args.some(a => a === '-u' || a === '--update-snapshots' || a === '--update-snapshots=all');
  const named = args.some(a => /(^|[\\/])S\d+[^\\/]*$|\.spec\.ts(:\d+)?$|^(\.[\\/])?tests[\\/]scenarios[\\/]?$/.test(a));
  if (everyGolden && !named)
    throw new Error('Name the scenario files to record: `npm run test:record -- tests/scenarios/S05-xxx.spec.ts` (`tests/scenarios` for all of them, on purpose).');
}

export default defineConfig({
  testDir: 'tests/scenarios',
  snapshotPathTemplate: '{testDir}/../golden/{testFileName}/{arg}{ext}',
  updateSnapshots: 'none',
  fullyParallel: true,
  timeout: 300_000,
  expect: { timeout: 15_000, toHaveScreenshot: { maxDiffPixels: 0 } },
  reporter: [['list']],
  use: { ...CONTEXT_OPTIONS, browserName: 'chromium', launchOptions: LAUNCH_OPTIONS, trace: 'retain-on-failure' },
  // Builds server/ and starts it with a throwaway database for the whole run (the workers open one shop per test in it).
  globalSetup: './tests/support/new-system-setup.mjs',
});
