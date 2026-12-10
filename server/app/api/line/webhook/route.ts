// LINE's webhook (PLAN-line-chatbot-2026-12-10.md): LINE posts the customers' messages here. The signature is checked
// before the body is read as JSON; the answer is 200 at once and the work is done after it (LINE waits only a few
// seconds and sends again when it gets no answer). Without LINE_CHANNEL_SECRET the bot is off: 503.
import { after } from 'next/server';
import { pool } from '@/lib/db';
import { acceptWebhook } from '@/lib/line-core';
import { handleEvents, noBot } from '@/lib/line-bot';
import { lineConfig } from '@/lib/line';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const got = await acceptWebhook(req, lineConfig().secret);
  if ('status' in got) return new Response(null, { status: got.status });
  if (got.events.length) after(() => handleEvents(pool, got.events, noBot));
  return new Response(null, { status: 200 });
}
