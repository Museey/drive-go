-- Team work 2026-12-04 (the owner of the work chose "a link that cannot be guessed, 30 days"): a finished document
-- sent to a customer as a link (LINE). The shop's page stores the printed sheet (the original only) with what the
-- link's page shows: the document's name and number, the customer and the shop's name.
--
-- The link is /api/share/<shop code>/<token>. Only the SHA-256 of the token is kept, so the table alone opens
-- nothing. A link is found inside its own shop's transaction (the shop comes from the code in the link, as the
-- sign-in screen's data does: lib/public.ts), so Row-Level Security applies as everywhere else: no function
-- reaches across shops. A link stops at expires_at or when the shop revokes it; rows go with the shop.
create table shared_docs (
  shop_id uuid not null references shops (id) on delete cascade,
  branch_id text not null default '',
  token_hash text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  kind text not null default '',
  doc_no text not null,
  title text not null,
  cust text not null default '',
  shop_name text not null default '',
  html text not null check (octet_length(html) <= 1500000),
  created_at timestamptz not null default now(),
  created_by uuid,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  primary key (shop_id, token_hash)
);
create index shared_docs_doc on shared_docs (shop_id, branch_id, doc_no);

alter table shared_docs enable row level security;
alter table shared_docs force row level security;
create policy shop_only on shared_docs using (shop_id = app_shop()) with check (shop_id = app_shop());
create policy branch_only on shared_docs as restrictive using (app_branch_ok(branch_id)) with check (app_branch_ok(branch_id));

grant select, insert, update, delete on shared_docs to drivego_app;
