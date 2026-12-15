-- =============================================================================
-- UNY FINANCE — SUPABASE POSTGRES SCHEMA + MULTI-WORKSPACE RBAC (RLS)
-- Projeto: https://afoxfonyszwikqxwpygw.supabase.co
--
-- Como aplicar:
-- 1. Abra https://supabase.com/dashboard/project/afoxfonyszwikqxwpygw/sql/new
-- 2. Cole todo este arquivo e clique em "Run"
-- =============================================================================

create extension if not exists pgcrypto;

-- Schema privado (não exposto na Data API do PostgREST) para helpers de RLS
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- =============================================================================
-- 1. TABELAS PRINCIPAIS
-- =============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  email text not null unique,
  avatar_initials text not null default 'UN',
  avatar_color text not null default 'bg-slate-900 text-white',
  is_super_admin boolean not null default false,
  two_factor_enabled boolean not null default false,
  telegram_linked boolean not null default false,
  telegram_handle text,
  telegram_pair_code text not null default ('UNY-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4))),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('HOUSE', 'COMPANY')),
  currency text not null default 'BRL',
  description text,
  plan text not null default 'FREE' check (plan in ('FREE', 'PRO', 'ENTERPRISE')),
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'SUSPENDED')),
  theme text not null default 'light' check (theme in ('light', 'dark')),
  debt_monthly_budget numeric(14,2) not null default 1500.00 check (debt_monthly_budget >= 0),
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('ADMIN', 'HOUSE_MEMBER', 'CHILD', 'EMPLOYEE')),
  monthly_allowance numeric(14,2) check (monthly_allowance is null or monthly_allowance >= 0),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.credit_cards (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  bank text not null,
  last_four text not null check (char_length(last_four) = 4),
  credit_limit numeric(14,2) not null check (credit_limit >= 0),
  closing_day smallint not null check (closing_day between 1 and 31),
  due_day smallint not null check (due_day between 1 and 31),
  color text not null default 'purple' check (color in ('purple', 'cyan', 'rose', 'slate', 'emerald')),
  holder_user_id uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null,
  amount numeric(14,2) not null check (amount > 0),
  type text not null check (type in ('INCOME', 'EXPENSE')),
  frequency text not null check (frequency in ('FIXED', 'VARIABLE')),
  category text not null,
  date date not null,
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  status text not null check (status in ('PAID', 'PENDING', 'OVERDUE')),
  payment_method text not null check (payment_method in ('PIX', 'DEBIT', 'CREDIT_CARD', 'CASH', 'BOLETO', 'TRANSFER')),
  card_id uuid references public.credit_cards (id) on delete set null,
  installment_group_id uuid,
  installment_number smallint check (installment_number is null or installment_number >= 1),
  total_installments smallint check (total_installments is null or total_installments >= 1),
  created_by_user_id uuid not null references public.profiles (id) on delete restrict,
  notes text,
  source text not null default 'WEB' check (source in ('WEB', 'TELEGRAM', 'CSV_OFX')),
  approval_status text check (approval_status is null or approval_status in ('APPROVED', 'PENDING_APPROVAL', 'REJECTED')),
  is_child_expense boolean not null default false,
  is_employee_expense boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.third_party_settlements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  person_name text not null,
  description text not null,
  total_amount numeric(14,2) not null check (total_amount > 0),
  settled_amount numeric(14,2) not null default 0 check (settled_amount >= 0),
  direction text not null check (direction in ('RECEIVABLE', 'PAYABLE')),
  due_date date not null,
  status text not null default 'OPEN' check (status in ('OPEN', 'PARTIAL', 'SETTLED')),
  category text,
  notes text,
  card_name text,
  total_installments smallint check (total_installments is null or total_installments >= 1),
  paid_installments smallint check (paid_installments is null or paid_installments >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  creditor text not null,
  description text not null,
  original_amount numeric(14,2) not null check (original_amount >= 0),
  current_balance numeric(14,2) not null check (current_balance >= 0),
  discount_offer_amount numeric(14,2) not null check (discount_offer_amount >= 0),
  monthly_interest_rate numeric(6,2) not null default 0,
  due_date date not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'NEGOTIATING', 'PAID_OFF')),
  category text not null,
  priority_order integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null,
  target_amount numeric(14,2) not null check (target_amount > 0),
  current_amount numeric(14,2) not null default 0 check (current_amount >= 0),
  deadline date not null,
  monthly_contribution numeric(14,2) not null default 0 check (monthly_contribution >= 0),
  category text not null,
  owner_user_id uuid references public.profiles (id) on delete set null,
  is_child_goal boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.investments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  type text not null check (type in ('TESOURO', 'CDB', 'FII', 'ACOES', 'RESERVA', 'CRIPTO')),
  institution text not null,
  invested_amount numeric(14,2) not null check (invested_amount >= 0),
  current_value numeric(14,2) not null check (current_value >= 0),
  monthly_yield_pct numeric(6,3) not null default 0,
  liquidity text not null default 'DIARIA' check (liquidity in ('DIARIA', 'VENCIMENTO', 'D+2')),
  linked_goal_id uuid references public.goals (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.telegram_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  sender text not null check (sender in ('USER', 'BOT')),
  body text not null,
  linked_transaction_id uuid references public.transactions (id) on delete set null,
  is_receipt_ocr boolean not null default false,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- 2. ÍNDICES PARA FOREIGN KEYS E PERFORMANCE DE RLS
-- =============================================================================

create index if not exists idx_workspace_members_user_id on public.workspace_members (user_id);
create index if not exists idx_workspaces_created_by on public.workspaces (created_by);
create index if not exists idx_credit_cards_workspace_id on public.credit_cards (workspace_id);
create index if not exists idx_transactions_ws_month on public.transactions (workspace_id, month_key);
create index if not exists idx_transactions_created_by on public.transactions (created_by_user_id);
create index if not exists idx_transactions_card_id on public.transactions (card_id);
create index if not exists idx_transactions_inst_group on public.transactions (installment_group_id);
create index if not exists idx_third_parties_workspace_id on public.third_party_settlements (workspace_id);
create index if not exists idx_debts_ws_priority on public.debts (workspace_id, priority_order);
create index if not exists idx_goals_workspace_id on public.goals (workspace_id);
create index if not exists idx_goals_owner_user_id on public.goals (owner_user_id);
create index if not exists idx_investments_workspace_id on public.investments (workspace_id);
create index if not exists idx_investments_linked_goal on public.investments (linked_goal_id);
create index if not exists idx_telegram_messages_ws on public.telegram_messages (workspace_id, created_at);

-- =============================================================================
-- 3. FUNÇÕES AUXILIARES DE RBAC (SCHEMA PRIVADO)
-- =============================================================================

create or replace function private.workspace_role(p_workspace_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select wm.role
  from public.workspace_members wm
  where wm.workspace_id = p_workspace_id
    and wm.user_id = (select auth.uid())
  limit 1;
$$;

create or replace function private.is_workspace_operator(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('ADMIN', 'HOUSE_MEMBER')
  );
$$;

create or replace function private.is_workspace_admin(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role = 'ADMIN'
  );
$$;

revoke execute on function private.workspace_role(uuid) from public, anon;
revoke execute on function private.is_workspace_operator(uuid) from public, anon;
revoke execute on function private.is_workspace_admin(uuid) from public, anon;

grant execute on function private.workspace_role(uuid) to authenticated;
grant execute on function private.is_workspace_operator(uuid) to authenticated;
grant execute on function private.is_workspace_admin(uuid) to authenticated;

-- Trigger automático: cria o profile assim que o usuário se cadastra no Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1));
  insert into public.profiles (id, name, email, avatar_initials)
  values (
    new.id,
    v_name,
    lower(new.email),
    upper(left(v_name, 2))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 4. HABILITAR RLS E APLICAR POLÍTICAS ISOLADAS POR AMBIENTE + RBAC
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.credit_cards enable row level security;
alter table public.transactions enable row level security;
alter table public.third_party_settlements enable row level security;
alter table public.debts enable row level security;
alter table public.goals enable row level security;
alter table public.investments enable row level security;
alter table public.telegram_messages enable row level security;

-- PROFILES: usuário vê a si mesmo ou colegas de um mesmo ambiente
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1
      from public.workspace_members me
      join public.workspace_members other on other.workspace_id = me.workspace_id
      where me.user_id = (select auth.uid())
        and other.user_id = public.profiles.id
    )
  );

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- WORKSPACES: apenas membros vinculados acessam
drop policy if exists workspaces_select on public.workspaces;
create policy workspaces_select on public.workspaces
  for select to authenticated
  using ((select private.workspace_role(id)) is not null);

drop policy if exists workspaces_insert on public.workspaces;
create policy workspaces_insert on public.workspaces
  for insert to authenticated
  with check (created_by = (select auth.uid()));

drop policy if exists workspaces_update_admin on public.workspaces;
create policy workspaces_update_admin on public.workspaces
  for update to authenticated
  using ((select private.is_workspace_admin(id)))
  with check ((select private.is_workspace_admin(id)));

drop policy if exists workspaces_delete_admin on public.workspaces;
create policy workspaces_delete_admin on public.workspaces
  for delete to authenticated
  using ((select private.is_workspace_admin(id)));

-- WORKSPACE MEMBERS: membros veem a lista do espaço; apenas ADMIN gerencia
drop policy if exists wm_select on public.workspace_members;
create policy wm_select on public.workspace_members
  for select to authenticated
  using ((select private.workspace_role(workspace_id)) is not null);

drop policy if exists wm_insert_admin on public.workspace_members;
create policy wm_insert_admin on public.workspace_members
  for insert to authenticated
  with check (
    (select private.is_workspace_admin(workspace_id))
    or (
      user_id = (select auth.uid())
      and role = 'ADMIN'
      and exists (
        select 1 from public.workspaces w
        where w.id = workspace_id and w.created_by = (select auth.uid())
      )
    )
  );

drop policy if exists wm_update_admin on public.workspace_members;
create policy wm_update_admin on public.workspace_members
  for update to authenticated
  using ((select private.is_workspace_admin(workspace_id)))
  with check ((select private.is_workspace_admin(workspace_id)));

drop policy if exists wm_delete_admin on public.workspace_members;
create policy wm_delete_admin on public.workspace_members
  for delete to authenticated
  using ((select private.is_workspace_admin(workspace_id)));

-- TRANSACTIONS: RBAC estrito (ADMIN/HOUSE_MEMBER veem tudo; CHILD só seus gastos; EMPLOYEE só seus reembolsos)
drop policy if exists tx_select on public.transactions;
create policy tx_select on public.transactions
  for select to authenticated
  using (
    (select private.is_workspace_operator(workspace_id))
    or (
      (select private.workspace_role(workspace_id)) = 'CHILD'
      and created_by_user_id = (select auth.uid())
      and is_child_expense = true
    )
    or (
      (select private.workspace_role(workspace_id)) = 'EMPLOYEE'
      and created_by_user_id = (select auth.uid())
      and is_employee_expense = true
    )
  );

drop policy if exists tx_insert on public.transactions;
create policy tx_insert on public.transactions
  for insert to authenticated
  with check (
    (select private.is_workspace_operator(workspace_id))
    or (
      (select private.workspace_role(workspace_id)) = 'CHILD'
      and created_by_user_id = (select auth.uid())
      and type = 'EXPENSE'
      and is_child_expense = true
    )
    or (
      (select private.workspace_role(workspace_id)) = 'EMPLOYEE'
      and created_by_user_id = (select auth.uid())
      and type = 'EXPENSE'
      and is_employee_expense = true
    )
  );

drop policy if exists tx_update on public.transactions;
create policy tx_update on public.transactions
  for update to authenticated
  using ((select private.is_workspace_operator(workspace_id)))
  with check ((select private.is_workspace_operator(workspace_id)));

drop policy if exists tx_delete on public.transactions;
create policy tx_delete on public.transactions
  for delete to authenticated
  using ((select private.is_workspace_operator(workspace_id)));

-- CREDIT CARDS, THIRD PARTIES, DEBTS, INVESTMENTS: exclusivos para ADMIN e HOUSE_MEMBER
drop policy if exists cards_select on public.credit_cards;
create policy cards_select on public.credit_cards for select to authenticated
  using ((select private.is_workspace_operator(workspace_id)));
drop policy if exists cards_insert on public.credit_cards;
create policy cards_insert on public.credit_cards for insert to authenticated
  with check ((select private.is_workspace_operator(workspace_id)));
drop policy if exists cards_update on public.credit_cards;
create policy cards_update on public.credit_cards for update to authenticated
  using ((select private.is_workspace_operator(workspace_id)))
  with check ((select private.is_workspace_operator(workspace_id)));
drop policy if exists cards_delete on public.credit_cards;
create policy cards_delete on public.credit_cards for delete to authenticated
  using ((select private.is_workspace_operator(workspace_id)));

drop policy if exists tp_select on public.third_party_settlements;
create policy tp_select on public.third_party_settlements for select to authenticated
  using ((select private.is_workspace_operator(workspace_id)));
drop policy if exists tp_insert on public.third_party_settlements;
create policy tp_insert on public.third_party_settlements for insert to authenticated
  with check ((select private.is_workspace_operator(workspace_id)));
drop policy if exists tp_update on public.third_party_settlements;
create policy tp_update on public.third_party_settlements for update to authenticated
  using ((select private.is_workspace_operator(workspace_id)))
  with check ((select private.is_workspace_operator(workspace_id)));
drop policy if exists tp_delete on public.third_party_settlements;
create policy tp_delete on public.third_party_settlements for delete to authenticated
  using ((select private.is_workspace_operator(workspace_id)));

drop policy if exists debts_select on public.debts;
create policy debts_select on public.debts for select to authenticated
  using ((select private.is_workspace_operator(workspace_id)));
drop policy if exists debts_insert on public.debts;
create policy debts_insert on public.debts for insert to authenticated
  with check ((select private.is_workspace_operator(workspace_id)));
drop policy if exists debts_update on public.debts;
create policy debts_update on public.debts for update to authenticated
  using ((select private.is_workspace_operator(workspace_id)))
  with check ((select private.is_workspace_operator(workspace_id)));
drop policy if exists debts_delete on public.debts;
create policy debts_delete on public.debts for delete to authenticated
  using ((select private.is_workspace_operator(workspace_id)));

drop policy if exists inv_select on public.investments;
create policy inv_select on public.investments for select to authenticated
  using ((select private.is_workspace_operator(workspace_id)));
drop policy if exists inv_insert on public.investments;
create policy inv_insert on public.investments for insert to authenticated
  with check ((select private.is_workspace_operator(workspace_id)));
drop policy if exists inv_update on public.investments;
create policy inv_update on public.investments for update to authenticated
  using ((select private.is_workspace_operator(workspace_id)))
  with check ((select private.is_workspace_operator(workspace_id)));
drop policy if exists inv_delete on public.investments;
create policy inv_delete on public.investments for delete to authenticated
  using ((select private.is_workspace_operator(workspace_id)));

-- GOALS: operadores veem todas; CHILD vê apenas suas próprias metas
drop policy if exists goals_select on public.goals;
create policy goals_select on public.goals for select to authenticated
  using (
    (select private.is_workspace_operator(workspace_id))
    or (
      (select private.workspace_role(workspace_id)) = 'CHILD'
      and owner_user_id = (select auth.uid())
      and is_child_goal = true
    )
  );
drop policy if exists goals_insert on public.goals;
create policy goals_insert on public.goals for insert to authenticated
  with check ((select private.is_workspace_operator(workspace_id)));
drop policy if exists goals_update on public.goals;
create policy goals_update on public.goals for update to authenticated
  using (
    (select private.is_workspace_operator(workspace_id))
    or (
      (select private.workspace_role(workspace_id)) = 'CHILD'
      and owner_user_id = (select auth.uid())
      and is_child_goal = true
    )
  )
  with check (
    (select private.is_workspace_operator(workspace_id))
    or (
      (select private.workspace_role(workspace_id)) = 'CHILD'
      and owner_user_id = (select auth.uid())
      and is_child_goal = true
    )
  );
drop policy if exists goals_delete on public.goals;
create policy goals_delete on public.goals for delete to authenticated
  using ((select private.is_workspace_operator(workspace_id)));

-- TELEGRAM MESSAGES: apenas operadores do ambiente
drop policy if exists tg_select on public.telegram_messages;
create policy tg_select on public.telegram_messages for select to authenticated
  using ((select private.is_workspace_operator(workspace_id)));
drop policy if exists tg_insert on public.telegram_messages;
create policy tg_insert on public.telegram_messages for insert to authenticated
  with check (
    (select private.is_workspace_operator(workspace_id))
    and user_id = (select auth.uid())
  );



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


-- =============================================================================
-- 5. FIX SIGNUP TRIGGER ("Database error saving new user") & WORKSPACES SELECT
-- =============================================================================

grant usage on schema public to supabase_auth_admin;
grant insert, select, update on public.profiles to supabase_auth_admin;
grant select, insert, update on public.profiles to authenticated;

alter table public.profiles enable row level security;
alter table public.profiles no force row level security;

alter table public.audit_logs enable row level security;
alter table public.audit_logs no force row level security;

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_name text;
  v_initials text;
  v_pair_code text;
begin
  v_email := coalesce(
    nullif(lower(trim(new.email)), ''),
    new.id::text || '@user.uny.local'
  );
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(v_email, '@', 1), ''),
    'Usuário'
  );
  v_initials := coalesce(
    nullif(upper(left(regexp_replace(v_name, '\s+', '', 'g'), 2)), ''),
    'UN'
  );
  v_pair_code := 'UNY-' || upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 4));

  insert into public.profiles (id, name, email, avatar_initials, telegram_pair_code)
  values (
    new.id,
    v_name,
    v_email,
    v_initials,
    v_pair_code
  )
  on conflict do nothing;

  return new;
exception
  when others then
    raise warning 'public.handle_new_user failed for user %: %', new.id, sqlerrm;
    return new;
end;
$$;

grant execute on function public.handle_new_user() to supabase_auth_admin;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop policy if exists workspaces_select on public.workspaces;
create policy workspaces_select on public.workspaces
  for select to authenticated
  using (
    created_by = (select auth.uid())
    or (select private.workspace_role(id)) is not null
  );

insert into public.profiles (id, name, email, avatar_initials, telegram_pair_code)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'name'), ''), nullif(split_part(coalesce(u.email, ''), '@', 1), ''), 'Usuário'),
  coalesce(nullif(lower(trim(u.email)), ''), u.id::text || '@user.uny.local'),
  coalesce(nullif(upper(left(regexp_replace(coalesce(nullif(trim(u.raw_user_meta_data ->> 'name'), ''), split_part(coalesce(u.email, 'UN'), '@', 1)), '\s+', '', 'g'), 2)), ''), 'UN'),
  'UNY-' || upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 4))
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict do nothing;
