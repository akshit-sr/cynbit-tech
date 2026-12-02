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
