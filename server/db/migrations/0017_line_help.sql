-- น้องโก, the LINE helper (PLAN-line-chatbot-2026-12-10.md "ข้อมูล"): what the webhook keeps about a chat, how many
-- questions were asked, who the bot leaves to the team, and a log of questions and answers for staff (no LINE user id).
-- Not a shop's data: the webhook runs as drivego_app (the same pool as the shops' app) and staff read the log on /ops.
-- Every table is removed by age in the nightly job (server/lib/nightly.ts): chats 24 hours after the last message,
-- counters 2 days, hand-overs 7 days, the log 90 days, webhook event ids 1 day. Pictures are never kept.

-- One row per LINE user: the last few messages (text only) the bot sends back to Claude as the chat so far.
create table line_chat (
  user_id text primary key check (user_id ~ '^U[0-9a-f]{32}$'),
  messages jsonb not null default '[]'::jsonb,       -- [{"role":"user"|"assistant","text":"..."}], the last 10
  round smallint not null default 1 check (round between 1 and 3),  -- 1 Sonnet, 2 Opus, 3 the team
  last_log bigint,                                    -- help_log.id of the bot's last answer (to mark "ยังไม่เข้าใจ")
  noticed_at timestamptz,                             -- when the "น้องโกเป็น AI" line was last added
  updated_at timestamptz not null default now()
);

-- Questions a day: one row per person (who = sha256 of the user id, never the id) and one for everyone (who = '*').
create table line_quota (
  day date not null,
  who text not null check (who = '*' or who ~ '^[0-9a-f]{64}$'),
  n integer not null default 0,
  primary key (day, who)
);

-- A chat the bot left to the team: the bot keeps quiet with this person until `until`, until staff close it, or until
-- the customer asks น้องโก again. team_note is the bot's one-line summary (no name, phone, e-mail, plate or shop code).
create table line_handoff (
  id bigint generated always as identity primary key,
  user_id text not null check (user_id ~ '^U[0-9a-f]{32}$'),
  at timestamptz not null default now(),
  until timestamptz not null,
  reason text not null check (reason in ('money', 'broken', 'login', 'tax', 'complaint', 'human', 'unknown', 'confused', 'limit', 'error')),
  team_note text not null default '',
  closed_at timestamptz,
  closed_by text                                      -- a staff user name, or 'customer' (ถามน้องโกต่อ)
);
create index line_handoff_user on line_handoff (user_id, at desc);

-- Questions and answers for staff (the tab "ผู้ช่วย LINE"): no LINE user id. The question is kept with phone
-- numbers, e-mail addresses and licence plates taken out (help-core.ts scrub; names cannot be found that way); the
-- picture is never kept, only what Claude saw in it.
create table help_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  question text not null default '',
  had_image boolean not null default false,
  image_note text not null default '',
  answer text not null default '',
  action text not null check (action in ('answer', 'ask', 'handoff', 'error', 'limit')),
  reason text not null default '',
  model text not null default '',
  round smallint not null default 1,
  confused boolean not null default false,            -- the customer pressed "ยังไม่เข้าใจ" after this answer
  help_version text not null default '',
  tokens jsonb not null default '{}'::jsonb,          -- {"in","out","cacheRead","cacheWrite"} as Anthropic counted
  cost_usd numeric(10, 5) not null default 0
);
create index help_log_at on help_log (at desc);

-- Answers staff approved ("ใช้คำตอบนี้"): added after the manual in what Claude reads, at once (no deploy).
create table help_approved (
  id bigint generated always as identity primary key,
  question text not null check (question <> ''),
  answer text not null check (answer <> ''),
  by_staff text not null,
  at timestamptz not null default now(),
  from_log bigint
);

-- Webhook events already handled: LINE sends an event again when it got no answer in time.
create table line_events (
  id text primary key check (id <> ''),
  at timestamptz not null default now()
);

-- The app (the webhook) reads and writes the chat tables, adds to the log, marks an answer "ยังไม่เข้าใจ" and reads the
-- approved answers; it cannot read the log back (only its id, to mark it). Staff read the log and the counters, edit
-- the approved answers and close hand-overs (drivego_staff_grants below). The owner role (migrations, nightly) all.
alter table line_chat enable row level security;      alter table line_chat force row level security;
alter table line_quota enable row level security;     alter table line_quota force row level security;
alter table line_handoff enable row level security;   alter table line_handoff force row level security;
alter table help_log enable row level security;       alter table help_log force row level security;
alter table help_approved enable row level security;  alter table help_approved force row level security;
alter table line_events enable row level security;    alter table line_events force row level security;
create policy app_bot on line_chat to drivego_app using (true) with check (true);
create policy app_bot on line_quota to drivego_app using (true) with check (true);
create policy app_bot on line_handoff to drivego_app using (true) with check (true);
create policy app_bot on line_events to drivego_app using (true) with check (true);
create policy app_adds on help_log for insert to drivego_app with check (not confused);
create policy app_marks on help_log for update to drivego_app using (true) with check (true);
-- Rows are visible to the app only through the column it may read (id: for `returning id` and the mark above).
create policy app_ids on help_log for select to drivego_app using (true);
create policy app_reads on help_approved for select to drivego_app using (true);
grant select, insert, update, delete on line_chat to drivego_app;
grant select, insert, update on line_quota, line_handoff to drivego_app;
grant select, insert on line_events to drivego_app;
grant insert on help_log to drivego_app;
grant select (id), update (confused) on help_log to drivego_app;
grant select on help_approved to drivego_app;
do $$ begin
  execute format('create policy owner on line_chat to %I using (true) with check (true)', current_user);
  execute format('create policy owner on line_quota to %I using (true) with check (true)', current_user);
  execute format('create policy owner on line_handoff to %I using (true) with check (true)', current_user);
  execute format('create policy owner on help_log to %I using (true) with check (true)', current_user);
  execute format('create policy owner on help_approved to %I using (true) with check (true)', current_user);
  execute format('create policy owner on line_events to %I using (true) with check (true)', current_user);
end $$;

-- drivego_staff's rights (0008_staff.sql), now with the LINE helper's tab.
create or replace function drivego_staff_grants() returns void language plpgsql set search_path = public as $$
declare r record;
begin
  if not exists (select from pg_roles where rolname = 'drivego_staff') then return; end if;
  if exists (select from pg_roles where rolname = 'drivego_staff' and (rolsuper or rolbypassrls)) then
    raise exception 'drivego_staff must not be a superuser or have BYPASSRLS';
  end if;
  grant usage on schema public to drivego_staff;
  for r in select c.relname, a.privilege_type from pg_class c cross join lateral aclexplode(c.relacl) a
            where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v') and a.grantee = 'drivego_app'::regrole loop
    execute format('grant %s on %I to drivego_staff', r.privilege_type, r.relname);
  end loop;
  grant execute on function app_shop(), app_branch_ok(text) to drivego_staff;
  grant insert, update on shops to drivego_staff;
  grant select, insert, update on licences to drivego_staff;
  grant select, insert on licence_log to drivego_staff;
  grant select, insert, update, delete on staff, staff_sessions to drivego_staff;
  grant select, insert on staff_log to drivego_staff;
  grant select, update on signups to drivego_staff;
  grant select, insert, update on px_catalog to drivego_staff;
  grant select, insert, update on px_library to drivego_staff;
  grant select, insert, update, delete on px_library_files to drivego_staff;
  grant select, insert, update on px_tech to drivego_staff;
  -- The LINE helper's tab (0017_line_help.sql): its log, the answers staff approve, the hand-overs they close.
  grant select on help_log, line_quota to drivego_staff;
  grant select, insert, update, delete on help_approved to drivego_staff;
  grant select, update on line_handoff to drivego_staff;
  if not exists (select from pg_policies where tablename = 'licences' and policyname = 'staff_page') then
    create policy staff_page on licences to drivego_staff using (true) with check (true);
    create policy staff_page on licence_log to drivego_staff using (true) with check (true);
    create policy staff_page on staff to drivego_staff using (true) with check (true);
    create policy staff_page on staff_sessions to drivego_staff using (true) with check (true);
    create policy staff_page on staff_log to drivego_staff using (true) with check (true);
    create policy staff_page_adds on errors for insert to drivego_staff with check (true);
  end if;
  if not exists (select from pg_policies where tablename = 'signups' and policyname = 'staff_page') then
    create policy staff_page on signups to drivego_staff using (true) with check (true);
  end if;
  if not exists (select from pg_policies where tablename = 'help_log' and policyname = 'staff_page') then
    create policy staff_page on help_log for select to drivego_staff using (true);
    create policy staff_page on line_quota for select to drivego_staff using (true);
    create policy staff_page on help_approved to drivego_staff using (true) with check (true);
    create policy staff_page on line_handoff to drivego_staff using (true) with check (true);
  end if;
end $$;
revoke execute on function drivego_staff_grants() from public;
