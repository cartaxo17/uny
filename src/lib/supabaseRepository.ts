import { supabase } from './supabase';
import type {
  ApprovalStatus,
  AuditLogEntry,
  CreditCard,
  Debt,
  Goal,
  Investment,
  PlanTier,
  TelegramMessage,
  ThirdPartySettlement,
  Transaction,
  User,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceType,
} from '../types/uny';

interface DbProfile {
  id: string;
  name: string;
  email: string;
  avatar_initials: string;
  avatar_color: string;
  is_super_admin: boolean;
  two_factor_enabled: boolean;
  telegram_linked: boolean;
  telegram_handle: string | null;
  telegram_pair_code: string;
}

interface DbWorkspace {
  id: string;
  name: string;
  type: WorkspaceType;
  currency: 'BRL';
  created_at: string;
  description: string | null;
  plan: PlanTier;
  status: 'ACTIVE' | 'SUSPENDED';
  theme: 'light' | 'dark';
  debt_monthly_budget: number | string;
}

interface DbWorkspaceMember {
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  monthly_allowance: number | string | null;
  joined_at: string;
}

interface DbCard {
  id: string;
  workspace_id: string;
  name: string;
  bank: string;
  last_four: string;
  credit_limit: number | string;
  closing_day: number;
  due_day: number;
  color: CreditCard['color'];
  holder_user_id: string;
}

interface DbTransaction {
  id: string;
  workspace_id: string;
  title: string;
  amount: number | string;
  type: Transaction['type'];
  frequency: Transaction['frequency'];
  category: string;
  date: string;
  month_key: string;
  status: Transaction['status'];
  payment_method: Transaction['paymentMethod'];
  card_id: string | null;
  installment_group_id: string | null;
  installment_number: number | null;
  total_installments: number | null;
  created_by_user_id: string;
  notes: string | null;
  source: Transaction['source'];
  approval_status: ApprovalStatus | null;
  is_child_expense: boolean;
  is_employee_expense: boolean;
}

interface DbThirdParty {
  id: string;
  workspace_id: string;
  person_name: string;
  description: string;
  total_amount: number | string;
  settled_amount: number | string;
  direction: ThirdPartySettlement['direction'];
  due_date: string;
  status: ThirdPartySettlement['status'];
  category: string | null;
  notes: string | null;
  card_name: string | null;
  total_installments: number | null;
  paid_installments: number | null;
}

interface DbDebt {
  id: string;
  workspace_id: string;
  creditor: string;
  description: string;
  original_amount: number | string;
  current_balance: number | string;
  discount_offer_amount: number | string;
  monthly_interest_rate: number | string;
  due_date: string;
  status: Debt['status'];
  category: string;
  priority_order: number;
}

interface DbGoal {
  id: string;
  workspace_id: string;
  title: string;
  target_amount: number | string;
  current_amount: number | string;
  deadline: string;
  monthly_contribution: number | string;
  category: string;
  owner_user_id: string | null;
  is_child_goal: boolean;
}

interface DbInvestment {
  id: string;
  workspace_id: string;
  name: string;
  type: Investment['type'];
  institution: string;
  invested_amount: number | string;
  current_value: number | string;
  monthly_yield_pct: number | string;
  liquidity: Investment['liquidity'];
  linked_goal_id: string | null;
}

interface DbTelegramMessage {
  id: string;
  workspace_id: string;
  sender: 'USER' | 'BOT';
  body: string;
  linked_transaction_id: string | null;
  is_receipt_ocr: boolean;
  created_at: string;
}

interface DbAuditLog {
  id: string;
  workspace_id: string | null;
  actor_user_id: string;
  actor_name: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  metadata: Record<string, string | number | boolean> | null;
  created_at: string;
}

export interface HydratedCloudData {
  users: User[];
  workspaces: Workspace[];
  transactions: Transaction[];
  cards: CreditCard[];
  thirdParties: ThirdPartySettlement[];
  debts: Debt[];
  goals: Goal[];
  investments: Investment[];
  telegramMessages: TelegramMessage[];
  auditLogs: AuditLogEntry[];
  debtMonthlyBudgetByWorkspace: Record<string, number>;
}

function mapProfile(row: DbProfile): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarInitials: row.avatar_initials || 'UN',
    avatarColor: row.avatar_color || 'bg-slate-900 text-white',
    isSuperAdmin: Boolean(row.is_super_admin),
    twoFactorEnabled: Boolean(row.two_factor_enabled),
    twoFactorSecret: 'JBSW Y3DP EHPK 3PXP',
    twoFactorBackupCodes: ['4821-9034', '7712-3498', '1950-6621', '8304-5519'],
    telegramLinked: Boolean(row.telegram_linked),
    telegramHandle: row.telegram_handle ?? undefined,
    telegramPairCode: row.telegram_pair_code || 'UNY-7K4M',
  };
}

function mapCard(row: DbCard): CreditCard {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    bank: row.bank,
    lastFour: row.last_four,
    limit: Number(row.credit_limit),
    closingDay: row.closing_day,
    dueDay: row.due_day,
    color: row.color,
    holderUserId: row.holder_user_id,
  };
}

function mapTransaction(row: DbTransaction): Transaction {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    amount: Number(row.amount),
    type: row.type,
    frequency: row.frequency,
    category: row.category,
    date: row.date,
    monthKey: row.month_key,
    status: row.status,
    paymentMethod: row.payment_method,
    cardId: row.card_id ?? undefined,
    installmentGroupId: row.installment_group_id ?? undefined,
    installmentNumber: row.installment_number ?? undefined,
    totalInstallments: row.total_installments ?? undefined,
    createdByUserId: row.created_by_user_id,
    notes: row.notes ?? undefined,
    source: row.source,
    approvalStatus: row.approval_status ?? undefined,
    isChildExpense: row.is_child_expense,
    isEmployeeExpense: row.is_employee_expense,
  };
}

function mapThirdParty(row: DbThirdParty): ThirdPartySettlement {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    personName: row.person_name,
    description: row.description,
    totalAmount: Number(row.total_amount),
    settledAmount: Number(row.settled_amount),
    direction: row.direction,
    dueDate: row.due_date,
    status: row.status,
    category: row.category ?? undefined,
    notes: row.notes ?? undefined,
    cardName: row.card_name ?? undefined,
    totalInstallments: row.total_installments ?? undefined,
    paidInstallments: row.paid_installments ?? undefined,
  };
}

function mapDebt(row: DbDebt): Debt {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    creditor: row.creditor,
    description: row.description,
    originalAmount: Number(row.original_amount),
    currentBalance: Number(row.current_balance),
    discountOfferAmount: Number(row.discount_offer_amount),
    monthlyInterestRate: Number(row.monthly_interest_rate),
    dueDate: row.due_date,
    status: row.status,
    category: row.category,
    priorityOrder: row.priority_order,
  };
}

function mapGoal(row: DbGoal): Goal {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    targetAmount: Number(row.target_amount),
    currentAmount: Number(row.current_amount),
    deadline: row.deadline,
    monthlyContribution: Number(row.monthly_contribution),
    category: row.category,
    ownerUserId: row.owner_user_id ?? undefined,
    isChildGoal: row.is_child_goal,
  };
}

function mapInvestment(row: DbInvestment): Investment {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    type: row.type,
    institution: row.institution,
    investedAmount: Number(row.invested_amount),
    currentValue: Number(row.current_value),
    monthlyYieldPct: Number(row.monthly_yield_pct),
    liquidity: row.liquidity,
    linkedGoalId: row.linked_goal_id ?? undefined,
  };
}

function mapTelegramMessage(row: DbTelegramMessage): TelegramMessage {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    sender: row.sender,
    text: row.body,
    timestamp: new Date(row.created_at).toTimeString().slice(0, 5),
    linkedTransactionId: row.linked_transaction_id ?? undefined,
    isReceiptOcr: row.is_receipt_ocr,
  };
}

function mapAuditLog(row: DbAuditLog): AuditLogEntry {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    actorUserId: row.actor_user_id,
    actorName: row.actor_name,
    action: row.action,
    resourceType: row.resource_type,
    resourceId: row.resource_id ?? undefined,
    severity: row.severity,
    metadata: row.metadata ?? undefined,
    createdAt: row.created_at,
  };
}

export function isSchemaMissingError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST205' ||
    err.code === '42P01' ||
    Boolean(err.message && /does not exist|Could not find the table/i.test(err.message))
  );
}

export async function fetchAllCloudData(userId: string, userEmail: string, userName: string): Promise<{
  ok: boolean;
  schemaMissing?: boolean;
  error?: string;
  data?: HydratedCloudData;
}> {
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  // Ensure profile exists (in case user signed up before schema trigger)
  const { data: existingProfile, error: profErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (profErr) {
    if (isSchemaMissingError(profErr)) {
      return { ok: false, schemaMissing: true, error: 'Tabelas do Uny ainda não foram criadas no Supabase.' };
    }
    return { ok: false, error: profErr.message };
  }

  if (!existingProfile) {
    const cleanName = userName || userEmail.split('@')[0];
    await supabase.from('profiles').insert({
      id: userId,
      name: cleanName,
      email: userEmail.toLowerCase(),
      avatar_initials: cleanName.slice(0, 2).toUpperCase(),
    });
  }

  const [wsRes, memRes, profAllRes] = await Promise.all([
    supabase.from('workspaces').select('*').order('created_at', { ascending: true }),
    supabase.from('workspace_members').select('*'),
    supabase.from('profiles').select('*'),
  ]);

  if (wsRes.error) {
    return {
      ok: false,
      schemaMissing: isSchemaMissingError(wsRes.error),
      error: wsRes.error.message,
    };
  }

  let wsRows = (wsRes.data ?? []) as DbWorkspace[];
  let memRows = (memRes.data ?? []) as DbWorkspaceMember[];

  // Auto-create initial personal workspace for brand-new cloud user
  if (wsRows.length === 0) {
    const firstName = (userName || userEmail.split('@')[0]).split(' ')[0];
    const { data: createdWs, error: createWsErr } = await supabase
      .from('workspaces')
      .insert({
        name: `Casa de ${firstName}`,
        type: 'HOUSE',
        description: 'Ambiente pessoal criado automaticamente',
        created_by: userId,
      })
      .select('*')
      .single();

    if (!createWsErr && createdWs) {
      const { data: createdMem } = await supabase
        .from('workspace_members')
        .insert({
          workspace_id: createdWs.id,
          user_id: userId,
          role: 'ADMIN',
        })
        .select('*')
        .single();
      wsRows = [createdWs as DbWorkspace];
      if (createdMem) memRows = [createdMem as DbWorkspaceMember];
    }
  }

  const [txRes, cardRes, tpRes, debtRes, goalRes, invRes, tgRes, auditRes] = await Promise.all([
    supabase.from('transactions').select('*').order('date', { ascending: false }),
    supabase.from('credit_cards').select('*'),
    supabase.from('third_party_settlements').select('*').order('due_date', { ascending: true }),
    supabase.from('debts').select('*').order('priority_order', { ascending: true }),
    supabase.from('goals').select('*').order('deadline', { ascending: true }),
    supabase.from('investments').select('*'),
    supabase.from('telegram_messages').select('*').order('created_at', { ascending: true }),
    supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(150),
  ]);

  const membersByWs = new Map<string, WorkspaceMember[]>();
  for (const m of memRows) {
    const list = membersByWs.get(m.workspace_id) ?? [];
    list.push({
      userId: m.user_id,
      role: m.role,
      joinedAt: m.joined_at.slice(0, 10),
      monthlyAllowance: m.monthly_allowance !== null ? Number(m.monthly_allowance) : undefined,
    });
    membersByWs.set(m.workspace_id, list);
  }

  const debtMonthlyBudgetByWorkspace: Record<string, number> = {};
  const workspaces: Workspace[] = wsRows.map((w) => {
    debtMonthlyBudgetByWorkspace[w.id] = Number(w.debt_monthly_budget) || 1500;
    return {
      id: w.id,
      name: w.name,
      type: w.type,
      currency: 'BRL',
      createdAt: w.created_at.slice(0, 10),
      description: w.description ?? undefined,
      plan: w.plan,
      status: w.status,
      theme: w.theme ?? 'light',
      members: membersByWs.get(w.id) ?? [],
    };
  });

  return {
    ok: true,
    data: {
      users: ((profAllRes.data ?? []) as DbProfile[]).map(mapProfile),
      workspaces,
      transactions: ((txRes.data ?? []) as DbTransaction[]).map(mapTransaction),
      cards: ((cardRes.data ?? []) as DbCard[]).map(mapCard),
      thirdParties: ((tpRes.data ?? []) as DbThirdParty[]).map(mapThirdParty),
      debts: ((debtRes.data ?? []) as DbDebt[]).map(mapDebt),
      goals: ((goalRes.data ?? []) as DbGoal[]).map(mapGoal),
      investments: ((invRes.data ?? []) as DbInvestment[]).map(mapInvestment),
      telegramMessages: ((tgRes.data ?? []) as DbTelegramMessage[]).map(mapTelegramMessage),
      auditLogs: auditRes.error ? [] : ((auditRes.data ?? []) as DbAuditLog[]).map(mapAuditLog),
      debtMonthlyBudgetByWorkspace,
    },
  };
}

// =============================================================================
// WRITE HELPERS (FIRE-AND-SYNC TO SUPABASE POSTGRES)
// =============================================================================

export async function cloudCreateWorkspace(params: {
  id?: string;
  name: string;
  type: WorkspaceType;
  description?: string;
  createdBy: string;
}) {
  if (!supabase) return null;
  const { data: ws, error } = await supabase
    .from('workspaces')
    .insert({
      ...(params.id ? { id: params.id } : {}),
      name: params.name,
      type: params.type,
      description: params.description ?? null,
      plan: params.type === 'COMPANY' ? 'PRO' : 'FREE',
      created_by: params.createdBy,
    })
    .select('*')
    .single();
  if (error || !ws) return null;

  await supabase.from('workspace_members').insert({
    workspace_id: ws.id,
    user_id: params.createdBy,
    role: 'ADMIN',
  });
  return ws as DbWorkspace;
}

export async function cloudUpdateWorkspace(
  workspaceId: string,
  patch: Partial<{ name: string; description: string; theme: 'light' | 'dark'; debt_monthly_budget: number; plan: PlanTier; status: 'ACTIVE' | 'SUSPENDED' }>
) {
  if (!supabase) return;
  await supabase.from('workspaces').update(patch).eq('id', workspaceId);
}

export async function cloudDeleteWorkspace(workspaceId: string) {
  if (!supabase) return;
  await supabase.from('workspaces').delete().eq('id', workspaceId);
}

export async function cloudInsertTransactions(rows: Transaction[]) {
  if (!supabase || rows.length === 0) return;
  await supabase.from('transactions').insert(
    rows.map((t) => ({
      id: t.id,
      workspace_id: t.workspaceId,
      title: t.title,
      amount: t.amount,
      type: t.type,
      frequency: t.frequency,
      category: t.category,
      date: t.date,
      month_key: t.monthKey,
      status: t.status,
      payment_method: t.paymentMethod,
      card_id: t.cardId ?? null,
      installment_group_id: t.installmentGroupId ?? null,
      installment_number: t.installmentNumber ?? null,
      total_installments: t.totalInstallments ?? null,
      created_by_user_id: t.createdByUserId,
      notes: t.notes ?? null,
      source: t.source ?? 'WEB',
      approval_status: t.approvalStatus ?? null,
      is_child_expense: Boolean(t.isChildExpense),
      is_employee_expense: Boolean(t.isEmployeeExpense),
    }))
  );
}

export async function cloudUpdateTransaction(
  id: string,
  patch: Partial<{ status: Transaction['status']; approval_status: ApprovalStatus }>
) {
  if (!supabase) return;
  await supabase.from('transactions').update(patch).eq('id', id);
}

export async function cloudDeleteTransaction(id: string, installmentGroupId?: string) {
  if (!supabase) return;
  if (installmentGroupId) {
    await supabase.from('transactions').delete().eq('installment_group_id', installmentGroupId);
  } else {
    await supabase.from('transactions').delete().eq('id', id);
  }
}

export async function cloudInsertCard(card: CreditCard) {
  if (!supabase) return;
  await supabase.from('credit_cards').insert({
    id: card.id,
    workspace_id: card.workspaceId,
    name: card.name,
    bank: card.bank,
    last_four: card.lastFour,
    credit_limit: card.limit,
    closing_day: card.closingDay,
    due_day: card.dueDay,
    color: card.color,
    holder_user_id: card.holderUserId,
  });
}

export async function cloudDeleteCard(cardId: string) {
  if (!supabase) return;
  await supabase.from('credit_cards').delete().eq('id', cardId);
}

export async function cloudInsertThirdParty(tp: ThirdPartySettlement) {
  if (!supabase) return;
  await supabase.from('third_party_settlements').insert({
    id: tp.id,
    workspace_id: tp.workspaceId,
    person_name: tp.personName,
    description: tp.description,
    total_amount: tp.totalAmount,
    settled_amount: tp.settledAmount,
    direction: tp.direction,
    due_date: tp.dueDate,
    status: tp.status,
    category: tp.category ?? null,
    notes: tp.notes ?? null,
    card_name: tp.cardName ?? null,
    total_installments: tp.totalInstallments ?? null,
    paid_installments: tp.paidInstallments ?? null,
  });
}

export async function cloudUpdateThirdParty(
  id: string,
  patch: Partial<{ settled_amount: number; status: ThirdPartySettlement['status']; paid_installments: number }>
) {
  if (!supabase) return;
  await supabase.from('third_party_settlements').update(patch).eq('id', id);
}

export async function cloudDeleteThirdParty(id: string) {
  if (!supabase) return;
  await supabase.from('third_party_settlements').delete().eq('id', id);
}

export async function cloudInsertDebt(debt: Debt) {
  if (!supabase) return;
  await supabase.from('debts').insert({
    id: debt.id,
    workspace_id: debt.workspaceId,
    creditor: debt.creditor,
    description: debt.description,
    original_amount: debt.originalAmount,
    current_balance: debt.currentBalance,
    discount_offer_amount: debt.discountOfferAmount,
    monthly_interest_rate: debt.monthlyInterestRate,
    due_date: debt.dueDate,
    status: debt.status,
    category: debt.category,
    priority_order: debt.priorityOrder,
  });
}

export async function cloudUpdateDebt(
  id: string,
  patch: Partial<{ priority_order: number; status: Debt['status']; discount_offer_amount: number }>
) {
  if (!supabase) return;
  await supabase.from('debts').update(patch).eq('id', id);
}

export async function cloudDeleteDebt(id: string) {
  if (!supabase) return;
  await supabase.from('debts').delete().eq('id', id);
}

export async function cloudInsertGoal(goal: Goal) {
  if (!supabase) return;
  await supabase.from('goals').insert({
    id: goal.id,
    workspace_id: goal.workspaceId,
    title: goal.title,
    target_amount: goal.targetAmount,
    current_amount: goal.currentAmount,
    deadline: goal.deadline,
    monthly_contribution: goal.monthlyContribution,
    category: goal.category,
    owner_user_id: goal.ownerUserId ?? null,
    is_child_goal: Boolean(goal.isChildGoal),
  });
}

export async function cloudUpdateGoalAmount(id: string, currentAmount: number) {
  if (!supabase) return;
  await supabase.from('goals').update({ current_amount: currentAmount }).eq('id', id);
}

export async function cloudDeleteGoal(id: string) {
  if (!supabase) return;
  await supabase.from('goals').delete().eq('id', id);
}

export async function cloudInsertInvestment(inv: Investment) {
  if (!supabase) return;
  await supabase.from('investments').insert({
    id: inv.id,
    workspace_id: inv.workspaceId,
    name: inv.name,
    type: inv.type,
    institution: inv.institution,
    invested_amount: inv.investedAmount,
    current_value: inv.currentValue,
    monthly_yield_pct: inv.monthlyYieldPct,
    liquidity: inv.liquidity,
    linked_goal_id: inv.linkedGoalId ?? null,
  });
}

export async function cloudUpdateInvestment(id: string, investedAmount: number, currentValue: number) {
  if (!supabase) return;
  await supabase
    .from('investments')
    .update({ invested_amount: investedAmount, current_value: currentValue })
    .eq('id', id);
}

export async function cloudDeleteInvestment(id: string) {
  if (!supabase) return;
  await supabase.from('investments').delete().eq('id', id);
}

export async function cloudUpdateProfile(
  userId: string,
  patch: Partial<{ name: string; email: string; two_factor_enabled: boolean; telegram_linked: boolean; telegram_handle: string | null; telegram_pair_code: string }>
) {
  if (!supabase) return;
  await supabase.from('profiles').update(patch).eq('id', userId);
}

export async function cloudInsertAuditLog(entry: AuditLogEntry) {
  if (!supabase) return;
  await supabase.from('audit_logs').insert({
    id: entry.id,
    workspace_id: entry.workspaceId,
    actor_user_id: entry.actorUserId,
    actor_name: entry.actorName,
    action: entry.action,
    resource_type: entry.resourceType,
    resource_id: entry.resourceId ?? null,
    severity: entry.severity,
    metadata: entry.metadata ?? {},
  });
}
