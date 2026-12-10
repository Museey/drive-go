-- Team work 2026-12-06 round 30 (the owner of the work: "ทำเลย ให้รองรับทั้งแบบเอกสารและคลิป"): the technical data
-- room's central library ("P2 ห้องข้อมูลเทคนิค" › ProX Data). Documents and clips that DriveGo's staff put in from the
-- staff web page (/ops › ห้องข้อมูลเทคนิค) and every ProX / Franchise shop reads; a shop cannot change them.
--
-- An item is a document ('doc') or a clip ('clip'): a title, a category, a text, and what there is to open — a link
-- (a video site, a shared folder: opened in a new tab), an uploaded file (at most 25 MB: lib/px-library.ts), or only
-- the text. Like px_catalog (0013) these are not a shop's tables: no shop_id, no Row-Level Security. The shops' app
-- (drivego_app) only reads; drivego_staff reads, adds and updates. Nothing is deleted from the page: `active` hides an
-- item from shops. `added_at` is what the shops' "ใหม่" tag looks at.
create table px_library (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('doc', 'clip')),
  title text not null check (title <> '' and char_length(title) <= 300),
  cat text not null default '' check (char_length(cat) <= 120),
  body text not null default '' check (char_length(body) <= 20000),
  link text not null default '' check (char_length(link) <= 1000),
  fname text not null default '' check (char_length(fname) <= 300),
  mime text not null default '' check (char_length(mime) <= 120),
  size integer not null default 0 check (size >= 0),
  active boolean not null default true,
  added_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search text generated always as (lower(title || ' ' || cat || ' ' || body || ' ' || fname)) stored
);
-- A CSV import updates the item of the same kind and title instead of adding it twice.
create unique index px_library_title on px_library (kind, lower(title));
create index px_library_added on px_library (added_at);

-- The uploaded file of an item, apart from the list so that a page of the list never reads it.
create table px_library_files (
  id bigint primary key references px_library (id) on delete cascade,
  bytes bytea not null
);

grant select on px_library, px_library_files to drivego_app;

-- drivego_staff's rights (0008_staff.sql, 0009_signups.sql, 0013_px_catalog.sql), now with the library.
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
end $$;
revoke execute on function drivego_staff_grants() from public;
