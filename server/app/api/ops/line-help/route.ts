import { json } from '@/lib/api';
import { body, inTx, staffApi, staffLog } from '@/lib/staff-api';
import { actorOf } from '@/lib/staff';
import { approveAnswer, closeHandoff, helpOverview, removeApproved } from '@/lib/help-staff';

export const dynamic = 'force-dynamic';

// The tab "ผู้ช่วย LINE" (lib/help-staff.ts): the day's counts and cost, the chats left to the team, the log, the
// frequent questions and the approved answers.
export async function GET(req: Request) {
  return staffApi(req, 'signed-in', async ({ db }) => json(await helpOverview(db)));
}

// close (a hand-over: the bot answers that person again) | approve (an answer Claude reads from now on) | unapprove.
export async function POST(req: Request) {
  return staffApi(req, 'signed-in', async ({ db, s, address }) => {
    const b = await body(req);
    if (b instanceof Response) return b;
    const id = Number(b.id);
    return inTx(db, async c => {
      const note = staffLog(c, s!, address);
      if (b.action === 'close') {
        if (!Number.isSafeInteger(id)) return json({ error: 'no such item' }, 400);
        const done = await closeHandoff(c, id, actorOf(s!));
        if (done) await note('line-handoff-close', { id });
        return json({ ok: done });
      }
      if (b.action === 'approve') {
        const n = await approveAnswer(c, b, actorOf(s!));
        await note('line-help-approve', { id: n, fromLog: b.fromLog ?? null });
        return json({ ok: true, id: n });
      }
      if (b.action === 'unapprove') {
        if (!Number.isSafeInteger(id)) return json({ error: 'no such item' }, 400);
        const done = await removeApproved(c, id);
        if (done) await note('line-help-unapprove', { id });
        return json({ ok: done });
      }
      return json({ error: 'action: close, approve or unapprove' }, 400);
    });
  });
}
