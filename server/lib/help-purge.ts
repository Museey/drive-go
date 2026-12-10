// น้องโก's tables removed by age (PLAN-line-chatbot-2026-12-10.md "ข้อมูล", 0017_line_help.sql), in the nightly job:
// chats 24 hours after the last message, counters after 2 days, hand-overs after 7, the log after 90, event ids after 1.
import type pg from 'pg';
import { KEEP } from './help-core.ts';

export async function purgeHelp(db: pg.Pool | pg.ClientBase): Promise<Record<string, number>> {
  const gone = async (sql: string, v: unknown[]) => (await db.query(sql, v)).rowCount ?? 0;
  return {
    chats: await gone('delete from line_chat where updated_at < now() - make_interval(hours => $1)', [KEEP.chatHours]),
    counters: await gone("delete from line_quota where day < (now() at time zone 'Asia/Bangkok')::date - $1::int", [KEEP.quotaDays]),
    handoffs: await gone('delete from line_handoff where at < now() - make_interval(days => $1)', [KEEP.handoffDays]),
    log: await gone('delete from help_log where at < now() - make_interval(days => $1)', [KEEP.logDays]),
    events: await gone('delete from line_events where at < now() - make_interval(days => $1)', [KEEP.eventDays]),
  };
}
