import { json } from '@/lib/api';
import { canSend, lineConfig } from '@/lib/line';
import { lineLinkOf, newLinkCode, unlinkLine } from '@/lib/line-staff';
import { body, inTx, staffApi, staffLog } from '@/lib/staff-api';

export const dynamic = 'force-dynamic';

// "LINE ของฉัน" on บัญชีของฉัน (lib/line-staff.ts): whether this staff member's LINE is linked, and whether LINE is set up.
export async function GET(req: Request) {
  return staffApi(req, 'signed-in', async ({ db, s }) => json({ linked: await lineLinkOf(db, s!.staff.id), line: canSend(lineConfig()) }));
}

// code (a new one-time code to type in the OA's chat; an earlier unused one stops working) | unlink.
export async function POST(req: Request) {
  return staffApi(req, 'signed-in', async ({ db, s, address }) => {
    const b = await body(req);
    if (b instanceof Response) return b;
    return inTx(db, async c => {
      const note = staffLog(c, s!, address);
      if (b.action === 'code') {
        const r = await newLinkCode(c, s!.staff.id);
        await note('line-link-code', { until: r.until });
        return json(r);
      }
      if (b.action === 'unlink') {
        const done = await unlinkLine(c, s!.staff.id);
        if (done) await note('line-unlink', {});
        return json({ ok: done });
      }
      return json({ error: 'action: code or unlink' }, 400);
    });
  });
}
