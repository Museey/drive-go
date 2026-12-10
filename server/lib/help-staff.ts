// The tab "ผู้ช่วย LINE" of the staff web page (PLAN-line-chatbot-2026-12-10.md "ทีมเห็นอะไร"): what น้องโก was asked
// and answered, the chats left to the team, and the answers staff approve ("ใช้คำตอบนี้": added to what Claude reads at
// once, no deploy). Runs as drivego_staff (0017_line_help.sql): no chat, no LINE user id is read here.
import type pg from 'pg';
import { canSend, lineConfig } from './line.ts';
import { claudeOn } from './help.ts';

type Q = Pick<pg.ClientBase, 'query'>;
const bad = (message: string) => Object.assign(new Error(message), { status: 400 });

export async function helpOverview(db: Q, env: Record<string, string | undefined> = process.env) {
  const days = (await db.query(`select to_char(at at time zone 'Asia/Bangkok', 'YYYY-MM-DD') as day, count(*)::int as asked,
      count(*) filter (where action = 'answer')::int as answered, count(*) filter (where action = 'ask')::int as asked_back,
      count(*) filter (where action = 'handoff')::int as handed, count(*) filter (where action in ('error', 'limit'))::int as failed,
      count(*) filter (where confused)::int as confused, count(*) filter (where model like 'claude-opus%')::int as opus,
      coalesce(sum(cost_usd), 0)::float as cost_usd
    from help_log where at > now() - interval '14 days' group by 1 order by 1 desc`)).rows;
  const open = (await db.query(`select id, at, until, reason, team_note as note from line_handoff
    where closed_at is null and until > now() order by at desc limit 100`)).rows;
  const log = (await db.query(`select id, at, question, had_image as "hadImage", image_note as "imageNote", answer, action, reason, model, round, confused
    from help_log order by id desc limit 200`)).rows;
  const frequent = (await db.query(`select lower(btrim(question)) as question, count(*)::int as n,
      count(*) filter (where action <> 'answer' or confused)::int as missed
    from help_log where at > now() - interval '30 days' and btrim(question) <> '' group by 1 having count(*) > 1 order by n desc, 1 limit 20`)).rows;
  const approved = (await db.query(`select id, question, answer, by_staff as "by", at from help_approved order by id desc`)).rows;
  return { on: { line: canSend(lineConfig(env)), claude: claudeOn(env) }, days, open, log, frequent, approved };
}

// "ตอบเสร็จแล้ว ให้บอตตอบต่อ": the bot answers that person again.
export async function closeHandoff(db: Q, id: number, actor: string): Promise<boolean> {
  const r = await db.query(`update line_handoff set closed_at = now(), closed_by = $2 where id = $1 and closed_at is null returning id`, [id, actor]);
  return !!r.rowCount;
}

// "ใช้คำตอบนี้" (from a question in the log, edited or not) or an answer staff write themselves.
export async function approveAnswer(db: Q, a: { question?: unknown; answer?: unknown; fromLog?: unknown }, actor: string): Promise<number> {
  const question = String(a.question ?? '').trim().slice(0, 500);
  const answer = String(a.answer ?? '').trim().slice(0, 2000);
  if (!question) throw bad('question is required');
  if (!answer) throw bad('answer is required');
  const from = Number(a.fromLog);
  const r = await db.query<{ id: string }>(`insert into help_approved (question, answer, by_staff, from_log) values ($1, $2, $3, $4) returning id`,
    [question, answer, actor, Number.isSafeInteger(from) && from > 0 ? from : null]);
  return Number(r.rows[0].id);
}

export async function removeApproved(db: Q, id: number): Promise<boolean> {
  return !!(await db.query('delete from help_approved where id = $1', [id])).rowCount;
}
