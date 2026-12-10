// Playwright global setup: starts the new system once for the
// whole run (tools/serve-new.mjs) and tells the workers where its database is,
// so each test can open its own shop (new-shop.mjs). Stops it at the end.
import { startNewSystem } from '../../tools/serve-new.mjs';
import { FIXED_NOW } from './config.mjs';
import { lineEnv, lineMock } from './line-mock.ts';
import { claudeMock } from './claude-mock.ts';

export default async function setup() {
  // The server counts licences (task 3.15) on the day the browsers' clock is fixed at, not the real one:
  // the fixtures' licences would otherwise run out one day and every test shop turn read-only.
  process.env.DRIVEGO_TODAY = FIXED_NOW.slice(0, 10);
  process.env.DRIVEGO_TEST_SERVER = '1';
  // น้องโก (the LINE helper) talks to a mock LINE and a mock Claude, never the real ones (PLAN-line-chatbot-2026-12-10.md):
  // the server gets their addresses, the scenarios too (TEST_LINE_MOCK, TEST_CLAUDE_MOCK; S670).
  const line = await lineMock();
  const claude = await claudeMock();
  Object.assign(process.env, lineEnv(line), { ANTHROPIC_API_KEY: 'sk-ant-test-not-real', ANTHROPIC_BASE_URL: claude.url,
    TEST_LINE_MOCK: line.url, TEST_CLAUDE_MOCK: claude.url });
  const sys = await startNewSystem({ build: !process.env.NO_BUILD, quiet: true });
  process.env.DRIVEGO_OWNER_DB = sys.ownerUrl;
  return async () => { await sys.stop(); await line.close(); await claude.close(); };
}
