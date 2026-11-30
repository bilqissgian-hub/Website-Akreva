create table if not exists public.akreva_state (
  id smallint primary key check (id = 1),
  revision bigint not null default 1,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.akreva_state enable row level security;
revoke all on public.akreva_state from anon, authenticated;
grant usage on schema public to service_role;
grant all on public.akreva_state to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('akreva-files', 'akreva-files', false, 10485760, array['application/pdf'])
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array['application/pdf'];
