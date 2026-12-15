-- =============================================================================
-- UNY FINANCE — REAL TELEGRAM BOT INTEGRATION MIGRATION
-- Adds real chat_id linking, active workspace persistence, password-unlock window,
-- and webhook update_id idempotency.
-- =============================================================================

alter table public.profiles
  add column if not exists telegram_chat_id bigint unique,
  add column if not exists telegram_active_workspace_id uuid references public.workspaces (id) on delete set null,
  add column if not exists telegram_consult_unlocked_until timestamptz,
  add column if not exists telegram_pair_code_expires_at timestamptz not null default (now() + interval '24 hours');

alter table public.telegram_messages
  add column if not exists telegram_update_id bigint unique;

create index if not exists idx_profiles_telegram_chat_id
  on public.profiles (telegram_chat_id)
  where telegram_chat_id is not null;

create index if not exists idx_profiles_telegram_pair_code
  on public.profiles (telegram_pair_code);

-- Enable Supabase Realtime replication for live UI updates when messages/transactions arrive from Telegram
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'transactions'
  ) then
    alter publication supabase_realtime add table public.transactions;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'telegram_messages'
  ) then
    alter publication supabase_realtime add table public.telegram_messages;
  end if;
exception
  when undefined_object then
    -- Publication does not exist in minimal local Postgres instances
    null;
end $$;
