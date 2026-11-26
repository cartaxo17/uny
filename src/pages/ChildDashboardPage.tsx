import React, { useMemo, useState } from 'react';
import {
  Baby,
  Lock,
  PiggyBank,
  Plus,
  ShoppingBag,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';
import { Modal } from '../components/Modal';
import { formatBRL, formatDateBR, formatMonthLabel, formatPct } from '../utils/format';

export const ChildDashboardPage: React.FC = () => {
  const {
    state,
    currentUser,
    activeWorkspace,
    workspaceTransactions,
    workspaceGoals,
    addTransaction,
    contributeToGoal,
  } = useUny();

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Lanches');

  const childMember = useMemo(
    () =>
      activeWorkspace?.members.find((m) => m.userId === currentUser?.id) ??
      activeWorkspace?.members.find((m) => m.role === 'CHILD'),
    [activeWorkspace, currentUser]
  );

  const monthlyAllowance = childMember?.monthlyAllowance ?? 250;

  const myExpenses = useMemo(
    () =>
      workspaceTransactions
        .filter(
          (t) =>
            t.monthKey === state.selectedMonth &&
            t.isChildExpense &&
            (!currentUser || t.createdByUserId === currentUser.id)
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [workspaceTransactions, state.selectedMonth, currentUser]
  );

  const totalSpent = useMemo(
    () => myExpenses.reduce((sum, t) => sum + t.amount, 0),
    [myExpenses]
  );

  const remainingAllowance = Math.max(0, monthlyAllowance - totalSpent);
  const spentPct = monthlyAllowance > 0 ? Math.min(100, (totalSpent / monthlyAllowance) * 100) : 0;

  const myGoals = useMemo(
    () => workspaceGoals.filter((g) => g.isChildGoal),
    [workspaceGoals]
  );

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(amount.replace(',', '.')) || 0;
    if (!title.trim() || val <= 0) return;

    addTransaction({
      title: title.trim(),
      amount: val,
      type: 'EXPENSE',
      frequency: 'VARIABLE',
      category,
      date: `${state.selectedMonth}-26`,
      status: 'PAID',
      paymentMethod: 'CASH',
      isChildExpense: true,
    });

    setTitle('');
    setAmount('');
    setExpenseModalOpen(false);
  };

  if (!activeWorkspace) return null;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Privacy Isolation Notice */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
        <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
          <Lock className="w-4 h-4" />
        </span>
        <div>
          <div className="text-xs font-bold text-amber-900 uppercase tracking-wide">
            Modo Criança / Dependente (RBAC: CHILD)
          </div>
          <p className="text-xs text-amber-800 mt-0.5">
            Painel simplificado e educativo. Salários dos pais, cartões de crédito, dívidas e investimentos da casa estão completamente ocultos nesta sessão.
          </p>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-sm">
            <Baby className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900">
              Meu Painel de Mesada
            </h1>
            <p className="text-sm text-slate-500">
              {activeWorkspace.name} • {formatMonthLabel(state.selectedMonth)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpenseModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Registrar Gasto
        </button>
      </div>

      {/* Allowance KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Mesada do Mês
            </span>
            <Wallet className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {formatBRL(monthlyAllowance)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Já Gastei
            </span>
            <ShoppingBag className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-rose-600 tabular-nums">
            {formatBRL(totalSpent)}
          </div>
        </div>

        <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              Ainda Disponível
            </span>
            <PiggyBank className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-emerald-600 tabular-nums">
            {formatBRL(remainingAllowance)}
          </div>
        </div>
      </div>

      {/* Visual Progress */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-semibold text-slate-700">Uso da Mesada</span>
          <span className="font-bold text-slate-900 tabular-nums">{formatPct(spentPct, 0)}</span>
        </div>
        <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              spentPct > 85 ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${spentPct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* My Expenses */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">Meus Gastos</h2>
          {myExpenses.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              Nenhum gasto registrado ainda neste mês!
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {myExpenses.map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{tx.title}</div>
                    <div className="text-xs text-slate-500">
                      {tx.category} • {formatDateBR(tx.date)}
                    </div>
                  </div>
                  <span className="text-sm font-bold text-rose-600 tabular-nums">
                    - {formatBRL(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* My Goals */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Target className="w-4 h-4 text-indigo-600" />
            Minhas Metas
          </h2>
          {myGoals.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              Peça para seus pais adicionarem uma meta para você!
            </p>
          ) : (
            <div className="space-y-4">
              {myGoals.map((goal) => {
                const pct = Math.min(100, (goal.currentAmount / goal.targetAmount) * 100);
                return (
                  <div key={goal.id} className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">{goal.title}</h3>
                      <span className="text-xs font-bold text-indigo-600 tabular-nums">
                        {formatPct(pct, 0)}
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 rounded-full bg-white overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span>{formatBRL(goal.currentAmount)} guardados</span>
                      <span>Meta: {formatBRL(goal.targetAmount)}</span>
                    </div>
                    {remainingAllowance >= 20 && goal.currentAmount < goal.targetAmount && (
                      <button
                        type="button"
                        onClick={() => contributeToGoal(goal.id, 20)}
                        className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Guardar R$ 20,00 da mesada
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add Child Expense Modal */}
      <Modal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title="Registrar Meu Gasto"
        subtitle="Será descontado da sua mesada deste mês"
      >
        <form onSubmit={handleAddExpense} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Com o que você gastou?
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Lanche, figurinhas, jogo..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Valor (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="15,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="Lanches">Lanches</option>
                <option value="Jogos">Jogos</option>
                <option value="Lazer">Lazer</option>
                <option value="Escola">Escola</option>
                <option value="Presentes">Presentes</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setExpenseModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800"
            >
              Salvar Gasto
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
