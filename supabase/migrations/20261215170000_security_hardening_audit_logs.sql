-- =============================================================================
-- UNY FINANCE — SECURITY HARDENING, LEAST PRIVILEGE & IMMUTABLE AUDIT LOGS
-- Implements:
--   • Least Privilege (revoke anon table grants, minimal authenticated grants)
--   • Zero Trust (FORCE ROW LEVEL SECURITY + tenant-scoped audit policies)
--   • Centralized Immutable Audit Logging (append-only trigger blocks UPDATE/DELETE)
--   • Automated DB triggers for RBAC & financial mutation auditing
-- =============================================================================

-- 1. APPEND-ONLY AUDIT LOGS TABLE (Centralização e Retenção de Logs)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces (id) on delete set null,
  actor_user_id uuid not null references public.profiles (id) on delete restrict,
  actor_name text not null default 'Usuário',
  action text not null check (char_length(action) between 2 and 80),
  resource_type text not null check (char_length(resource_type) between 2 and 60),
  resource_id text,
  severity text not null default 'INFO' check (severity in ('INFO', 'WARNING', 'CRITICAL')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_ws_created
  on public.audit_logs (workspace_id, created_at desc);
create index if not exists idx_audit_logs_actor
  on public.audit_logs (actor_user_id, created_at desc);

-- Immutability guard: audit logs can NEVER be altered or deleted via SQL/API
create or replace function private.prevent_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs is immutable (append-only policy enforced)';
end;
$$;

drop trigger if exists trg_audit_logs_immutable on public.audit_logs;
create trigger trg_audit_logs_immutable
  before update or delete on public.audit_logs
  for each row execute function private.prevent_audit_log_mutation();

-- Enable + FORCE RLS on audit_logs
alter table public.audit_logs enable row level security;
alter table public.audit_logs force row level security;

drop policy if exists audit_logs_select_admin on public.audit_logs;
create policy audit_logs_select_admin on public.audit_logs
  for select to authenticated
  using (
    actor_user_id = (select auth.uid())
    or (
      workspace_id is not null
      and (select private.is_workspace_admin(workspace_id))
    )
  );

drop policy if exists audit_logs_insert_authenticated on public.audit_logs;
create policy audit_logs_insert_authenticated on public.audit_logs
  for insert to authenticated
  with check (
    actor_user_id = (select auth.uid())
    and (
      workspace_id is null
      or (select private.workspace_role(workspace_id)) is not null
    )
  );

-- 2. DATABASE-LEVEL AUTOMATIC AUDIT TRIGGER FOR RBAC CHANGES (workspace_members)
create or replace function private.log_rbac_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_ws uuid;
  v_action text;
  v_target uuid;
  v_role text;
begin
  v_actor := (select auth.uid());
  if v_actor is null then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    v_ws := new.workspace_id;
    v_target := new.user_id;
    v_role := new.role;
    v_action := 'RBAC_MEMBER_ADDED';
  elsif tg_op = 'UPDATE' then
    v_ws := new.workspace_id;
    v_target := new.user_id;
    v_role := new.role;
    v_action := 'RBAC_ROLE_CHANGED';
  else
    v_ws := old.workspace_id;
    v_target := old.user_id;
    v_role := old.role;
    v_action := 'RBAC_MEMBER_REMOVED';
  end if;

  insert into public.audit_logs (
    workspace_id, actor_user_id, actor_name, action, resource_type, resource_id, severity, metadata
  ) values (
    v_ws,
    v_actor,
    coalesce((select p.name from public.profiles p where p.id = v_actor), 'Sistema'),
    v_action,
    'workspace_members',
    v_target::text,
    case when v_role = 'ADMIN' or tg_op = 'DELETE' then 'WARNING' else 'INFO' end,
    jsonb_build_object('role', v_role, 'operation', tg_op)
  );

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_audit_workspace_members on public.workspace_members;
create trigger trg_audit_workspace_members
  after insert or update or delete on public.workspace_members
  for each row execute function private.log_rbac_change();

-- 3. LEAST PRIVILEGE — REVOKE ANON ACCESS & ENFORCE MINIMAL GRANTS
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on
  public.workspaces,
  public.workspace_members,
  public.credit_cards,
  public.transactions,
  public.third_party_settlements,
  public.debts,
  public.goals,
  public.investments
to authenticated;
grant select, insert on public.telegram_messages to authenticated;
grant select, insert on public.audit_logs to authenticated;

-- 4. ZERO TRUST — FORCE RLS ON ALL SENSITIVE TENANT TABLES
alter table public.profiles force row level security;
alter table public.workspaces force row level security;
alter table public.workspace_members force row level security;
alter table public.credit_cards force row level security;
alter table public.transactions force row level security;
alter table public.third_party_settlements force row level security;
alter table public.debts force row level security;
alter table public.goals force row level security;
alter table public.investments force row level security;
alter table public.telegram_messages force row level security;
