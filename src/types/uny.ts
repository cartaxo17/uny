export type Role =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'HOUSE_MEMBER'
  | 'CHILD'
  | 'EMPLOYEE';

export type WorkspaceRole = Exclude<Role, 'SUPER_ADMIN'>;

export type WorkspaceType = 'HOUSE' | 'COMPANY';

export type PlanTier = 'FREE' | 'PRO' | 'ENTERPRISE';

export interface WorkspaceMember {
  userId: string;
  role: WorkspaceRole;
  joinedAt: string;
  monthlyAllowance?: number;
}

export interface Workspace {
  id: string;
  name: string;
  type: WorkspaceType;
  currency: 'BRL';
  createdAt: string;
  description?: string;
  plan: PlanTier;
  status: 'ACTIVE' | 'SUSPENDED';
  theme?: 'light' | 'dark';
  members: WorkspaceMember[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  avatarInitials: string;
  avatarColor: string;
  isSuperAdmin?: boolean;
  twoFactorEnabled: boolean;
  twoFactorSecret: string;
  twoFactorBackupCodes: string[];
  telegramLinked: boolean;
  telegramHandle?: string;
  telegramPairCode: string;
}

export type TransactionType = 'INCOME' | 'EXPENSE';
export type TransactionFrequency = 'FIXED' | 'VARIABLE';
export type TransactionStatus = 'PAID' | 'PENDING' | 'OVERDUE';
export type ApprovalStatus = 'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED';
export type PaymentMethod =
  | 'PIX'
  | 'DEBIT'
  | 'CREDIT_CARD'
  | 'CASH'
  | 'BOLETO'
  | 'TRANSFER';

export interface Transaction {
  id: string;
  workspaceId: string;
  title: string;
  amount: number;
  type: TransactionType;
  frequency: TransactionFrequency;
  category: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  status: TransactionStatus;
  paymentMethod: PaymentMethod;
  cardId?: string;
  installmentGroupId?: string;
  installmentNumber?: number;
  totalInstallments?: number;
  createdByUserId: string;
  notes?: string;
  source?: 'WEB' | 'TELEGRAM' | 'CSV_OFX';
  approvalStatus?: ApprovalStatus;
  isChildExpense?: boolean;
  isEmployeeExpense?: boolean;
}

export interface CreditCard {
  id: string;
  workspaceId: string;
  name: string;
  bank: string;
  lastFour: string;
  limit: number;
  closingDay: number;
  dueDay: number;
  color: 'purple' | 'cyan' | 'rose' | 'slate' | 'emerald';
  holderUserId: string;
}

export type ThirdPartyDirection = 'RECEIVABLE' | 'PAYABLE';
export type SettlementStatus = 'OPEN' | 'PARTIAL' | 'SETTLED';

export interface ThirdPartySettlement {
  id: string;
  workspaceId: string;
  personName: string;
  description: string;
  totalAmount: number;
  settledAmount: number;
  direction: ThirdPartyDirection;
  dueDate: string;
  status: SettlementStatus;
  category?: string;
  notes?: string;
  cardName?: string;
  totalInstallments?: number;
  paidInstallments?: number;
}

export interface Debt {
  id: string;
  workspaceId: string;
  creditor: string;
  description: string;
  originalAmount: number;
  currentBalance: number;
  discountOfferAmount: number;
  monthlyInterestRate: number; // % a.m.
  dueDate: string;
  status: 'ACTIVE' | 'NEGOTIATING' | 'PAID_OFF';
  category: string;
  priorityOrder: number;
}

export interface Goal {
  id: string;
  workspaceId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string; // YYYY-MM-DD
  monthlyContribution: number;
  category: string;
  ownerUserId?: string;
  isChildGoal?: boolean;
}

export type InvestmentAssetType =
  | 'TESOURO'
  | 'CDB'
  | 'FII'
  | 'ACOES'
  | 'RESERVA'
  | 'CRIPTO';

export interface Investment {
  id: string;
  workspaceId: string;
  name: string;
  type: InvestmentAssetType;
  institution: string;
  investedAmount: number;
  currentValue: number;
  monthlyYieldPct: number;
  liquidity: 'DIARIA' | 'VENCIMENTO' | 'D+2';
  linkedGoalId?: string;
}

export interface TelegramMessage {
  id: string;
  workspaceId: string;
  sender: 'USER' | 'BOT';
  text: string;
  timestamp: string;
  linkedTransactionId?: string;
  isReceiptOcr?: boolean;
  receiptMeta?: {
    merchant: string;
    total: number;
    itemsCount: number;
  };
}

export interface AuditLogEntry {
  id: string;
  workspaceId: string | null;
  actorUserId: string;
  actorName: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  metadata?: Record<string, string | number | boolean>;
  createdAt: string;
}

export type NavSection =
  | 'dashboard'
  | 'transactions'
  | 'cards'
  | 'third_parties'
  | 'debts'
  | 'goals'
  | 'investments'
  | 'telegram'
  | 'settings'
  | 'super_admin';

export interface MonthlySummary {
  monthKey: string;
  realizedIncome: number;
  forecastIncome: number;
  realizedExpense: number;
  forecastExpense: number;
  realizedBalance: number;
  forecastBalance: number;
  pendingCount: number;
  overdueCount: number;
}

export interface DebtPlanItem {
  debt: Debt;
  discountAmount: number;
  discountPct: number;
  monthsForThisDebt: number;
  cumulativeMonths: number;
  estimatedPayoffMonthKey: string;
}

export interface InitialWorkspaceMemberDraft {
  mode: 'EXISTING' | 'NEW';
  existingUserId?: string;
  newUserName?: string;
  newUserEmail?: string;
  newUserPassword?: string;
  role: WorkspaceRole;
  monthlyAllowance?: number;
}

export interface UnyState {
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
  activeWorkspaceId: string;
  selectedMonth: string; // YYYY-MM
}
