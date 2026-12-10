-- Team work 2026-12-06 round 30 (the owner of the work: "ทำต่อ" — the technical specifications too): the table of
-- "สเปคเทคนิค" in "P2 ห้องข้อมูลเทคนิค" › ProX Data, kept by DriveGo's staff. Until now the twelve models were written
-- in the screens' own code (frontend/js/03.js PX_TECH). The staff web page (/ops › สเปคเทคนิค) imports a CSV file; every
-- ProX / Franchise shop reads the list. While the table has no row a shop sees the twelve built-in models, as before.
--
-- Like px_catalog (0013) and px_library (0014) this is not a shop's table: no shop_id, no Row-Level Security. The
-- shops' app (drivego_app) only reads; drivego_staff reads, adds and updates. A row is never deleted by an import:
-- `active` hides it from shops. `added_at` (the first import of that model) is what the "NEW จาก HQ" tag looks at.
create table px_tech (
  id bigint generated always as identity primary key,
  model text not null check (model <> '' and char_length(model) <= 200),
  ref text not null default '' check (char_length(ref) <= 60),        -- the refrigerant
  grams text not null default '' check (char_length(grams) <= 60),    -- how much of it, as written ("475±25")
  oil text not null default '' check (char_length(oil) <= 120),       -- the compressor's oil
  batt text not null default '' check (char_length(batt) <= 120),     -- the 12 V battery
  cf text not null default '' check (char_length(cf) <= 120),         -- the cabin filter
  note text not null default '' check (char_length(note) <= 500),
  active boolean not null default true,
  added_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index px_tech_model on px_tech (lower(model));

grant select on px_tech to drivego_app;

-- drivego_staff's rights (0008, 0009, 0013, 0014), now with the technical specifications.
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
