// What the server does with LINE's webhook events, after it has answered LINE (PLAN-line-chatbot-2026-12-10.md).
// Step 2 (this file's first version): the events are read and checked, nothing is answered yet; step 4 adds the bot
// (น้องโก) and step 5 the team's buttons. A failure goes to the errors table with what failed only: never the chat's
// text or the LINE user id (the plan's "ความปลอดภัย").
import type pg from 'pg';
import { recordError } from './errors.ts';
import type { LineEvent } from './line-core.ts';

export type Handler = (e: LineEvent) => Promise<void>;

// Each event on its own: one that fails does not stop the others.
export async function handleEvents(db: () => pg.Pool, events: LineEvent[], handler: Handler): Promise<void> {
  for (const e of events) {
    if (e.kind === 'ignored') continue;
    try {
      await handler(e);
    } catch (err) {
      await recordError(db(), { source: 'server', path: '/api/line/webhook', message: `line ${e.kind}: ${(err as Error).message}`.slice(0, 300) }).catch(() => {});
    }
  }
}

// Until the bot is in (step 4): nothing is sent.
export const noBot: Handler = async () => {};
