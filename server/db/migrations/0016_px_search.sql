-- 2026-12-07 (docs/TEAM-RETURN-2026-12-06.md 4.9): the shops' search box of the central catalogue (0013) and of the
-- technical library (0014) looked for every word with `search like '%word%'`, which read the whole table on every
-- keystroke (about 60,000 rows of the catalogue). A trigram index answers the same question from the index for words
-- of three characters or more; the queries and their answers do not change (lib/px-catalog.ts, lib/px-library.ts).
--
-- pg_trgm comes with PostgreSQL (contrib; DigitalOcean's Managed PostgreSQL offers it) and is a trusted extension: the
-- database's owner may add it. Where it cannot be added the search still works, by reading the table as before, and
-- the migration says so instead of failing (tests/db/px.test.mjs fails where the index is missing).
do $$ begin
  create extension if not exists pg_trgm;
  create index px_catalog_search_trgm on px_catalog using gin (search gin_trgm_ops);
  create index px_library_search_trgm on px_library using gin (search gin_trgm_ops);
exception when others then
  raise warning 'pg_trgm is not available (%): the central catalogue and library are searched without an index', sqlerrm;
end $$;

-- An uploaded file is read a piece at a time (lib/px-library.ts serveFile): kept as it is, not compressed, so that
-- a piece is read without the whole file (files added from now on; video and PDF do not compress anyway).
alter table px_library_files alter column bytes set storage external;
