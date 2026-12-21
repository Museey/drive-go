// น้องโก's tables removed by age (PLAN-line-chatbot-2026-12-10.md "ข้อมูล", 0017_line_help.sql), in the nightly job:
// chats 24 hours after the last message, counters after 2 days, hand-overs after 7, the log after 90, event ids after 1;
// staff's link codes after a day and their buttons' tokens after BUTTON_DAYS (0018_line_staff.sql).
import type pg from 'pg';
import { KEEP } from './help-core.ts';
import { BUTTON_DAYS } from './line-staff.ts';

export async function purgeHelp(db: pg.Pool | pg.ClientBase): Promise<Record<string, number>> {
  const gone = async (sql: string, v: unknown[]) => (await db.query(sql, v)).rowCount ?? 0;
  return {
    chats: await gone('delete from line_chat where updated_at < now() - make_interval(hours => $1)', [KEEP.chatHours]),
    counters: await gone("delete from line_quota where day < (now() at time zone 'Asia/Bangkok')::date - $1::int", [KEEP.quotaDays]),
    handoffs: await gone('delete from line_handoff where at < now() - make_interval(days => $1)', [KEEP.handoffDays]),
    log: await gone('delete from help_log where at < now() - make_interval(days => $1)', [KEEP.logDays]),
    events: await gone('delete from line_events where at < now() - make_interval(days => $1)', [KEEP.eventDays]),
    'staff codes': await gone('delete from staff_line_codes where at < now() - make_interval(days => $1)', [1]),
    'staff buttons': await gone('delete from line_action_tokens where at < now() - make_interval(days => $1)', [BUTTON_DAYS]),
  };
}
