// Screen names the owner ordered changed after the goldens were recorded (owner 2026-12-05 "ทำทาง ก": one table, here,
// instead of one replacement scenario per scenario that only walks past such a name). The flow referee reads each
// new name as the golden's old one; everything else on the screen is still compared.
//   [new name on the screen, name in the goldens, the owner's order]
export const RENAMED = [
  ['07 รายการสินค้าคงคลัง', '07 สต๊อกอะไหล่', 'TEAM-CHANGES.md 5.1 (round 5): menu 07 is named for what it lists'],
  ['6 · บันทึกรายจ่าย', '6 · อื่น ๆ', 'TEAM-CHANGES.md section 5 item 8: tab 6 of menu 06'],
];
// Tabs the new screens add next to a menu the goldens already name (the menu itself is still compared):
//   [tab, the open menu it belongs to (prefix)]
export const ADDED_TABS = [
  ['ตั้งค่าองค์กร', '10 ตั้งค่าอ'],
];
// Data the new screens keep that the legacy app never had, left out of the data referee (stateDiff): the audit log of
// who opened / printed / changed what (TEAM-CHANGES.md 5.11, rounds 15-16). Its own behaviour needs scenarios of its own.
export const UNCOMPARED_DB_KEYS = ['dgAudit'];

// Scenarios that run on both targets name such a screen text once, as the legacy app shows it (the goldens' name), and
// get the text of the app under test: uiName('07 สต๊อกอะไหล่'), uiName('สต๊อกอะไหล่') (the label of a left menu alone,
// without its two-digit number), uiName(/^07 สต๊อกอะไหล่/). The same table as the flow referee: on the legacy app
// nothing is renamed, on the new system only what RENAMED lists.
const TARGET = process.env.TARGET || 'legacy';
const bare = s => s.replace(/^\d\d /, '');
// [name in the goldens, new name], longest first; a left menu also by its label alone (only as the whole text).
const NAMES = RENAMED.map(([now, was]) => [was, now]);
const LABELS = new Map(RENAMED.filter(([now, was]) => bare(was) !== was && bare(now) !== now).map(([now, was]) => [bare(was), bare(now)]));
export const renamedOnTarget = TARGET === 'new';
export function uiName(legacyText) {
  if (!renamedOnTarget) return legacyText;
  if (legacyText instanceof RegExp) {
    const source = NAMES.reduce((x, [was, now]) => x.split(was).join(now), legacyText.source);
    return new RegExp(source, legacyText.flags);
  }
  if (LABELS.has(legacyText)) return LABELS.get(legacyText);
  return NAMES.reduce((x, [was, now]) => x.split(was).join(now), legacyText);
}
