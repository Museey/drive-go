// Proves the referees work, on the new system (the only target): runs S11 as it is, which must pass, and then once
// per deliberate breakage of the app (tests/support/sabotage.mjs), each of which must fail on the golden of the
// matching referee and on no other golden. Exit code 0 = every breakage was caught.
//
// SKIP_SCREENS=1 (a machine whose Chromium is not CI's, tests/support/test.ts): the screenshot referee is switched
// off there, so its breakage cannot be proven and is reported as not checked (exit code 2). CI never sets it.
//   node tools/selfcheck.mjs [--output=<folder>]   (a folder of one's own for Playwright's results)
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const SPEC = 'tests/scenarios/S11-approve-pending-quotation.spec.ts';
const GOLDENS = readdirSync(new URL(`../tests/golden/${SPEC.split('/').pop()}/`, import.meta.url));
const CASES = [
  ['skip-audit', 'approve-quote-state.json', 'ข้อมูลที่เปลี่ยน (state)'],
  ['recolor-title', 'quote-pending.png', 'ภาพหน้าจอ'],
  ['reword-message', 'flow.json', 'ลำดับขั้นตอนและข้อความ'],
];
const noScreens = !!process.env.SKIP_SCREENS;
const output = process.argv.find(a => a.startsWith('--output='));

function run(sabotage, env = {}) {
  const r = spawnSync('npx', ['playwright', 'test', SPEC, '--reporter=line', ...output ? [`${output}/${sabotage || 'clean'}`] : []], {
    env: { ...process.env, ...env, ...sabotage ? { SABOTAGE: sabotage } : {} }, encoding: 'utf8',
  });
  return { status: r.status, out: r.stdout + r.stderr };
}

// Without a breakage the scenario passes, so a failure below comes from the breakage. (This run builds server/;
// the others use that build.)
const clean = run('');
if (clean.status !== 0) {
  console.log(clean.out);
  console.log(`ตรวจไม่ได้: ${SPEC} ไม่ผ่านตั้งแต่ยังไม่ได้ทำให้ระบบพัง`);
  process.exit(1);
}
console.log(`ผ่าน        (ยังไม่ได้ทำให้พัง) ${SPEC}`);

let ok = true, unchecked = 0;
for (const [name, golden, referee] of CASES) {
  if (noScreens && golden.endsWith('.png')) {
    unchecked++;
    console.log(`ไม่ได้ตรวจ   ${name.padEnd(15)} → กรรมการ${referee} (${golden}): SKIP_SCREENS ปิดกรรมการภาพหน้าจอ ตรวจได้ใน CI เท่านั้น`);
    continue;
  }
  const r = run(name, { NO_BUILD: '1' });
  // The run names the golden of its own referee, and no golden of another referee.
  const others = GOLDENS.filter(g => g !== golden && r.out.includes(g));
  const caught = r.status !== 0 && r.out.includes(golden) && !others.length;
  ok &&= caught;
  console.log(`${caught ? 'จับได้    ' : 'จับไม่ได้ '}  ${name.padEnd(15)} → กรรมการ${referee} (${golden})${others.length ? ` · ล้มที่ ${others.join(', ')} ด้วย` : ''}`);
  if (!caught) console.log(r.out.split('\n').slice(-40).join('\n'));
}
process.exit(!ok ? 1 : unchecked ? 2 : 0);
