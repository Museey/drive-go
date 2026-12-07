// Deliberate breakages used only by `npm run selfcheck` to prove each referee
// notices a change of its own kind in the app under test (the new system: each
// runs in the shop's page as the server serves it). Never set SABOTAGE in a
// normal run. The scenario and the goldens they are aimed at are named in
// tools/selfcheck.mjs.
export const SABOTAGE = {
  // Referee 1 (state): the action stops writing its audit-log entry.
  'skip-audit': () => addEventListener('load', () => { window.logAudit = function () {}; }),
  // Referee 2 (screenshot): the title of an open window turns red.
  'recolor-title': () => addEventListener('load', () => {
    const s = document.createElement('style');
    s.textContent = '[id^="m"].on h2, [id^="m"].on h3 { color: #d00 !important; }';
    document.head.append(s);
  }),
  // Referee 3 (flow): a message shown to the user is worded differently.
  'reword-message': () => addEventListener('load', () => {
    const t = document.getElementById('toast');
    new MutationObserver(() => {
      if (t.textContent.startsWith('บันทึกใบเสนอราคา ')) t.textContent = t.textContent.replace('บันทึกใบเสนอราคา ', 'เก็บใบเสนอราคา ');
    }).observe(t, { childList: true });
  }),
};
