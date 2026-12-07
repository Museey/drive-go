// Shared settings for the test harness and the tools that build its fixtures.
// Plain JS so both the TypeScript tests and the Node tools can import it.

// Every test runs at this moment. Dates inside the demo data, document numbers
// (MA-SA2610…) and debt ages are all computed from "today", so it must not move.
export const FIXED_NOW = '2026-10-13T09:00:00+07:00';

// The fixture is built one hour earlier on the same day, so records a test
// creates are always newer than the fixture's (the app orders FIFO lots and
// builds ids from Date.now()).
export const FIXTURE_NOW = '2026-10-13T08:00:00+07:00';

// Math.random is replaced by a seeded generator so record ids (uid()) and
// generated codes come out the same on every run. The fixture tool and the
// tests use different seeds, and every page load in a tab continues with a new
// seed, so ids made during a test never repeat ids already in the fixture.
export const FIXTURE_SEED = 20261013;
export const TEST_SEED = 1013;

// The app under test is the new system (frontend/ + server/), and nothing else: the owner retired the legacy file as
// the referee on 2026-12-07 (docs/NOTES.md, docs/REFEREE-SWITCH.md). TARGET is kept only because scenarios and tools
// written while there were two targets still read it; it is always 'new'.
if (process.env.TARGET && process.env.TARGET !== 'new')
  throw new Error(`TARGET=${process.env.TARGET}: the new system is the only target (owner 2026-12-07, docs/REFEREE-SWITCH.md).`);
process.env.TARGET = 'new';

// (LEGACY_PORT, LEGACY_ORIGIN, legacyApp…: names from the time the legacy file was the app under test. LEGACY_ORIGIN is
// where the new system runs in a test run; LEGACY_URL is the legacy file itself, for the tools that still read it.)
// Every test run and every tool serves the app on its own port, so
// runs on the same machine never stop each other's server. The first process
// picks the port and its children (Playwright workers, serve.mjs) inherit it.
// Set LEGACY_PORT yourself to reuse a server you started by hand.
// Next.js refuses 5060 and 5061 (SIP), which are in this range: the new system would not start (seen 2026-11-09).
if (!process.env.LEGACY_PORT) process.env.LEGACY_PORT = String([4200 + Math.floor(Math.random() * 1500)].map(p => p === 5060 || p === 5061 ? p + 2 : p)[0]);
export const PORT = Number(process.env.LEGACY_PORT);
export const LEGACY_ORIGIN = `http://127.0.0.1:${PORT}`;
export const LEGACY_URL = `${LEGACY_ORIGIN}/DRIVEGO_TRIAL_v24.html`;
// The new system (server/, tools/serve-new.mjs) runs on the same port; a
// shop's screens are at /<shop code>/ (each test opens its own shop).

// Browser context settings shared by tests and fixtures. Timezone matters: the
// app turns "now" into local dates, so the fixture and the tests must agree.
export const CONTEXT_OPTIONS = {
  viewport: { width: 1280, height: 800 },
  locale: 'th-TH',
  timezoneId: 'Asia/Bangkok',
};

// How Chromium is started, by tests and tools alike. Without the switch, the
// headless browser takes its text hinting from the machine: unhinted on the
// one the screenshot goldens were recorded on, fully hinted (glyphs snapped to
// whole pixels) in CI's container, which changes every line of text in every
// screenshot (task T11, NOTES.md). Naming it keeps text the same everywhere.
// CHROMIUM_PATH: a machine whose Chromium is not the one Playwright pins (a cloud
// session's preinstalled browser). Screenshots taken there may differ from CI's.
export const LAUNCH_OPTIONS = {
  args: ['--font-render-hinting=none'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
};

// Owner accounts of the fixtures (the demo accounts the legacy login screen printed) of each package
// (?package=biz|prox|franchise). Franchise signs in as head office (HQ).
export const OWNERS = {
  biz: { user: 'dg1688', pass: '123456' },
  prox: { user: 'dg1688', pass: '123456' },
  franchise: { user: 'hq', pass: '1234' },
};
export const OWNER = OWNERS.biz;

// Runs in the page before any app script.
export function seedRandomInitScript(seed) {
  let run = 0;
  try {
    run = Number(sessionStorage.getItem('__seedRun') || 0);
    sessionStorage.setItem('__seedRun', String(run + 1));
  } catch (e) {}
  let s = (seed + run * 0x9e3779b9) >>> 0;
  // mulberry32
  Math.random = function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
