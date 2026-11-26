import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  CreditCard as CreditCardIcon,
  Handshake,
  Plus,
  Send,
  Target,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';
import type { NavSection } from '../types/uny';
import {
  addMonthsToKey,
  formatBRL,
  formatDateBR,
  formatMonthLabel,
  formatPct,
} from '../utils/format';

interface DashboardPageProps {
  onNavigate: (section: NavSection) => void;
  onOpenNewTransaction: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onOpenNewTransaction,
}) => {
  const {
    state,
    activeWorkspace,
    effectiveRole,
    workspaceTransactions,
    workspaceCards,
    workspaceThirdParties,
    workspaceGoals,
    workspaceInvestments,
    getMonthlySummary,
    toggleTransactionStatus,
    updateApprovalStatus,
  } = useUny();

  const summary = useMemo(
    () => getMonthlySummary(state.selectedMonth),
    [getMonthlySummary, state.selectedMonth]
  );

  // 6-month trend centered around selectedMonth (-2 .. +3)
  const sixMonthSeries = useMemo(() => {
    return [-1, 0, 1, 2, 3, 4].map((offset) => {
      const mKey = addMonthsToKey(state.selectedMonth, offset);
      return getMonthlySummary(mKey);
    });
  }, [getMonthlySummary, state.selectedMonth]);

  const maxChartVal = useMemo(() => {
    const peak = Math.max(
      1,
      ...sixMonthSeries.flatMap((s) => [s.forecastIncome, s.forecastExpense])
    );
    return peak;
  }, [sixMonthSeries]);

  const monthTransactions = useMemo(
    () =>
      workspaceTransactions
        .filter((t) => t.monthKey === state.selectedMonth && !t.isChildExpense)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [workspaceTransactions, state.selectedMonth]
  );

  const upcomingBills = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === 'EXPENSE' && t.status !== 'PAID')
        .slice(0, 5),
    [monthTransactions]
  );

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const tx of monthTransactions) {
      if (tx.type === 'EXPENSE' && tx.approvalStatus !== 'REJECTED') {
        map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
        total += tx.amount;
      }
    }
    return Array.from(map.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        pct: total > 0 ? (amount / total) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  }, [monthTransactions]);

  const pendingApprovals = useMemo(
    () =>
      workspaceTransactions.filter(
        (t) => t.isEmployeeExpense && t.approvalStatus === 'PENDING_APPROVAL'
      ),
    [workspaceTransactions]
  );

  const thirdPartySummary = useMemo(() => {
    let toReceive = 0;
    let toPay = 0;
    for (const tp of workspaceThirdParties) {
      const open = Math.max(0, tp.totalAmount - tp.settledAmount);
      if (tp.direction === 'RECEIVABLE') toReceive += open;
      else toPay += open;
    }
    return { toReceive, toPay };
  }, [workspaceThirdParties]);

  const totalInvestments = useMemo(
    () => workspaceInvestments.reduce((sum, i) => sum + i.currentValue, 0),
    [workspaceInvestments]
  );

  const primaryGoal = useMemo(
    () => workspaceGoals.find((g) => !g.isChildGoal),
    [workspaceGoals]
  );

  if (!activeWorkspace) return null;

  return (
    <div className="space-y-6">
      {/* Page Title Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Visão Geral • {activeWorkspace.name}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Consolidado de {formatMonthLabel(state.selectedMonth)} — Realizado vs. Previsto
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('telegram')}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition"
          >
            <Send className="w-4 h-4 text-sky-500" />
            Simular Bot
          </button>
          <button
            type="button"
            onClick={onOpenNewTransaction}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Novo Lançamento
          </button>
        </div>
      </div>

      {/* Pending Reimbursements Banner (Company Admin) */}
      {activeWorkspace.type === 'COMPANY' &&
        effectiveRole === 'ADMIN' &&
        pendingApprovals.length > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-sm font-bold text-blue-900">
                  Aprovações Pendentes da Equipe ({pendingApprovals.length})
                </h2>
                <p className="text-xs text-blue-700">
                  Despesas operacionais enviadas por funcionários aguardando revisão.
                </p>
              </div>
            </div>
            <div className="space-y-2">
              {pendingApprovals.map((tx) => {
                const author = state.users.find((u) => u.id === tx.createdByUserId);
                return (
                  <div
                    key={tx.id}
                    className="bg-white rounded-xl border border-blue-100 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{tx.title}</div>
                      <div className="text-xs text-slate-500">
                        {author?.name ?? 'Funcionário'} • {tx.category} • {formatDateBR(tx.date)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-rose-600 tabular-nums">
                        {formatBRL(tx.amount)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateApprovalStatus(tx.id, 'APPROVED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Aprovar
                        </button>
                        <button
                          type="button"
                          onClick={() => updateApprovalStatus(tx.id, 'REJECTED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-xs font-semibold hover:bg-rose-100 transition"
                        >
                          <X className="w-3.5 h-3.5" />
                          Recusar
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Saldo Realizado vs Previsto */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Saldo Realizado
            </span>
            <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`mt-3 text-2xl font-display font-bold tabular-nums ${
              summary.realizedBalance >= 0 ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            {formatBRL(summary.realizedBalance)}
          </div>
          <div className="mt-2 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Previsto no mês</span>
            <span
              className={`font-semibold tabular-nums ${
                summary.forecastBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {formatBRL(summary.forecastBalance)}
            </span>
          </div>
        </div>

        {/* Receitas */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Receitas
            </span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-display font-bold text-emerald-600 tabular-nums">
            {formatBRL(summary.realizedIncome)}
          </div>
          <div className="mt-2 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Total previsto</span>
            <span className="font-semibold text-slate-700 tabular-nums">
              {formatBRL(summary.forecastIncome)}
            </span>
          </div>
        </div>

        {/* Despesas */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Despesas
            </span>
            <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <ArrowDownRight className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-display font-bold text-rose-600 tabular-nums">
            {formatBRL(summary.realizedExpense)}
          </div>
          <div className="mt-2 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Total previsto</span>
            <span className="font-semibold text-slate-700 tabular-nums">
              {formatBRL(summary.forecastExpense)}
            </span>
          </div>
        </div>

        {/* Patrimônio / Investimentos & Terceiros */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Investimentos
            </span>
            <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-display font-bold text-indigo-600 tabular-nums">
            {formatBRL(totalInvestments)}
          </div>
          <div className="mt-2 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 inline-flex items-center gap-1">
              <Handshake className="w-3.5 h-3.5 text-amber-600" />
              A receber terceiros
            </span>
            <span className="font-semibold text-amber-600 tabular-nums">
              {formatBRL(thirdPartySummary.toReceive)}
            </span>
          </div>
        </div>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 6-Month Forecast Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Projeção de Fluxo (6 Meses)
              </h2>
              <p className="text-xs text-slate-500">
                Inclui parcelas futuras (1/N...N/N) e recorrências previstas
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Receitas
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                Despesas
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-52 pt-4">
            {sixMonthSeries.map((item) => {
              const incHeight = Math.max(4, Math.round((item.forecastIncome / maxChartVal) * 100));
              const expHeight = Math.max(4, Math.round((item.forecastExpense / maxChartVal) * 100));
              const isSelected = item.monthKey === state.selectedMonth;
              return (
                <div
                  key={item.monthKey}
                  className={`flex flex-col items-center h-full justify-end rounded-xl p-1.5 transition ${
                    isSelected ? 'bg-slate-50 ring-1 ring-slate-200' : ''
                  }`}
                >
                  <div className="w-full flex items-end justify-center gap-1.5 flex-1">
                    <div
                      className="w-3.5 sm:w-5 rounded-t-md bg-emerald-500/90 transition-all"
                      style={{ height: `${incHeight}%` }}
                      title={`Receitas: ${formatBRL(item.forecastIncome)}`}
                    />
                    <div
                      className="w-3.5 sm:w-5 rounded-t-md bg-rose-500/90 transition-all"
                      style={{ height: `${expHeight}%` }}
                      title={`Despesas: ${formatBRL(item.forecastExpense)}`}
                    />
                  </div>
                  <div className="mt-2.5 text-center">
                    <div
                      className={`text-[11px] font-semibold ${
                        isSelected ? 'text-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {formatMonthLabel(item.monthKey, true)}
                    </div>
                    <div
                      className={`text-[10px] font-medium tabular-nums hidden sm:block ${
                        item.forecastBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {item.forecastBalance >= 0 ? '+' : ''}
                      {formatBRL(item.forecastBalance)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">Despesas por Categoria</h2>
              <p className="text-xs text-slate-500">Top categorias do mês</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Ver extrato →
            </button>
          </div>

          {categoryTotals.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
              Sem despesas registradas neste mês.
            </div>
          ) : (
            <div className="space-y-4 flex-1">
              {categoryTotals.map((cat) => (
                <div key={cat.category}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-700 truncate pr-2">
                      {cat.category}
                    </span>
                    <span className="tabular-nums font-semibold text-slate-900 shrink-0">
                      {formatBRL(cat.amount)}{' '}
                      <span className="text-slate-400 font-normal">
                        ({formatPct(cat.pct, 0)})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-rose-500"
                      style={{ width: `${Math.min(100, cat.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Operational Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pending & Overdue Bills */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Contas a Pagar & Parcelas Pendentes
              </h2>
              <p className="text-xs text-slate-500">
                Clique para confirmar pagamento e atualizar seu saldo realizado
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Ver todos →
            </button>
          </div>

          {upcomingBills.length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">
                Tudo pago em {formatMonthLabel(state.selectedMonth)}!
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Não há contas pendentes ou em atraso neste período.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingBills.map((tx) => (
                <div
                  key={tx.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        tx.status === 'OVERDUE'
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-amber-50 text-amber-600'
                      }`}
                    >
                      {tx.status === 'OVERDUE' ? (
                        <AlertCircle className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {tx.title}
                        </span>
                        {tx.totalInstallments && tx.totalInstallments > 1 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 tabular-nums shrink-0">
                            {tx.installmentNumber}/{tx.totalInstallments}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        Vencimento {formatDateBR(tx.date)} • {tx.category}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-bold text-rose-600 tabular-nums">
                      {formatBRL(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleTransactionStatus(tx.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white text-xs font-semibold transition"
                    >
                      Pagar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Side: Featured Goal + Cards Summary */}
        <div className="space-y-4">
          {primaryGoal && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                  <Target className="w-3.5 h-3.5" />
                  Meta em Destaque
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('goals')}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  Abrir →
                </button>
              </div>
              <h3 className="text-sm font-bold text-slate-900">{primaryGoal.title}</h3>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-lg font-bold text-indigo-600 tabular-nums">
                  {formatBRL(primaryGoal.currentAmount)}
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  de {formatBRL(primaryGoal.targetAmount)}
                </span>
              </div>
              <div className="mt-2.5 h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{
                    width: `${Math.min(
                      100,
                      (primaryGoal.currentAmount / primaryGoal.targetAmount) * 100
                    )}%`,
                  }}
                />
              </div>
              <div className="mt-2 text-[11px] text-slate-500 flex justify-between tabular-nums">
                <span>
                  {formatPct((primaryGoal.currentAmount / primaryGoal.targetAmount) * 100, 1)}{' '}
                  concluído
                </span>
                <span>Aporte: {formatBRL(primaryGoal.monthlyContribution)}/mês</span>
              </div>
            </div>
          )}

          {/* Cards Mini Overview */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <CreditCardIcon className="w-4 h-4 text-slate-500" />
                Cartões ({workspaceCards.length})
              </span>
              <button
                type="button"
                onClick={() => onNavigate('cards')}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Gerenciar →
              </button>
            </div>

            {workspaceCards.length === 0 ? (
              <p className="text-xs text-slate-400">Nenhum cartão cadastrado neste ambiente.</p>
            ) : (
              <div className="space-y-3">
                {workspaceCards.slice(0, 3).map((card) => {
                  const used = workspaceTransactions
                    .filter(
                      (t) =>
                        t.cardId === card.id &&
                        t.monthKey === state.selectedMonth &&
                        t.type === 'EXPENSE'
                    )
                    .reduce((acc, t) => acc + t.amount, 0);
                  const pct = card.limit > 0 ? Math.min(100, (used / card.limit) * 100) : 0;
                  return (
                    <div key={card.id}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-800">{card.name}</span>
                        <span className="tabular-nums font-semibold text-slate-700">
                          {formatBRL(used)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-slate-800"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
