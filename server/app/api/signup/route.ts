// The sign-up form of the landing page (server/site/index.html #contact, the owner's request of 2026-11-20): a garage
// asks for a trial shop; the request waits for staff on the staff web page (server/lib/signup.ts). Anyone may send,
// SIGNUP_LIMIT an hour from one address; the answer says nothing but kept or what to fix. Staff linked to LINE hear of
// it after the answer (line-staff.ts notifySignups): LINE being down never fails the form.
import { after } from 'next/server';
import { clientAddress, json, readJson } from '@/lib/api';
import { pool } from '@/lib/db';
import { recordError } from '@/lib/errors';
import { canSend, lineConfig } from '@/lib/line';
import { notifySignups } from '@/lib/line-staff';
import { addSignup, allowSignup } from '@/lib/signup';
import { staffPageOn, staffPool } from '@/lib/staff';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const b = await readJson<Record<string, unknown>>(req, 16 * 1024);
  if (b instanceof Response) return b;
  if (!allowSignup(clientAddress(req))) return json({ error: 'too-many' }, 429);
  try {
    const { kept } = await addSignup(pool(), b, { address: clientAddress(req), agent: req.headers.get('user-agent') ?? '' });
    const line = lineConfig();
    if (kept && staffPageOn() && canSend(line)) after(() => notifySignups(staffPool(), line).catch(e =>
      recordError(pool(), { source: 'server', path: '/api/signup', message: `line staff signup: ${(e as Error).message}`.slice(0, 300) }).catch(() => {})));
    return json({ ok: true });
  } catch (e) {
    const err = e as Error & { status?: number };
    if (err.status === 400) return json({ error: err.message }, 400);
    throw e;
  }
}
