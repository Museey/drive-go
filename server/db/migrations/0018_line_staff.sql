-- Staff in LINE (PLAN-line-chatbot-2026-12-10.md ส่วนที่ 3, the owner's answers 7 and 8 of 2026-12-10): a staff member
-- links their own LINE account from /ops (บัญชีของฉัน) with a one-time code typed in the OA's chat, then gets the
-- hand-overs of น้องโก and new sign-up requests in LINE, with buttons to close a hand-over and to approve (a trial in
-- the package asked for, nothing edited) or turn down a request. A button has no cookie: it works only when the LINE
-- signature is right, the LINE account is linked to an active staff member, and the button's token was issued to that
-- staff member for that request and is still good (server/lib/line-staff.ts). Only the token's SHA-256 is kept.
-- All of it is drivego_staff's (the webhook uses the staff page's pool for it); drivego_app has no right on it.

-- One LINE account per staff member and one staff member per LINE account. Removed when they unlink; a staff member
-- who is no longer active gets nothing and their buttons do nothing (line-staff.ts reads staff.active every time).
create table staff_line (
  staff_id uuid primary key references staff (id) on delete cascade,
  user_id text not null unique check (user_id ~ '^U[0-9a-f]{32}$'),
  at timestamptz not null default now()
);

-- The code shown on /ops ("DGO-" and 8 letters/digits), 10 minutes, once. Removed by the nightly job after a day.
create table staff_line_codes (
  hash bytea primary key check (length(hash) = 32),
  staff_id uuid not null references staff (id) on delete cascade,
  until timestamptz not null,
  used_at timestamptz,
  at timestamptz not null default now()
);

-- The tokens behind the buttons. step: what pressing it does —
--   'approve' / 'reject' / 'reason:N' (a sign-up's buttons: they only show the next card, so they work again until they
--   run out), 'confirm-approve' / 'confirm-reject:N' (they decide: once, 10 minutes), 'close' (a hand-over: once).
-- Removed by the nightly job after 7 days.
create table line_action_tokens (
  hash bytea primary key check (length(hash) = 32),
  staff_id uuid not null references staff (id) on delete cascade,
  signup_id bigint references signups (id) on delete cascade,
  handoff_id bigint references line_handoff (id) on delete cascade,
  step text not null check (step ~ '^(approve|reject|reason:[1-4]|confirm-approve|confirm-reject:[1-4]|close)$'),
  until timestamptz not null,
  used_at timestamptz,
  at timestamptz not null default now(),
  check ((signup_id is null) <> (handoff_id is null))
);
create index line_action_tokens_at on line_action_tokens (at);

-- Told to staff in LINE (once each): a new request, and a hand-over (not more than once an hour for one customer).
alter table signups add column notified_at timestamptz;
alter table line_handoff add column notified_at timestamptz;

alter table staff_line enable row level security;          alter table staff_line force row level security;
alter table staff_line_codes enable row level security;    alter table staff_line_codes force row level security;
alter table line_action_tokens enable row level security;  alter table line_action_tokens force row level security;
do $$ begin
  execute format('create policy owner on staff_line to %I using (true) with check (true)', current_user);
  execute format('create policy owner on staff_line_codes to %I using (true) with check (true)', current_user);
  execute format('create policy owner on line_action_tokens to %I using (true) with check (true)', current_user);
end $$;

-- drivego_staff's rights (0008_staff.sql), now with staff in LINE.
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
  -- Staff in LINE (0018_line_staff.sql).
  grant select, insert, update, delete on staff_line, staff_line_codes, line_action_tokens to drivego_staff;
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
  if not exists (select from pg_policies where tablename = 'staff_line' and policyname = 'staff_page') then
    create policy staff_page on staff_line to drivego_staff using (true) with check (true);
    create policy staff_page on staff_line_codes to drivego_staff using (true) with check (true);
    create policy staff_page on line_action_tokens to drivego_staff using (true) with check (true);
  end if;
end $$;
revoke execute on function drivego_staff_grants() from public;
