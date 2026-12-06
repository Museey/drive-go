-- Team work 2026-12-04 (the owner of the work: "ทำครบทั้งระบบ"): the ProX central catalogue ("★ คลังกลาง ProX").
-- One list for every shop, kept by DriveGo's staff (the staff web page /ops imports a CSV file; about 60,000 rows the
-- first time). It gives shops a correct code and name to copy into their own stock register; it carries NO prices and
-- no quantities: a shop types its own code, cost and selling prices afterwards (the owner's decision).
--
-- This is the first table that is not a shop's: no shop_id, no Row-Level Security. The shops' app (drivego_app) may
-- only read it (app/api/catalog, signed-in ProX and Franchise shops); only drivego_staff and the owner role write.
-- A row is never deleted by an import: `active` hides it from shops. `added_at` (the first import of that code) is
-- what a shop's "new items" signal counts.
create table px_catalog (
  id bigint generated always as identity primary key,
  code text not null check (code <> '' and char_length(code) <= 60),
  name text not null check (name <> '' and char_length(name) <= 300),
  oem text not null default '' check (char_length(oem) <= 120),
  brand text not null default '' check (char_length(brand) <= 120),
  cat text not null default '' check (char_length(cat) <= 120),
  unit text not null default '' check (char_length(unit) <= 40),
  active boolean not null default true,
  added_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- what the shops' search box looks in (lower case; one sequential scan of ~60,000 short rows per search)
  search text generated always as (lower(code || ' ' || oem || ' ' || name || ' ' || brand)) stored
);
create unique index px_catalog_code on px_catalog (lower(code));
create index px_catalog_added on px_catalog (added_at);
create index px_catalog_cat on px_catalog (cat);

grant select on px_catalog to drivego_app;

-- drivego_staff's rights (0008_staff.sql, 0009_signups.sql), now with the catalogue: reading comes with the app's
-- grants (the loop), writing is the staff page's only.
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
