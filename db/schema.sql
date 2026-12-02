create table if not exists blueprints (
  id uuid primary key,
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  company text not null,
  details text not null,
  answers jsonb not null
);

create index if not exists blueprints_created_at on blueprints (created_at);

-- With no policies, Supabase's public API cannot read or write this table.
-- The app connects as the table owner, which row-level security does not restrict.
alter table blueprints enable row level security;
