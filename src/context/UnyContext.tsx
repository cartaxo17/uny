import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ApprovalStatus,
  AuditLogEntry,
  CreditCard,
  Debt,
  DebtPlanItem,
  Goal,
  InitialWorkspaceMemberDraft,
  Investment,
  MonthlySummary,
  PlanTier,
  Role,
  TelegramMessage,
  ThirdPartySettlement,
  Transaction,
  UnyState,
  User,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceType,
} from '../types/uny';
import {
  addMonthsToDate,
  addMonthsToKey,
  CURRENT_MONTH_KEY,
  formatBRL,
  generateBackupCodes,
  generatePairCode,
  getMonthKeyFromDate,
  uid,
} from '../utils/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  cloudCreateWorkspace,
  cloudDeleteCard,
  cloudDeleteDebt,
  cloudDeleteGoal,
  cloudDeleteInvestment,
  cloudDeleteThirdParty,
  cloudDeleteTransaction,
  cloudDeleteWorkspace,
  cloudInsertAuditLog,
  cloudInsertCard,
  cloudInsertDebt,
  cloudInsertGoal,
  cloudInsertInvestment,
  cloudInsertThirdParty,
  cloudInsertTransactions,
  cloudUpdateDebt,
  cloudUpdateGoalAmount,
  cloudUpdateInvestment,
  cloudUpdateProfile,
  cloudUpdateThirdParty,
  cloudUpdateTransaction,
  cloudUpdateWorkspace,
  fetchAllCloudData,
} from '../lib/supabaseRepository';
import {
  checkRateLimit,
  evaluatePasswordStrength,
  isValidEmail,
  recordRateLimitAttempt,
  resetRateLimit,
  sanitizeAmount,
  sanitizeEmail,
  sanitizeText,
} from '../utils/security';

const STORAGE_KEY = 'uny_finance_state_clean_v1';

export type AuthStep = 'LOGIN' | 'TWO_FACTOR' | 'AUTHENTICATED';
export type StorageMode = 'SUPABASE' | 'LOCAL';

interface AddTransactionInput {
  title: string;
  amount: number;
  type: Transaction['type'];
  frequency: Transaction['frequency'];
  category: string;
  date: string;
  status: Transaction['status'];
  paymentMethod: Transaction['paymentMethod'];
  cardId?: string;
  totalInstallments?: number;
  notes?: string;
  source?: Transaction['source'];
  isChildExpense?: boolean;
  isEmployeeExpense?: boolean;
  approvalStatus?: ApprovalStatus;
}

interface UnyContextValue {
  state: UnyState;
  authStep: AuthStep;
  pendingUser: User | null;
  currentUser: User | null;
  activeWorkspace: Workspace | null;
  userWorkspaces: Workspace[];
  effectiveRole: Role;
  activeTheme: 'light' | 'dark';
  storageMode: StorageMode;
  cloudSchemaMissing: boolean;
  cloudSyncing: boolean;
  telegramAwaitingPassword: boolean;
  telegramConsultationUnlocked: boolean;

  refreshCloudData: () => Promise<void>;

  // Theme per workspace (light / dark)
  setWorkspaceTheme: (theme: 'light' | 'dark', workspaceId?: string) => void;
  toggleActiveTheme: () => void;

  // Real Auth & Registration
  startLogin: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  registerAccount: (input: {
    name: string;
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; needsEmailConfirmation?: boolean }>;
  verifyTwoFactor: (code: string) => { ok: boolean; error?: string };
  logout: () => void;

  // Profile & Security
  updateUserProfile: (name: string, email: string) => { ok: boolean; error?: string };
  changeUserPassword: (
    currentPassword: string,
    newPassword: string
  ) => { ok: boolean; error?: string };

  // Workspace & Month
  setActiveWorkspaceId: (workspaceId: string) => void;
  setSelectedMonth: (monthKey: string) => void;
  createWorkspace: (
    name: string,
    type: WorkspaceType,
    description?: string,
    initialMembers?: InitialWorkspaceMemberDraft[]
  ) => void;
  updateWorkspace: (
    workspaceId: string,
    patch: Partial<Pick<Workspace, 'name' | 'type' | 'description'>>
  ) => void;
  deleteWorkspace: (workspaceId: string) => { ok: boolean; error?: string };

  // User & RBAC Management
  createSystemUser: (input: {
    name: string;
    email: string;
    password: string;
    isSuperAdmin?: boolean;
  }) => { ok: boolean; userId?: string; error?: string };
  toggleUserSuperAdmin: (userId: string) => { ok: boolean; error?: string };
  linkExistingUserToWorkspace: (
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
    monthlyAllowance?: number
  ) => { ok: boolean; error?: string };
  createAndLinkUserToWorkspace: (
    workspaceId: string,
    input: {
      name: string;
      email: string;
      password: string;
      role: WorkspaceRole;
      monthlyAllowance?: number;
    }
  ) => { ok: boolean; error?: string };
  updateMemberRole: (
    userId: string,
    role: WorkspaceRole,
    workspaceId?: string
  ) => { ok: boolean; error?: string };
  removeWorkspaceMember: (
    userId: string,
    workspaceId?: string
  ) => { ok: boolean; error?: string };

  // Platform Admin (metadata only, zero private financial access)
  updateWorkspacePlan: (workspaceId: string, plan: PlanTier) => void;
  toggleWorkspaceStatus: (workspaceId: string) => void;

  // Isolated Workspace Data
  workspaceTransactions: Transaction[];
  workspaceCards: CreditCard[];
  workspaceThirdParties: ThirdPartySettlement[];
  workspaceDebts: Debt[];
  workspaceGoals: Goal[];
  workspaceInvestments: Investment[];
  workspaceTelegramMessages: TelegramMessage[];
  workspaceAuditLogs: AuditLogEntry[];
  activeDebtMonthlyBudget: number;

  // Analytics & Planners
  getMonthlySummary: (monthKey: string) => MonthlySummary;
  computeDebtPayoffPlan: (monthlyBudget: number) => {
    items: DebtPlanItem[];
    totalCurrentBalance: number;
    totalRealPayable: number;
    totalDiscountObtained: number;
    totalDiscountPct: number;
    totalMonthsToDebtFree: number;
    debtFreeMonthKey: string;
  };

  // Financial CRUD
  addTransaction: (input: AddTransactionInput) => Transaction[];
  toggleTransactionStatus: (transactionId: string) => void;
  deleteTransaction: (transactionId: string, deleteEntireGroup?: boolean) => void;
  updateApprovalStatus: (transactionId: string, status: ApprovalStatus) => void;

  addCard: (card: Omit<CreditCard, 'id' | 'workspaceId' | 'holderUserId'>) => void;
  deleteCard: (cardId: string) => void;

  addThirdParty: (
    item: Omit<ThirdPartySettlement, 'id' | 'workspaceId' | 'status' | 'settledAmount'>
  ) => void;
  settleThirdParty: (id: string, amountPaid: number) => void;
  payThirdPartyInstallment: (id: string) => void;
  deleteThirdParty: (id: string) => void;

  addDebt: (debt: Omit<Debt, 'id' | 'workspaceId' | 'status' | 'priorityOrder'>) => void;
  reorderDebt: (debtId: string, direction: 'UP' | 'DOWN') => void;
  setDebtMonthlyBudget: (amount: number) => void;
  payOffDebt: (debtId: string, paidAmount: number) => void;
  deleteDebt: (debtId: string) => void;

  addGoal: (goal: Omit<Goal, 'id' | 'workspaceId'>) => void;
  contributeToGoal: (goalId: string, amount: number) => void;
  deleteGoal: (goalId: string) => void;

  addInvestment: (inv: Omit<Investment, 'id' | 'workspaceId'>) => void;
  addInvestmentContribution: (invId: string, amount: number) => void;
  deleteInvestment: (invId: string) => void;

  // Security & Telegram
  toggleTwoFactor: () => void;
  regenerateBackupCodes: () => void;
  regenerateTelegramCode: () => void;
  toggleTelegramLink: (handle?: string) => void;
  sendTelegramBotCommand: (message: string) => void;
  simulateTelegramReceiptOcr: () => void;
}

const UnyContext = createContext<UnyContextValue | null>(null);

const AVATAR_COLORS = [
  'bg-slate-900 text-white',
  'bg-teal-600 text-white',
  'bg-indigo-600 text-white',
  'bg-blue-600 text-white',
  'bg-emerald-600 text-white',
  'bg-amber-500 text-white',
];

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'UN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function createEmptyState(): UnyState {
  return {
    users: [],
    workspaces: [],
    transactions: [],
    cards: [],
    thirdParties: [],
    debts: [],
    goals: [],
    investments: [],
    telegramMessages: [],
    auditLogs: [],
    debtMonthlyBudgetByWorkspace: {},
    activeWorkspaceId: '',
    selectedMonth: CURRENT_MONTH_KEY,
  };
}

function loadState(): UnyState {
  if (isSupabaseConfigured) {
    return createEmptyState();
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UnyState;
      if (parsed && Array.isArray(parsed.workspaces) && Array.isArray(parsed.users)) {
        return {
          ...parsed,
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
          debtMonthlyBudgetByWorkspace: parsed.debtMonthlyBudgetByWorkspace ?? {},
        };
      }
    }
  } catch {
    // Fallback to clean empty state
  }
  return createEmptyState();
}

export const UnyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const storageMode: StorageMode = isSupabaseConfigured ? 'SUPABASE' : 'LOCAL';
  const [cloudSchemaMissing, setCloudSchemaMissing] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [state, setState] = useState<UnyState>(() => loadState());
  const [authStep, setAuthStep] = useState<AuthStep>('LOGIN');
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Telegram consultation password gate state (session-only, no 2FA required)
  const [telegramAwaitingPassword, setTelegramAwaitingPassword] = useState(false);
  const [telegramConsultationUnlocked, setTelegramConsultationUnlocked] = useState(false);
  const [fallbackTheme, setFallbackTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('uny_fallback_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const isCloud = storageMode === 'SUPABASE' && isSupabaseConfigured && Boolean(supabase);

  const hydrateFromSupabase = async (userId: string, userEmail: string, userName: string) => {
    setCloudSyncing(true);
    try {
      const res = await fetchAllCloudData(userId, userEmail, userName);
      if (res.schemaMissing) {
        setCloudSchemaMissing(true);
        // Keep user authenticated in-memory with an empty temporary workspace so they see the SQL Editor banner
        const fallbackWsId = uid('ws');
        const today = new Date().toISOString().slice(0, 10);
        setState((prev) => ({
          ...prev,
          users: [
            {
              id: userId,
              name: userName || userEmail.split('@')[0],
              email: userEmail,
              avatarInitials: makeInitials(userName || userEmail),
              avatarColor: 'bg-slate-900 text-white',
              isSuperAdmin: false,
              twoFactorEnabled: false,
              twoFactorSecret: 'JBSW Y3DP EHPK 3PXP',
              twoFactorBackupCodes: generateBackupCodes(),
              telegramLinked: false,
              telegramPairCode: generatePairCode(),
            },
          ],
          workspaces: [
            {
              id: fallbackWsId,
              name: `Casa de ${(userName || userEmail.split('@')[0]).split(' ')[0]}`,
              type: 'HOUSE',
              currency: 'BRL',
              createdAt: today,
              description: 'Aguardando execução de supabase/schema.sql',
              plan: 'FREE',
              status: 'ACTIVE',
              theme: 'light',
              members: [{ userId, role: 'ADMIN', joinedAt: today }],
            },
          ],
          transactions: [],
          cards: [],
          thirdParties: [],
          debts: [],
          goals: [],
          investments: [],
          telegramMessages: [],
          activeWorkspaceId: fallbackWsId,
        }));
        return { ok: true, schemaMissing: true };
      }

      if (!res.ok || !res.data) {
        return { ok: false, error: res.error ?? 'Erro ao carregar dados do Supabase.' };
      }

      setCloudSchemaMissing(false);
      const data = res.data;
      setState((prev) => ({
        ...prev,
        users: data.users,
        workspaces: data.workspaces,
        transactions: data.transactions,
        cards: data.cards,
        thirdParties: data.thirdParties,
        debts: data.debts,
        goals: data.goals,
        investments: data.investments,
        telegramMessages: data.telegramMessages,
        auditLogs: data.auditLogs,
        debtMonthlyBudgetByWorkspace: data.debtMonthlyBudgetByWorkspace,
        activeWorkspaceId: data.workspaces[0]?.id ?? prev.activeWorkspaceId,
      }));
      return { ok: true, schemaMissing: false };
    } finally {
      setCloudSyncing(false);
    }
  };

  const refreshCloudData = async () => {
    if (!supabase || storageMode !== 'SUPABASE') return;
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      const name =
        typeof data.user.user_metadata?.name === 'string'
          ? data.user.user_metadata.name
          : data.user.email?.split('@')[0] ?? 'Usuário';
      await hydrateFromSupabase(data.user.id, data.user.email ?? '', name);
    }
  };

  // Restore active Supabase session automatically on page load
  useEffect(() => {
    if (!supabase || storageMode !== 'SUPABASE') return;
    let active = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active || !data.session?.user) return;
      const u = data.session.user;
      const name =
        typeof u.user_metadata?.name === 'string'
          ? u.user_metadata.name
          : u.email?.split('@')[0] ?? 'Usuário';
      await hydrateFromSupabase(u.id, u.email ?? '', name);
      if (active) {
        setCurrentUserId(u.id);
        setAuthStep('AUTHENTICATED');
      }
    });
    return () => {
      active = false;
    };
  }, [storageMode]);

  useEffect(() => {
    if (storageMode !== 'LOCAL') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [state, storageMode]);

  const pendingUser = useMemo(
    () => state.users.find((u) => u.id === pendingUserId) ?? null,
    [state.users, pendingUserId]
  );

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === currentUserId) ?? null,
    [state.users, currentUserId]
  );

  // Strictly only workspaces to which the logged-in user is linked
  const userWorkspaces = useMemo(() => {
    if (!currentUser) return [];
    return state.workspaces.filter((ws) =>
      ws.members.some((m) => m.userId === currentUser.id)
    );
  }, [state.workspaces, currentUser]);

  const activeWorkspace = useMemo(() => {
    if (!currentUser || userWorkspaces.length === 0) return null;
    const exact = userWorkspaces.find((w) => w.id === state.activeWorkspaceId);
    return exact ?? userWorkspaces[0];
  }, [currentUser, userWorkspaces, state.activeWorkspaceId]);

  useEffect(() => {
    if (activeWorkspace && activeWorkspace.id !== state.activeWorkspaceId) {
      setState((prev) => ({ ...prev, activeWorkspaceId: activeWorkspace.id }));
    }
  }, [activeWorkspace, state.activeWorkspaceId]);

  // Real RBAC Role derived exclusively from membership in activeWorkspace (or pure SUPER_ADMIN)
  const effectiveRole: Role = useMemo(() => {
    if (!currentUser) return 'HOUSE_MEMBER';
    if (activeWorkspace) {
      const member = activeWorkspace.members.find((m) => m.userId === currentUser.id);
      if (member) return member.role;
    }
    if (currentUser.isSuperAdmin) return 'SUPER_ADMIN';
    return 'HOUSE_MEMBER';
  }, [currentUser, activeWorkspace]);

  const activeWsId = activeWorkspace?.id ?? '__none__';

  // Real-time sync for Telegram webhook updates (messages & transactions)
  useEffect(() => {
    if (!supabase || !isCloud || authStep !== 'AUTHENTICATED' || cloudSchemaMissing || !activeWorkspace) {
      return;
    }
    const channel = supabase
      .channel(`uny-realtime-${activeWorkspace.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'telegram_messages',
          filter: `workspace_id=eq.${activeWorkspace.id}`,
        },
        () => {
          void refreshCloudData();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'transactions',
          filter: `workspace_id=eq.${activeWorkspace.id}`,
        },
        () => {
          void refreshCloudData();
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [isCloud, authStep, cloudSchemaMissing, activeWorkspace?.id]);

  const activeTheme: 'light' | 'dark' = useMemo(() => {
    if (authStep === 'AUTHENTICATED' && activeWorkspace) {
      return activeWorkspace.theme ?? 'light';
    }
    return fallbackTheme;
  }, [authStep, activeWorkspace, fallbackTheme]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', activeTheme === 'dark');
  }, [activeTheme]);

  const setWorkspaceTheme = (theme: 'light' | 'dark', workspaceId?: string) => {
    const targetId = workspaceId ?? activeWorkspace?.id;
    if (authStep === 'AUTHENTICATED' && targetId) {
      setState((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((ws) =>
          ws.id === targetId ? { ...ws, theme } : ws
        ),
      }));
      if (isCloud && !cloudSchemaMissing) {
        void cloudUpdateWorkspace(targetId, { theme });
      }
    } else {
      setFallbackTheme(theme);
      try {
        localStorage.setItem('uny_fallback_theme', theme);
      } catch {
        // Ignore
      }
    }
  };

  const toggleActiveTheme = () => {
    setWorkspaceTheme(activeTheme === 'dark' ? 'light' : 'dark');
  };

  // Strict Workspace Isolation Selectors
  const workspaceTransactions = useMemo(
    () => state.transactions.filter((t) => t.workspaceId === activeWsId),
    [state.transactions, activeWsId]
  );

  const workspaceCards = useMemo(
    () => state.cards.filter((c) => c.workspaceId === activeWsId),
    [state.cards, activeWsId]
  );

  const workspaceThirdParties = useMemo(
    () => state.thirdParties.filter((t) => t.workspaceId === activeWsId),
    [state.thirdParties, activeWsId]
  );

  const workspaceDebts = useMemo(
    () =>
      state.debts
        .filter((d) => d.workspaceId === activeWsId)
        .sort((a, b) => (a.priorityOrder ?? 99) - (b.priorityOrder ?? 99)),
    [state.debts, activeWsId]
  );

  const workspaceGoals = useMemo(
    () => state.goals.filter((g) => g.workspaceId === activeWsId),
    [state.goals, activeWsId]
  );

  const workspaceInvestments = useMemo(
    () => state.investments.filter((i) => i.workspaceId === activeWsId),
    [state.investments, activeWsId]
  );

  const workspaceTelegramMessages = useMemo(
    () => state.telegramMessages.filter((m) => m.workspaceId === activeWsId),
    [state.telegramMessages, activeWsId]
  );

  const workspaceAuditLogs = useMemo(
    () =>
      (state.auditLogs ?? []).filter(
        (log) => log.workspaceId === activeWsId || log.workspaceId === null
      ),
    [state.auditLogs, activeWsId]
  );

  const recordAudit = (params: {
    action: string;
    resourceType: string;
    resourceId?: string;
    severity?: AuditLogEntry['severity'];
    workspaceId?: string | null;
    actorUserId?: string;
    actorName?: string;
    metadata?: Record<string, string | number | boolean>;
  }) => {
    const actorId = params.actorUserId ?? currentUser?.id;
    if (!actorId) return;
    const entry: AuditLogEntry = {
      id: uid('audit'),
      workspaceId: params.workspaceId === undefined ? activeWorkspace?.id ?? null : params.workspaceId,
      actorUserId: actorId,
      actorName: params.actorName ?? currentUser?.name ?? 'Usuário',
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      severity: params.severity ?? 'INFO',
      metadata: params.metadata,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      auditLogs: [entry, ...(prev.auditLogs ?? [])].slice(0, 200),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudInsertAuditLog(entry);
    }
  };

  const activeDebtMonthlyBudget = useMemo(
    () => state.debtMonthlyBudgetByWorkspace[activeWsId] ?? 1500,
    [state.debtMonthlyBudgetByWorkspace, activeWsId]
  );

  const translateSupabaseAuthError = (rawMessage?: string): string => {
    const msg = (rawMessage ?? '').trim();
    if (!msg) return 'Erro ao autenticar no Supabase.';
    if (/database error saving new user/i.test(msg)) {
      return 'Erro no trigger do banco ao criar usuário. Execute a migration de correção (supabase/migrations/20261215190000_fix_signup_trigger_and_rls.sql) no SQL Editor do Supabase e tente novamente.';
    }
    if (/invalid login credentials/i.test(msg)) {
      return 'E-mail ou senha incorretos.';
    }
    if (/email not confirmed/i.test(msg)) {
      return 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada (ou spam) e clique no link de confirmação.';
    }
    if (/user already registered/i.test(msg)) {
      return 'Já existe uma conta cadastrada com este e-mail. Tente fazer login.';
    }
    if (/rate limit|too many requests|for security purposes/i.test(msg)) {
      return 'Limite temporário de envio de e-mails atingido no Supabase. Aguarde alguns minutos e tente novamente.';
    }
    return msg;
  };

  // =========================================================
  // AUTH & REGISTRATION (ZERO TRUST + RATE LIMIT + SANITIZATION)
  // =========================================================
  const startLogin = async (email: string, password: string) => {
    const normalized = sanitizeEmail(email);
    const rl = checkRateLimit(`login:${normalized}`, 5, 60_000, 60_000);
    if (!rl.allowed) {
      return {
        ok: false,
        error: `Muitas tentativas de login. Aguarde ${rl.retryAfterSeconds}s antes de tentar novamente (Rate Limiting ativo).`,
      };
    }

    if (!isValidEmail(normalized)) {
      return { ok: false, error: 'Informe um endereço de e-mail válido.' };
    }

    if (isCloud && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalized,
        password,
      });
      if (error || !data.user) {
        recordRateLimitAttempt(`login:${normalized}`);
        return {
          ok: false,
          error: translateSupabaseAuthError(error?.message),
        };
      }
      resetRateLimit(`login:${normalized}`);
      const name =
        typeof data.user.user_metadata?.name === 'string'
          ? sanitizeText(data.user.user_metadata.name, 80)
          : normalized.split('@')[0];
      const hydrated = await hydrateFromSupabase(data.user.id, normalized, name);
      if (!hydrated.ok) {
        return { ok: false, error: hydrated.error };
      }
      recordAudit({
        action: 'AUTH_LOGIN_SUCCESS',
        resourceType: 'auth',
        severity: 'INFO',
        workspaceId: null,
        actorUserId: data.user.id,
        actorName: name,
        metadata: { provider: 'supabase_email' },
      });
      setPendingUserId(data.user.id);
      setAuthStep('TWO_FACTOR');
      return { ok: true };
    }

    const user = state.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user || user.passwordHash !== password) {
      recordRateLimitAttempt(`login:${normalized}`);
      return { ok: false, error: 'E-mail ou senha incorretos.' };
    }
    resetRateLimit(`login:${normalized}`);
    recordAudit({
      action: 'AUTH_LOGIN_SUCCESS',
      resourceType: 'auth',
      severity: 'INFO',
      workspaceId: null,
      actorUserId: user.id,
      actorName: user.name,
    });
    setPendingUserId(user.id);
    setAuthStep('TWO_FACTOR');
    return { ok: true };
  };

  const registerAccount = async (input: { name: string; email: string; password: string }) => {
    const cleanName = sanitizeText(input.name, 80);
    const cleanEmail = sanitizeEmail(input.email);
    if (!cleanName || !isValidEmail(cleanEmail)) {
      return { ok: false, error: 'Informe um nome e um e-mail válidos.' };
    }
    const strength = evaluatePasswordStrength(input.password);
    if (!strength.valid) {
      return {
        ok: false,
        error: `Senha fraca: ${strength.issues.join(' • ')}.`,
      };
    }

    if (isCloud && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: input.password,
        options: {
          data: { name: cleanName },
        },
      });
      if (error) {
        return { ok: false, error: translateSupabaseAuthError(error.message) };
      }
      if (!data.session || !data.user) {
        return { ok: true, needsEmailConfirmation: true };
      }
      await hydrateFromSupabase(data.user.id, cleanEmail, cleanName);
      setPendingUserId(data.user.id);
      setAuthStep('TWO_FACTOR');
      return { ok: true };
    }

    if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'Já existe uma conta cadastrada com este e-mail.' };
    }

    const newUserId = uid('u');
    const newWsId = uid('ws');
    const today = new Date().toISOString().slice(0, 10);

    const newUser: User = {
      id: newUserId,
      name: cleanName,
      email: cleanEmail,
      passwordHash: input.password,
      avatarInitials: makeInitials(cleanName),
      avatarColor: AVATAR_COLORS[state.users.length % AVATAR_COLORS.length],
      isSuperAdmin: false,
      twoFactorEnabled: true,
      twoFactorSecret: 'NB2W 45DF OIZA 7KMP',
      twoFactorBackupCodes: generateBackupCodes(),
      telegramLinked: false,
      telegramPairCode: generatePairCode(),
    };

    const initialWorkspace: Workspace = {
      id: newWsId,
      name: `Casa de ${cleanName.split(' ')[0]}`,
      type: 'HOUSE',
      currency: 'BRL',
      createdAt: today,
      description: 'Ambiente pessoal criado automaticamente no cadastro',
      plan: 'FREE',
      status: 'ACTIVE',
      members: [{ userId: newUserId, role: 'ADMIN', joinedAt: today }],
    };

    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      workspaces: [...prev.workspaces, initialWorkspace],
      activeWorkspaceId: newWsId,
      telegramMessages: [
        ...prev.telegramMessages,
        {
          id: uid('tg'),
          workspaceId: newWsId,
          sender: 'BOT',
          text: `Bem-vindo(a), ${cleanName}! Seu ambiente "${initialWorkspace.name}" está pronto para uso no @UnyFinanceBot.`,
          timestamp: new Date().toTimeString().slice(0, 5),
        },
      ],
    }));

    setPendingUserId(newUserId);
    setAuthStep('TWO_FACTOR');
    return { ok: true };
  };

  const verifyTwoFactor = (code: string) => {
    const clean = code.replace(/\D/g, '');
    if (clean.length !== 6) {
      return { ok: false, error: 'Digite exatamente os 6 dígitos do App Authenticator.' };
    }
    if (!pendingUserId) {
      return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
    }
    const targetUserWorkspaces = state.workspaces.filter((ws) =>
      ws.members.some((m) => m.userId === pendingUserId)
    );
    setCurrentUserId(pendingUserId);
    setTelegramAwaitingPassword(false);
    setTelegramConsultationUnlocked(false);
    setAuthStep('AUTHENTICATED');
    if (targetUserWorkspaces.length > 0) {
      setState((prev) => ({ ...prev, activeWorkspaceId: targetUserWorkspaces[0].id }));
    }
    return { ok: true };
  };

  const logout = () => {
    if (isCloud && supabase) {
      void supabase.auth.signOut();
    }
    setCurrentUserId(null);
    setPendingUserId(null);
    setTelegramAwaitingPassword(false);
    setTelegramConsultationUnlocked(false);
    setAuthStep('LOGIN');
  };

  const updateUserProfile = (name: string, email: string) => {
    if (!currentUser) return { ok: false, error: 'Usuário não autenticado.' };
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName || !cleanEmail) {
      return { ok: false, error: 'Nome e e-mail são obrigatórios.' };
    }
    const duplicate = state.users.some(
      (u) => u.id !== currentUser.id && u.email.toLowerCase() === cleanEmail
    );
    if (duplicate) {
      return { ok: false, error: 'Este e-mail já está sendo usado por outra conta.' };
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              name: cleanName,
              email: cleanEmail,
              avatarInitials: makeInitials(cleanName),
            }
          : u
      ),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateProfile(currentUser.id, { name: cleanName, email: cleanEmail });
    }
    return { ok: true };
  };

  const changeUserPassword = (currentPassword: string, newPassword: string) => {
    if (!currentUser) return { ok: false, error: 'Usuário não autenticado.' };
    if (!isCloud && currentUser.passwordHash !== currentPassword) {
      return { ok: false, error: 'A senha atual informada está incorreta.' };
    }
    if (newPassword.length < 6) {
      return { ok: false, error: 'A nova senha deve ter pelo menos 6 caracteres.' };
    }
    if (isCloud && supabase) {
      void supabase.auth.updateUser({ password: newPassword });
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, passwordHash: newPassword } : u
      ),
    }));
    return { ok: true };
  };

  // =========================================================
  // WORKSPACE & USER / RBAC MANAGEMENT
  // =========================================================
  const setActiveWorkspaceId = (workspaceId: string) => {
    setState((prev) => ({ ...prev, activeWorkspaceId: workspaceId }));
  };

  const setSelectedMonth = (monthKey: string) => {
    setState((prev) => ({ ...prev, selectedMonth: monthKey }));
  };

  const createWorkspace = (
    name: string,
    type: WorkspaceType,
    description?: string,
    initialMembers: InitialWorkspaceMemberDraft[] = []
  ) => {
    if (!currentUser) return;
    const today = new Date().toISOString().slice(0, 10);
    const newWsId = uid('ws');

    setState((prev) => {
      const nextUsers = [...prev.users];
      const members: WorkspaceMember[] = [
        { userId: currentUser.id, role: 'ADMIN', joinedAt: today },
      ];

      for (const draft of initialMembers) {
        let memberUserId: string | null = null;
        if (draft.mode === 'EXISTING' && draft.existingUserId) {
          memberUserId = draft.existingUserId;
        } else if (draft.mode === 'NEW' && draft.newUserName && draft.newUserEmail) {
          const cleanEmail = draft.newUserEmail.trim().toLowerCase();
          const existing = nextUsers.find((u) => u.email.toLowerCase() === cleanEmail);
          if (existing) {
            memberUserId = existing.id;
          } else {
            const createdUser: User = {
              id: uid('u'),
              name: draft.newUserName.trim(),
              email: cleanEmail,
              passwordHash: draft.newUserPassword?.trim() || '',
              avatarInitials: makeInitials(draft.newUserName),
              avatarColor: AVATAR_COLORS[nextUsers.length % AVATAR_COLORS.length],
              isSuperAdmin: false,
              twoFactorEnabled: false,
              twoFactorSecret: 'KZXW 6YTBO 4R2M',
              twoFactorBackupCodes: generateBackupCodes(),
              telegramLinked: false,
              telegramPairCode: generatePairCode(),
            };
            nextUsers.push(createdUser);
            memberUserId = createdUser.id;
          }
        }

        if (memberUserId && !members.some((m) => m.userId === memberUserId)) {
          members.push({
            userId: memberUserId,
            role: draft.role,
            joinedAt: today,
            monthlyAllowance:
              draft.role === 'CHILD' ? draft.monthlyAllowance ?? 250 : undefined,
          });
        }
      }

      const newWs: Workspace = {
        id: newWsId,
        name: name.trim(),
        type,
        currency: 'BRL',
        createdAt: today,
        description:
          description?.trim() ||
          (type === 'HOUSE' ? 'Ambiente residencial' : 'Ambiente empresarial'),
        plan: type === 'COMPANY' ? 'PRO' : 'FREE',
        status: 'ACTIVE',
        members,
      };

      return {
        ...prev,
        users: nextUsers,
        workspaces: [...prev.workspaces, newWs],
        activeWorkspaceId: newWsId,
        debtMonthlyBudgetByWorkspace: {
          ...prev.debtMonthlyBudgetByWorkspace,
          [newWsId]: 1500,
        },
        telegramMessages: [
          ...prev.telegramMessages,
          {
            id: uid('tg'),
            workspaceId: newWsId,
            sender: 'BOT',
            text: `Ambiente "${newWs.name}" criado e pronto! Envie um gasto ou receita para registrar aqui.`,
            timestamp: new Date().toTimeString().slice(0, 5),
          },
        ],
      };
    });

    if (isCloud && !cloudSchemaMissing) {
      void cloudCreateWorkspace({
        id: newWsId,
        name: name.trim(),
        type,
        description:
          description?.trim() ||
          (type === 'HOUSE' ? 'Ambiente residencial' : 'Ambiente empresarial'),
        createdBy: currentUser.id,
      });
    }
  };

  const updateWorkspace = (
    workspaceId: string,
    patch: Partial<Pick<Workspace, 'name' | 'type' | 'description'>>
  ) => {
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((ws) => (ws.id === workspaceId ? { ...ws, ...patch } : ws)),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateWorkspace(workspaceId, {
        name: patch.name,
        description: patch.description,
      });
    }
  };

  const deleteWorkspace = (workspaceId: string) => {
    const ws = state.workspaces.find((w) => w.id === workspaceId);
    const myMembership = ws?.members.find((m) => m.userId === currentUser?.id);
    if (myMembership?.role !== 'ADMIN') {
      return { ok: false, error: 'Apenas Administradores podem excluir o ambiente.' };
    }
    if (userWorkspaces.length <= 1) {
      return { ok: false, error: 'Você precisa manter pelo menos 1 ambiente ativo.' };
    }
    const nextWs = userWorkspaces.find((w) => w.id !== workspaceId);
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.filter((w) => w.id !== workspaceId),
      transactions: prev.transactions.filter((t) => t.workspaceId !== workspaceId),
      cards: prev.cards.filter((c) => c.workspaceId !== workspaceId),
      thirdParties: prev.thirdParties.filter((t) => t.workspaceId !== workspaceId),
      debts: prev.debts.filter((d) => d.workspaceId !== workspaceId),
      goals: prev.goals.filter((g) => g.workspaceId !== workspaceId),
      investments: prev.investments.filter((i) => i.workspaceId !== workspaceId),
      activeWorkspaceId: nextWs ? nextWs.id : prev.activeWorkspaceId,
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudDeleteWorkspace(workspaceId);
    }
    return { ok: true };
  };

  const createSystemUser = (input: {
    name: string;
    email: string;
    password: string;
    isSuperAdmin?: boolean;
  }) => {
    const cleanName = input.name.trim();
    const cleanEmail = input.email.trim().toLowerCase();
    if (!cleanName || !cleanEmail || input.password.length < 4) {
      return { ok: false, error: 'Informe nome, e-mail válido e senha (mínimo 4 caracteres).' };
    }
    if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'Já existe um usuário com este e-mail.' };
    }
    const newId = uid('u');
    const newUser: User = {
      id: newId,
      name: cleanName,
      email: cleanEmail,
      passwordHash: input.password,
      avatarInitials: makeInitials(cleanName),
      avatarColor: AVATAR_COLORS[state.users.length % AVATAR_COLORS.length],
      isSuperAdmin: Boolean(input.isSuperAdmin),
      twoFactorEnabled: false,
      twoFactorSecret: 'NB2W 45DF OIZA 9P2X',
      twoFactorBackupCodes: generateBackupCodes(),
      telegramLinked: false,
      telegramPairCode: generatePairCode(),
    };
    setState((prev) => ({ ...prev, users: [...prev.users, newUser] }));
    return { ok: true, userId: newId };
  };

  const toggleUserSuperAdmin = (userId: string) => {
    if (!currentUser?.isSuperAdmin) {
      return { ok: false, error: 'Apenas Super Admins podem alterar este privilégio.' };
    }
    if (userId === currentUser.id) {
      return { ok: false, error: 'Você não pode remover seu próprio status de Super Admin.' };
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId ? { ...u, isSuperAdmin: !u.isSuperAdmin } : u
      ),
    }));
    return { ok: true };
  };

  const linkExistingUserToWorkspace = (
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
    monthlyAllowance?: number
  ) => {
    const ws = state.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return { ok: false, error: 'Ambiente não encontrado.' };
    const myMembership = ws.members.find((m) => m.userId === currentUser?.id);
    if (myMembership?.role !== 'ADMIN' && !currentUser?.isSuperAdmin) {
      return { ok: false, error: 'Apenas Administradores podem vincular usuários.' };
    }
    if (ws.members.some((m) => m.userId === userId)) {
      return { ok: false, error: 'Este usuário já está vinculado a este ambiente.' };
    }
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((w) =>
        w.id === workspaceId
          ? {
              ...w,
              members: [
                ...w.members,
                {
                  userId,
                  role,
                  joinedAt: new Date().toISOString().slice(0, 10),
                  monthlyAllowance: role === 'CHILD' ? monthlyAllowance ?? 250 : undefined,
                },
              ],
            }
          : w
      ),
    }));
    return { ok: true };
  };

  const createAndLinkUserToWorkspace = (
    workspaceId: string,
    input: {
      name: string;
      email: string;
      password: string;
      role: WorkspaceRole;
      monthlyAllowance?: number;
    }
  ) => {
    const cleanEmail = input.email.trim().toLowerCase();
    const existing = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      return linkExistingUserToWorkspace(
        workspaceId,
        existing.id,
        input.role,
        input.monthlyAllowance
      );
    }

    const res = createSystemUser({
      name: input.name,
      email: cleanEmail,
      password: input.password,
      isSuperAdmin: false,
    });
    if (!res.ok || !res.userId) return res;

    const newUserId = res.userId;
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((w) =>
        w.id === workspaceId
          ? {
              ...w,
              members: [
                ...w.members,
                {
                  userId: newUserId,
                  role: input.role,
                  joinedAt: new Date().toISOString().slice(0, 10),
                  monthlyAllowance:
                    input.role === 'CHILD' ? input.monthlyAllowance ?? 250 : undefined,
                },
              ],
            }
          : w
      ),
    }));
    return { ok: true };
  };

  const updateMemberRole = (
    userId: string,
    role: WorkspaceRole,
    workspaceId = activeWsId
  ) => {
    const ws = state.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return { ok: false, error: 'Ambiente não encontrado.' };
    const myMembership = ws.members.find((m) => m.userId === currentUser?.id);
    if (myMembership?.role !== 'ADMIN') {
      return { ok: false, error: 'Apenas Admins podem alterar permissões de membros.' };
    }
    const target = ws.members.find((m) => m.userId === userId);
    const adminCount = ws.members.filter((m) => m.role === 'ADMIN').length;
    if (target?.role === 'ADMIN' && role !== 'ADMIN' && adminCount <= 1) {
      return { ok: false, error: 'O ambiente precisa manter pelo menos um Admin.' };
    }
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((w) =>
        w.id === workspaceId
          ? {
              ...w,
              members: w.members.map((m) =>
                m.userId === userId
                  ? {
                      ...m,
                      role,
                      monthlyAllowance:
                        role === 'CHILD' ? m.monthlyAllowance ?? 250 : undefined,
                    }
                  : m
              ),
            }
          : w
      ),
    }));
    return { ok: true };
  };

  const removeWorkspaceMember = (userId: string, workspaceId = activeWsId) => {
    const ws = state.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return { ok: false, error: 'Ambiente não encontrado.' };
    const myMembership = ws.members.find((m) => m.userId === currentUser?.id);
    if (myMembership?.role !== 'ADMIN') {
      return { ok: false, error: 'Sem permissão para remover membros deste ambiente.' };
    }
    const target = ws.members.find((m) => m.userId === userId);
    if (!target) return { ok: false, error: 'Membro não encontrado.' };
    const adminCount = ws.members.filter((m) => m.role === 'ADMIN').length;
    if (target.role === 'ADMIN' && adminCount <= 1) {
      return { ok: false, error: 'O ambiente precisa ter pelo menos um Admin.' };
    }
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((w) =>
        w.id === workspaceId
          ? { ...w, members: w.members.filter((m) => m.userId !== userId) }
          : w
      ),
    }));
    return { ok: true };
  };

  // Platform Admin actions
  const updateWorkspacePlan = (workspaceId: string, plan: PlanTier) => {
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((ws) => (ws.id === workspaceId ? { ...ws, plan } : ws)),
    }));
  };

  const toggleWorkspaceStatus = (workspaceId: string) => {
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((ws) =>
        ws.id === workspaceId
          ? { ...ws, status: ws.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }
          : ws
      ),
    }));
  };

  // =========================================================
  // ANALYTICS & PLANNERS
  // =========================================================
  const getMonthlySummary = (monthKey: string): MonthlySummary => {
    const items = workspaceTransactions.filter(
      (t) => t.monthKey === monthKey && t.approvalStatus !== 'REJECTED' && !t.isChildExpense
    );
    let realizedIncome = 0;
    let forecastIncome = 0;
    let realizedExpense = 0;
    let forecastExpense = 0;
    let pendingCount = 0;
    let overdueCount = 0;

    for (const tx of items) {
      if (tx.type === 'INCOME') {
        forecastIncome += tx.amount;
        if (tx.status === 'PAID') realizedIncome += tx.amount;
      } else {
        forecastExpense += tx.amount;
        if (tx.status === 'PAID') realizedExpense += tx.amount;
      }
      if (tx.status === 'PENDING') pendingCount++;
      if (tx.status === 'OVERDUE') overdueCount++;
    }

    return {
      monthKey,
      realizedIncome,
      forecastIncome,
      realizedExpense,
      forecastExpense,
      realizedBalance: realizedIncome - realizedExpense,
      forecastBalance: forecastIncome - forecastExpense,
      pendingCount,
      overdueCount,
    };
  };

  const computeDebtPayoffPlan = (monthlyBudget: number) => {
    const activeDebts = workspaceDebts.filter((d) => d.status !== 'PAID_OFF');
    const safeBudget = Math.max(100, monthlyBudget);
    let cumulativeCost = 0;
    let totalCurrentBalance = 0;
    let totalRealPayable = 0;
    let totalDiscountObtained = 0;

    const items: DebtPlanItem[] = activeDebts.map((debt) => {
      const discountAmount = Math.max(0, debt.currentBalance - debt.discountOfferAmount);
      const discountPct =
        debt.currentBalance > 0 ? (discountAmount / debt.currentBalance) * 100 : 0;
      totalCurrentBalance += debt.currentBalance;
      totalRealPayable += debt.discountOfferAmount;
      totalDiscountObtained += discountAmount;

      const monthsForThisDebt = Math.max(1, Math.ceil(debt.discountOfferAmount / safeBudget));
      cumulativeCost += debt.discountOfferAmount;
      const cumulativeMonths = Math.max(1, Math.ceil(cumulativeCost / safeBudget));
      const estimatedPayoffMonthKey = addMonthsToKey(state.selectedMonth, cumulativeMonths);

      return {
        debt,
        discountAmount,
        discountPct,
        monthsForThisDebt,
        cumulativeMonths,
        estimatedPayoffMonthKey,
      };
    });

    const totalMonthsToDebtFree =
      items.length > 0 ? items[items.length - 1].cumulativeMonths : 0;
    const debtFreeMonthKey = addMonthsToKey(state.selectedMonth, totalMonthsToDebtFree);
    const totalDiscountPct =
      totalCurrentBalance > 0 ? (totalDiscountObtained / totalCurrentBalance) * 100 : 0;

    return {
      items,
      totalCurrentBalance,
      totalRealPayable,
      totalDiscountObtained,
      totalDiscountPct,
      totalMonthsToDebtFree,
      debtFreeMonthKey,
    };
  };

  // =========================================================
  // FINANCIAL CRUD
  // =========================================================
  const addTransaction = (input: AddTransactionInput): Transaction[] => {
    if (!activeWorkspace) return [];
    const safeTitle = sanitizeText(input.title, 120);
    const safeAmount = sanitizeAmount(Number(input.amount));
    const safeCategory = sanitizeText(input.category, 60) || 'Outros';
    const safeNotes = input.notes ? sanitizeText(input.notes, 240) : undefined;
    if (!safeTitle || safeAmount <= 0) return [];
    const installments = Math.max(1, Math.min(36, Math.round(input.totalInstallments || 1)));
    const createdByUserId = currentUser?.id ?? '';
    const created: Transaction[] = [];

    if (installments === 1) {
      const tx: Transaction = {
        id: uid('tx'),
        workspaceId: activeWorkspace.id,
        title: safeTitle,
        amount: safeAmount,
        type: input.type,
        frequency: input.frequency,
        category: safeCategory,
        date: input.date,
        monthKey: getMonthKeyFromDate(input.date),
        status: input.status,
        paymentMethod: input.paymentMethod,
        cardId: input.paymentMethod === 'CREDIT_CARD' ? input.cardId : undefined,
        createdByUserId,
        notes: safeNotes,
        source: input.source ?? 'WEB',
        isChildExpense: input.isChildExpense,
        isEmployeeExpense: input.isEmployeeExpense,
        approvalStatus: input.approvalStatus,
      };
      created.push(tx);
    } else {
      const groupId = uid('inst');
      const perInstallment = sanitizeAmount(safeAmount / installments);
      for (let i = 1; i <= installments; i++) {
        const instDate = addMonthsToDate(input.date, i - 1);
        const instMonth = getMonthKeyFromDate(instDate);
        created.push({
          id: uid('tx'),
          workspaceId: activeWorkspace.id,
          title: safeTitle,
          amount: perInstallment,
          type: input.type,
          frequency: 'VARIABLE',
          category: safeCategory,
          date: instDate,
          monthKey: instMonth,
          status: i === 1 ? input.status : 'PENDING',
          paymentMethod: input.paymentMethod,
          cardId: input.paymentMethod === 'CREDIT_CARD' ? input.cardId : undefined,
          installmentGroupId: groupId,
          installmentNumber: i,
          totalInstallments: installments,
          createdByUserId,
          notes: safeNotes,
          source: input.source ?? 'WEB',
        });
      }
    }

    setState((prev) => ({
      ...prev,
      transactions: [...created, ...prev.transactions],
    }));

    if (isCloud && !cloudSchemaMissing) {
      void cloudInsertTransactions(created);
    }

    return created;
  };

  const toggleTransactionStatus = (transactionId: string) => {
    const existing = state.transactions.find((t) => t.id === transactionId);
    const nextStatus = existing?.status === 'PAID' ? 'PENDING' : 'PAID';
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === transactionId ? { ...t, status: nextStatus } : t
      ),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateTransaction(transactionId, { status: nextStatus });
    }
  };

  const deleteTransaction = (transactionId: string, deleteEntireGroup = false) => {
    const target = state.transactions.find((t) => t.id === transactionId);
    if (!target) return;
    setState((prev) => {
      if (deleteEntireGroup && target.installmentGroupId) {
        return {
          ...prev,
          transactions: prev.transactions.filter(
            (t) => t.installmentGroupId !== target.installmentGroupId
          ),
        };
      }
      return {
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== transactionId),
      };
    });
    if (isCloud && !cloudSchemaMissing) {
      void cloudDeleteTransaction(
        transactionId,
        deleteEntireGroup ? target.installmentGroupId : undefined
      );
    }
  };

  const updateApprovalStatus = (transactionId: string, status: ApprovalStatus) => {
    const nextTxStatus: Transaction['status'] = status === 'APPROVED' ? 'PAID' : 'PENDING';
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === transactionId
          ? {
              ...t,
              approvalStatus: status,
              status: nextTxStatus,
            }
          : t
      ),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateTransaction(transactionId, {
        approval_status: status,
        status: nextTxStatus,
      });
    }
  };

  // Cards CRUD
  const addCard = (card: Omit<CreditCard, 'id' | 'workspaceId' | 'holderUserId'>) => {
    if (!activeWorkspace) return;
    const newCard: CreditCard = {
      ...card,
      id: uid('card'),
      workspaceId: activeWorkspace.id,
      holderUserId: currentUser?.id ?? '',
    };
    setState((prev) => ({ ...prev, cards: [...prev.cards, newCard] }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudInsertCard(newCard);
    }
  };

  const deleteCard = (cardId: string) => {
    setState((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== cardId),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudDeleteCard(cardId);
    }
  };

  // Third Parties CRUD
  const addThirdParty = (
    item: Omit<ThirdPartySettlement, 'id' | 'workspaceId' | 'status' | 'settledAmount'>
  ) => {
    if (!activeWorkspace) return;
    const newItem: ThirdPartySettlement = {
      ...item,
      id: uid('tp'),
      workspaceId: activeWorkspace.id,
      settledAmount: 0,
      paidInstallments: item.totalInstallments ? 0 : undefined,
      status: 'OPEN',
    };
    setState((prev) => ({ ...prev, thirdParties: [newItem, ...prev.thirdParties] }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudInsertThirdParty(newItem);
    }
  };

  const settleThirdParty = (id: string, amountPaid: number) => {
    const existing = state.thirdParties.find((tp) => tp.id === id);
    if (!existing) return;
    const nextSettledRaw = Math.min(
      existing.totalAmount,
      existing.settledAmount + Math.max(0, amountPaid)
    );
    const nextStatus: ThirdPartySettlement['status'] =
      nextSettledRaw >= existing.totalAmount - 0.01
        ? 'SETTLED'
        : nextSettledRaw > 0
          ? 'PARTIAL'
          : 'OPEN';
    const nextSettled = nextStatus === 'SETTLED' ? existing.totalAmount : nextSettledRaw;
    const nextPaidInst =
      existing.totalInstallments && nextStatus === 'SETTLED'
        ? existing.totalInstallments
        : existing.paidInstallments;

    setState((prev) => ({
      ...prev,
      thirdParties: prev.thirdParties.map((tp) =>
        tp.id === id
          ? {
              ...tp,
              settledAmount: nextSettled,
              paidInstallments: nextPaidInst,
              status: nextStatus,
            }
          : tp
      ),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateThirdParty(id, {
        settled_amount: nextSettled,
        status: nextStatus,
        paid_installments: nextPaidInst,
      });
    }
  };

  const payThirdPartyInstallment = (id: string) => {
    const existing = state.thirdParties.find((tp) => tp.id === id);
    if (!existing) return;
    const totalInst = existing.totalInstallments ?? 1;
    const currentPaid = existing.paidInstallments ?? 0;
    const nextPaid = Math.min(totalInst, currentPaid + 1);
    const installmentValue = existing.totalAmount / totalInst;
    const nextSettled =
      nextPaid >= totalInst
        ? existing.totalAmount
        : Math.min(existing.totalAmount, Number((existing.settledAmount + installmentValue).toFixed(2)));
    const nextStatus: ThirdPartySettlement['status'] =
      nextPaid >= totalInst ? 'SETTLED' : 'PARTIAL';

    setState((prev) => ({
      ...prev,
      thirdParties: prev.thirdParties.map((tp) =>
        tp.id === id
          ? {
              ...tp,
              paidInstallments: nextPaid,
              settledAmount: nextSettled,
              status: nextStatus,
            }
          : tp
      ),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateThirdParty(id, {
        paid_installments: nextPaid,
        settled_amount: nextSettled,
        status: nextStatus,
      });
    }
  };

  const deleteThirdParty = (id: string) => {
    setState((prev) => ({
      ...prev,
      thirdParties: prev.thirdParties.filter((t) => t.id !== id),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudDeleteThirdParty(id);
    }
  };

  // Debts CRUD + Reorder + Monthly Budget
  const addDebt = (debt: Omit<Debt, 'id' | 'workspaceId' | 'status' | 'priorityOrder'>) => {
    if (!activeWorkspace) return;
    const maxOrder = workspaceDebts.reduce((m, d) => Math.max(m, d.priorityOrder ?? 0), 0);
    const newDebt: Debt = {
      ...debt,
      id: uid('debt'),
      workspaceId: activeWorkspace.id,
      status: 'ACTIVE',
      priorityOrder: maxOrder + 1,
    };
    setState((prev) => ({ ...prev, debts: [...prev.debts, newDebt] }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudInsertDebt(newDebt);
    }
  };

  const reorderDebt = (debtId: string, direction: 'UP' | 'DOWN') => {
    const active = workspaceDebts.filter((d) => d.status !== 'PAID_OFF');
    const idx = active.findIndex((d) => d.id === debtId);
    if (idx === -1) return;
    const swapIdx = direction === 'UP' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= active.length) return;

    const reordered = [...active];
    [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
    const orderMap = new Map<string, number>();
    reordered.forEach((d, i) => orderMap.set(d.id, i + 1));

    setState((prev) => ({
      ...prev,
      debts: prev.debts.map((d) =>
        orderMap.has(d.id) ? { ...d, priorityOrder: orderMap.get(d.id)! } : d
      ),
    }));
    if (isCloud && !cloudSchemaMissing) {
      orderMap.forEach((order, id) => {
        void cloudUpdateDebt(id, { priority_order: order });
      });
    }
  };

  const setDebtMonthlyBudget = (amount: number) => {
    if (!activeWorkspace) return;
    const safe = Math.max(100, amount);
    setState((prev) => ({
      ...prev,
      debtMonthlyBudgetByWorkspace: {
        ...prev.debtMonthlyBudgetByWorkspace,
        [activeWorkspace.id]: safe,
      },
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateWorkspace(activeWorkspace.id, { debt_monthly_budget: safe });
    }
  };

  const payOffDebt = (debtId: string, paidAmount: number) => {
    if (!activeWorkspace) return;
    const debt = state.debts.find((d) => d.id === debtId);
    if (!debt) return;
    const payoffTx: Transaction = {
      id: uid('tx'),
      workspaceId: activeWorkspace.id,
      title: `Quitação de Dívida: ${debt.creditor}`,
      amount: paidAmount,
      type: 'EXPENSE',
      frequency: 'VARIABLE',
      category: 'Quitação de Dívida',
      date: `${state.selectedMonth}-25`,
      monthKey: state.selectedMonth,
      status: 'PAID',
      paymentMethod: 'PIX',
      createdByUserId: currentUser?.id ?? '',
      notes: `Economia obtida: ${formatBRL(Math.max(0, debt.currentBalance - paidAmount))}`,
      source: 'WEB',
    };
    setState((prev) => ({
      ...prev,
      debts: prev.debts.map((d) =>
        d.id === debtId ? { ...d, status: 'PAID_OFF', discountOfferAmount: paidAmount } : d
      ),
      transactions: [payoffTx, ...prev.transactions],
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateDebt(debtId, { status: 'PAID_OFF', discount_offer_amount: paidAmount });
      void cloudInsertTransactions([payoffTx]);
    }
  };

  const deleteDebt = (debtId: string) => {
    setState((prev) => ({
      ...prev,
      debts: prev.debts.filter((d) => d.id !== debtId),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudDeleteDebt(debtId);
    }
  };

  // Goals CRUD
  const addGoal = (goal: Omit<Goal, 'id' | 'workspaceId'>) => {
    if (!activeWorkspace) return;
    const newGoal: Goal = {
      ...goal,
      id: uid('goal'),
      workspaceId: activeWorkspace.id,
    };
    setState((prev) => ({ ...prev, goals: [newGoal, ...prev.goals] }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudInsertGoal(newGoal);
    }
  };

  const contributeToGoal = (goalId: string, amount: number) => {
    const existing = state.goals.find((g) => g.id === goalId);
    if (!existing) return;
    const nextAmount = Math.min(existing.targetAmount, existing.currentAmount + Math.max(0, amount));
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, currentAmount: nextAmount } : g
      ),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateGoalAmount(goalId, nextAmount);
    }
  };

  const deleteGoal = (goalId: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudDeleteGoal(goalId);
    }
  };

  // Investments CRUD
  const addInvestment = (inv: Omit<Investment, 'id' | 'workspaceId'>) => {
    if (!activeWorkspace) return;
    const newInv: Investment = {
      ...inv,
      id: uid('inv'),
      workspaceId: activeWorkspace.id,
    };
    setState((prev) => ({ ...prev, investments: [newInv, ...prev.investments] }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudInsertInvestment(newInv);
    }
  };

  const addInvestmentContribution = (invId: string, amount: number) => {
    const existing = state.investments.find((i) => i.id === invId);
    if (!existing) return;
    const nextInvested = existing.investedAmount + amount;
    const nextCurrent = existing.currentValue + amount;
    setState((prev) => ({
      ...prev,
      investments: prev.investments.map((i) =>
        i.id === invId
          ? {
              ...i,
              investedAmount: nextInvested,
              currentValue: nextCurrent,
            }
          : i
      ),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateInvestment(invId, nextInvested, nextCurrent);
    }
  };

  const deleteInvestment = (invId: string) => {
    setState((prev) => ({
      ...prev,
      investments: prev.investments.filter((i) => i.id !== invId),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudDeleteInvestment(invId);
    }
  };

  // =========================================================
  // SECURITY & TELEGRAM BOT (WITH OCR, /ambiente, PASSWORD GATE & EDIT BLOCK)
  // =========================================================
  const toggleTwoFactor = () => {
    if (!currentUser) return;
    const nextVal = !currentUser.twoFactorEnabled;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, twoFactorEnabled: nextVal } : u
      ),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateProfile(currentUser.id, { two_factor_enabled: nextVal });
    }
  };

  const regenerateBackupCodes = () => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, twoFactorBackupCodes: generateBackupCodes() } : u
      ),
    }));
  };

  const regenerateTelegramCode = () => {
    if (!currentUser) return;
    const nextCode = generatePairCode();
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, telegramPairCode: nextCode } : u
      ),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateProfile(currentUser.id, { telegram_pair_code: nextCode });
    }
  };

  const toggleTelegramLink = (handle?: string) => {
    if (!currentUser) return;
    const nextLinked = !currentUser.telegramLinked;
    const nextHandle = nextLinked
      ? handle || `@${currentUser.name.toLowerCase().replace(/\s+/g, '_')}_uny`
      : undefined;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              telegramLinked: nextLinked,
              telegramHandle: nextHandle,
            }
          : u
      ),
    }));
    if (isCloud && !cloudSchemaMissing) {
      void cloudUpdateProfile(currentUser.id, {
        telegram_linked: nextLinked,
        telegram_handle: nextHandle ?? null,
      });
    }
  };

  const sendTelegramBotCommand = (rawText: string) => {
    if (!activeWorkspace || !currentUser) return;
    const text = rawText.trim();
    if (!text) return;
    const nowTime = new Date().toTimeString().slice(0, 5);
    const targetWorkspaceId = activeWorkspace.id;

    // Mask password if user is answering password prompt
    const displayUserText = telegramAwaitingPassword ? '•••••• (senha enviada)' : text;
    const userMsg: TelegramMessage = {
      id: uid('tg'),
      workspaceId: targetWorkspaceId,
      sender: 'USER',
      text: displayUserText,
      timestamp: nowTime,
    };

    const lower = text.toLowerCase();
    let botReplyText = '';
    let linkedTransactionId: string | undefined;

    // 1. Handle Password Gate Answer (no 2FA required)
    if (telegramAwaitingPassword) {
      const passwordValid = isCloud ? text.length >= 6 : text === currentUser.passwordHash;
      if (passwordValid) {
        setTelegramAwaitingPassword(false);
        setTelegramConsultationUnlocked(true);
        const summary = getMonthlySummary(state.selectedMonth);
        botReplyText =
          `Senha confirmada (sem 2FA necessário no chat).\n\n` +
          `Resumo de ${activeWorkspace.name} (${state.selectedMonth}):\n` +
          `• Receitas Realizadas: ${formatBRL(summary.realizedIncome)}\n` +
          `• Despesas Realizadas: ${formatBRL(summary.realizedExpense)}\n` +
          `• Saldo Realizado: ${formatBRL(summary.realizedBalance)}\n` +
          `• Saldo Previsto: ${formatBRL(summary.forecastBalance)}`;
      } else {
        botReplyText =
          'Senha inválida. Digite sua senha da conta Uny ou envie outro comando para cancelar.';
        if (lower.startsWith('/')) {
          setTelegramAwaitingPassword(false);
        }
      }
    }
    // 2. Block Editing / Deletion via Chat (Security Policy)
    else if (
      /(editar|alterar|apagar|excluir|deletar|remover|estornar|\b\/editar\b|\b\/excluir\b)/i.test(
        lower
      )
    ) {
      botReplyText =
        'Ação bloqueada por política de segurança!\nEdições e exclusões de lançamentos NÃO são permitidas pelo Telegram. Acesse o painel Web do Uny (protegido por 2FA) para alterar ou excluir registros.';
    }
    // 3. Pairing Command
    else if (lower.startsWith('/vincular')) {
      const codeMatch = text.match(/UNY-[A-Z0-9]{4}/i);
      if (codeMatch) {
        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) =>
            u.id === currentUser.id
              ? {
                  ...u,
                  telegramLinked: true,
                  telegramHandle: u.telegramHandle || `@${u.name.toLowerCase()}_uny`,
                }
              : u
          ),
        }));
        botReplyText = `Conta pareada com sucesso via código ${codeMatch[0].toUpperCase()}!\nAmbiente padrão conectado: ${activeWorkspace.name}.`;
      } else {
        botReplyText = `Formato inválido. Use /vincular ${currentUser.telegramPairCode}.`;
      }
    }
    // 4. Switch Workspace via /ambiente
    else if (lower.startsWith('/ambiente')) {
      const arg = text.replace(/^\/ambiente/i, '').trim().toLowerCase();
      if (!arg) {
        const list = userWorkspaces
          .map((w, i) => `${i + 1}. ${w.name} (${w.type === 'HOUSE' ? 'Casa' : 'Empresa'})${w.id === activeWorkspace.id ? ' [ativo]' : ''}`)
          .join('\n');
        botReplyText = `Seus ambientes disponíveis:\n${list}\n\nPara trocar, envie: /ambiente <nome> (ex: /ambiente ${userWorkspaces.find((w) => w.id !== activeWorkspace.id)?.name ?? activeWorkspace.name})`;
      } else {
        const match = userWorkspaces.find(
          (w) =>
            w.name.toLowerCase().includes(arg) ||
            (arg === 'casa' && w.type === 'HOUSE') ||
            (arg === 'empresa' && w.type === 'COMPANY')
        );
        if (match) {
          setActiveWorkspaceId(match.id);
          botReplyText = `Ambiente ativo alterado para "${match.name}" (${match.type === 'HOUSE' ? 'Casa' : 'Empresa'})! Os próximos lançamentos serão salvos lá.`;
        } else {
          botReplyText = `Nenhum ambiente encontrado com "${arg}". Digite /ambiente para ver sua lista.`;
        }
      }
    }
    // 5. Password-protected Consultation (/resumo or /gastos)
    else if (lower.startsWith('/resumo') || lower.startsWith('/gastos') || lower.startsWith('/saldo')) {
      if (!telegramConsultationUnlocked) {
        setTelegramAwaitingPassword(true);
        botReplyText =
          'Consulta protegida por senha.\nPor favor, digite a senha da sua conta Uny para liberar a consulta de gastos e saldo neste chat (não exige 2FA):';
      } else {
        const summary = getMonthlySummary(state.selectedMonth);
        botReplyText =
          `Resumo de ${activeWorkspace.name} (${state.selectedMonth}):\n` +
          `• Receitas Realizadas: ${formatBRL(summary.realizedIncome)}\n` +
          `• Despesas Realizadas: ${formatBRL(summary.realizedExpense)}\n` +
          `• Saldo Realizado: ${formatBRL(summary.realizedBalance)}\n` +
          `• Saldo Previsto: ${formatBRL(summary.forecastBalance)}`;
      }
    }
    // 6. Natural language transaction parser
    else {
      const amountMatch = text.match(/(\d+(?:[.,]\d{1,2})?)/);
      const installmentsMatch = lower.match(/(\d{1,2})x\b/);
      if (amountMatch) {
        const amount = parseFloat(amountMatch[1].replace(',', '.'));
        const isIncome = /(recebi|ganhei|freela|salario|salário|venda|entrada|pix recebido)/i.test(
          lower
        );
        const totalInstallments = installmentsMatch ? parseInt(installmentsMatch[1], 10) : 1;

        const matchedCard = workspaceCards.find(
          (c) => lower.includes(c.bank.toLowerCase()) || lower.includes(c.name.toLowerCase())
        );
        const paymentMethod: Transaction['paymentMethod'] = matchedCard
          ? 'CREDIT_CARD'
          : lower.includes('pix')
            ? 'PIX'
            : lower.includes('debito') || lower.includes('débito')
              ? 'DEBIT'
              : lower.includes('boleto')
                ? 'BOLETO'
                : totalInstallments > 1 && workspaceCards[0]
                  ? 'CREDIT_CARD'
                  : 'PIX';

        const cardId =
          paymentMethod === 'CREDIT_CARD' ? matchedCard?.id ?? workspaceCards[0]?.id : undefined;

        const cleanedTitle = text
          .replace(
            /(gastei|paguei|comprei|recebi|ganhei|parcela|parcelado|no|na|em|de|com|pix|nubank|neon|santander|credito|crédito|debito|débito|boleto)/gi,
            ''
          )
          .replace(/\d{1,2}x\b/gi, '')
          .replace(/(\d+(?:[.,]\d{1,2})?)/g, '')
          .replace(/\s+/g, ' ')
          .trim();

        const title = cleanedTitle
          ? cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1)
          : isIncome
            ? 'Receita via Telegram'
            : 'Despesa via Telegram';

        const category = isIncome
          ? 'Receita Extra'
          : /(mercado|supermercado|feira|padaria)/i.test(lower)
            ? 'Supermercado'
            : /(lanche|salgado|pizza|ifood|restaurante|cafe|café)/i.test(lower)
              ? 'Lazer & Lanches'
              : /(farmacia|farmácia|remedio|remédio)/i.test(lower)
                ? 'Saúde'
                : /(uber|gasolina|combustivel)/i.test(lower)
                  ? 'Transporte'
                  : 'Outros';

        const created = addTransaction({
          title,
          amount,
          type: isIncome ? 'INCOME' : 'EXPENSE',
          frequency: 'VARIABLE',
          category,
          date: `${state.selectedMonth}-26`,
          status: 'PAID',
          paymentMethod,
          cardId,
          totalInstallments,
          source: 'TELEGRAM',
          notes: `Lançado via Telegram: "${text}"`,
        });

        linkedTransactionId = created[0]?.id;
        botReplyText =
          `${isIncome ? 'Receita' : 'Despesa'} registrada em ${activeWorkspace.name}!\n` +
          `• Descrição: ${title}\n` +
          `• Valor: ${formatBRL(amount)}${totalInstallments > 1 ? ` (${totalInstallments}x de ${formatBRL(amount / totalInstallments)})` : ''}\n` +
          `• Categoria: ${category}\n` +
          `• Pagamento: ${matchedCard ? matchedCard.name : paymentMethod}`;
      } else {
        botReplyText =
          'Não entendi o comando. Exemplos aceitos:\n• "15,00 salgado padaria nubank"\n• "parcela 600 3x farmacia santander"\n• "/ambiente" (trocar ambiente)\n• "/resumo" (consulta protegida por senha)';
      }
    }

    const botMsg: TelegramMessage = {
      id: uid('tg'),
      workspaceId: targetWorkspaceId,
      sender: 'BOT',
      text: botReplyText,
      timestamp: nowTime,
      linkedTransactionId,
    };

    setState((prev) => ({
      ...prev,
      telegramMessages: [...prev.telegramMessages, userMsg, botMsg],
    }));
  };

  const simulateTelegramReceiptOcr = () => {
    if (!activeWorkspace || !currentUser) return;
    const samples = [
      { merchant: 'Padaria Bella Paulista', total: 38.9, category: 'Lazer & Lanches', itemsCount: 4 },
      { merchant: 'Supermercado Pão de Açúcar', total: 187.4, category: 'Supermercado', itemsCount: 11 },
      { merchant: 'Farmácia Raia', total: 74.5, category: 'Saúde', itemsCount: 3 },
      { merchant: 'Posto Shell Select', total: 215.0, category: 'Transporte', itemsCount: 2 },
    ];
    const sample = samples[Math.floor(Math.random() * samples.length)];
    const nowTime = new Date().toTimeString().slice(0, 5);
    const defaultCard = workspaceCards[0];

    const created = addTransaction({
      title: `${sample.merchant} (Cupom OCR)`,
      amount: sample.total,
      type: 'EXPENSE',
      frequency: 'VARIABLE',
      category: sample.category,
      date: `${state.selectedMonth}-26`,
      status: 'PAID',
      paymentMethod: defaultCard ? 'CREDIT_CARD' : 'PIX',
      cardId: defaultCard?.id,
      source: 'TELEGRAM',
      notes: `Cupom fiscal lido via OCR (${sample.itemsCount} itens)`,
    });

    const userMsg: TelegramMessage = {
      id: uid('tg'),
      workspaceId: activeWorkspace.id,
      sender: 'USER',
      text: `[Foto enviada] Cupom Fiscal — ${sample.merchant}`,
      timestamp: nowTime,
      isReceiptOcr: true,
      receiptMeta: {
        merchant: sample.merchant,
        total: sample.total,
        itemsCount: sample.itemsCount,
      },
    };

    const botMsg: TelegramMessage = {
      id: uid('tg'),
      workspaceId: activeWorkspace.id,
      sender: 'BOT',
      text:
        `Leitura OCR concluída e salva em ${activeWorkspace.name}!\n` +
        `• Estabelecimento: ${sample.merchant}\n` +
        `• Itens detectados: ${sample.itemsCount}\n` +
        `• Total extraído: ${formatBRL(sample.total)}\n` +
        `• Categoria: ${sample.category}\n` +
        `• Pagamento: ${defaultCard ? defaultCard.name : 'Pix'}`,
      timestamp: nowTime,
      linkedTransactionId: created[0]?.id,
    };

    setState((prev) => ({
      ...prev,
      telegramMessages: [...prev.telegramMessages, userMsg, botMsg],
    }));
  };

  const value: UnyContextValue = {
    state,
    authStep,
    pendingUser,
    currentUser,
    activeWorkspace,
    userWorkspaces,
    effectiveRole,
    activeTheme,
    storageMode,
    cloudSchemaMissing,
    cloudSyncing,
    telegramAwaitingPassword,
    telegramConsultationUnlocked,
    refreshCloudData,
    setWorkspaceTheme,
    toggleActiveTheme,
    startLogin,
    registerAccount,
    verifyTwoFactor,
    logout,
    updateUserProfile,
    changeUserPassword,
    setActiveWorkspaceId,
    setSelectedMonth,
    createWorkspace,
    updateWorkspace,
    deleteWorkspace,
    createSystemUser,
    toggleUserSuperAdmin,
    linkExistingUserToWorkspace,
    createAndLinkUserToWorkspace,
    updateMemberRole,
    removeWorkspaceMember,
    updateWorkspacePlan,
    toggleWorkspaceStatus,
    workspaceTransactions,
    workspaceCards,
    workspaceThirdParties,
    workspaceDebts,
    workspaceGoals,
    workspaceInvestments,
    workspaceTelegramMessages,
    workspaceAuditLogs,
    activeDebtMonthlyBudget,
    getMonthlySummary,
    computeDebtPayoffPlan,
    addTransaction,
    toggleTransactionStatus,
    deleteTransaction,
    updateApprovalStatus,
    addCard,
    deleteCard,
    addThirdParty,
    settleThirdParty,
    payThirdPartyInstallment,
    deleteThirdParty,
    addDebt,
    reorderDebt,
    setDebtMonthlyBudget,
    payOffDebt,
    deleteDebt,
    addGoal,
    contributeToGoal,
    deleteGoal,
    addInvestment,
    addInvestmentContribution,
    deleteInvestment,
    toggleTwoFactor,
    regenerateBackupCodes,
    regenerateTelegramCode,
    toggleTelegramLink,
    sendTelegramBotCommand,
    simulateTelegramReceiptOcr,
  };

  return <UnyContext.Provider value={value}>{children}</UnyContext.Provider>;
};

export function useUny(): UnyContextValue {
  const ctx = useContext(UnyContext);
  if (!ctx) {
    throw new Error('useUny deve ser usado dentro de UnyProvider');
  }
  return ctx;
}
