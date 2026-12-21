import { json } from '@/lib/api';
import { body, staffApi } from '@/lib/staff-api';
import { actorOf } from '@/lib/staff';
import { decideSignup } from '@/lib/signup';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

// approve (opens the shop with the fields of "เปิดร้านใหม่" and e-mails the sign-in) | reject (with a note); one decision
// per request whoever presses first, here or in LINE (lib/signup.ts decideSignup), with its line in staff_log.
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return staffApi(req, 'signed-in', async ({ db, s, address }) => {
    const b = await body(req);
    if (b instanceof Response) return b;
    const n = Number(id);
    if (!Number.isSafeInteger(n) || n < 1) return json({ error: 'no such request' }, 400);
    const who = { login: s!.staff.login, actor: actorOf(s!), address, via: 'web' as const };
    if (b.action === 'approve') return json(await decideSignup(db, n, { action: 'approve', fields: b }, who));
    if (b.action === 'reject') return json(await decideSignup(db, n, { action: 'reject', note: String(b.note ?? '') }, who));
    return json({ error: 'action: approve or reject' }, 400);
  });
}
