// LINE's webhook (PLAN-line-chatbot-2026-12-10.md): LINE posts the customers' messages here. The signature is checked
// before the body is read as JSON; the answer is 200 at once and the work is done after it (LINE waits only a few
// seconds and sends again when it gets no answer). Without LINE_CHANNEL_SECRET the bot is off: 503. Without a way to
// get a token (LINE_CHANNEL_ID or LINE_CHANNEL_ACCESS_TOKEN) nothing is answered; without ANTHROPIC_API_KEY every
// question goes to the team (line-bot.ts). With the staff page on (STAFF_DATABASE_URL), staff linked to LINE hear of
// hand-overs and can press their buttons (line-staff.ts, through the staff page's pool: the app's role has no right
// on staff's tables).
import { after } from 'next/server';
import { pool } from '@/lib/db';
import { acceptWebhook } from '@/lib/line-core';
import { bot, handleEvents, noBot } from '@/lib/line-bot';
import { canSend, lineConfig } from '@/lib/line';
import { ask, claudeOn } from '@/lib/help';
import { notifyHandoff, staffLine } from '@/lib/line-staff';
import { staffPageOn, staffPool } from '@/lib/staff';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const line = lineConfig();
  const got = await acceptWebhook(req, line.secret);
  if ('status' in got) return new Response(null, { status: got.status });
  if (got.events.length) {
    const staff = staffPageOn();
    const handler = canSend(line) ? bot({ db: pool(), line, ask: claudeOn() ? ask : null,
      notify: staff ? async h => { await notifyHandoff(staffPool(), line, h); } : async () => {},
      staff: staff ? staffLine(staffPool()) : undefined }) : noBot;
    after(() => handleEvents(pool, got.events, handler));
  }
  return new Response(null, { status: 200 });
}
