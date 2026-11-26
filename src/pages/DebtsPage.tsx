import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Calculator,
  Calendar,
  CheckCircle2,
  Percent,
  Plus,
  Trash2,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';
import { Modal } from '../components/Modal';
import { formatBRL, formatDateBR, formatMonthLabel, formatPct } from '../utils/format';

export const DebtsPage: React.FC = () => {
  const {
    activeWorkspace,
    workspaceDebts,
    activeDebtMonthlyBudget,
    computeDebtPayoffPlan,
    setDebtMonthlyBudget,
    reorderDebt,
    addDebt,
    payOffDebt,
    deleteDebt,
  } = useUny();

  const [modalOpen, setModalOpen] = useState(false);

  const [creditor, setCreditor] = useState('');
  const [description, setDescription] = useState('');
  const [originalAmount, setOriginalAmount] = useState('');
  const [currentBalance, setCurrentBalance] = useState('');
  const [discountOfferAmount, setDiscountOfferAmount] = useState('');
  const [monthlyInterestRate, setMonthlyInterestRate] = useState('4.5');
  const [dueDate, setDueDate] = useState('2026-12-20');
  const [category, setCategory] = useState('Cartão / Banco');

  const plan = useMemo(
    () => computeDebtPayoffPlan(activeDebtMonthlyBudget),
    [computeDebtPayoffPlan, activeDebtMonthlyBudget]
  );

  const paidOffDebts = useMemo(
    () => workspaceDebts.filter((d) => d.status === 'PAID_OFF'),
    [workspaceDebts]
  );

  const handleAddDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const cur = parseFloat(currentBalance) || 0;
    const disc = parseFloat(discountOfferAmount) || cur;
    if (!creditor.trim() || cur <= 0) return;
    addDebt({
      creditor: creditor.trim(),
      description: description.trim() || 'Renegociação de débito',
      originalAmount: parseFloat(originalAmount) || cur,
      currentBalance: cur,
      discountOfferAmount: disc,
      monthlyInterestRate: parseFloat(monthlyInterestRate) || 0,
      dueDate,
      category,
    });
    setCreditor('');
    setDescription('');
    setOriginalAmount('');
    setCurrentBalance('');
    setDiscountOfferAmount('');
    setModalOpen(false);
  };

  if (!activeWorkspace) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Dívidas & Fila de Prioridade
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Ordene suas prioridades (#1, #2, #3...) e planeje a data exata de quitação •{' '}
            {activeWorkspace.name}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Nova Dívida
        </button>
      </div>

      {/* KPI Cards: Custo Total | Desconto Obtido | Valor Real a Pagar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Custo Total (Saldo Atual)
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-rose-600 tabular-nums">
            {formatBRL(plan.totalCurrentBalance)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Soma de todas as dívidas na fila
          </div>
        </div>

        <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              Desconto Obtido (R$ e %)
            </span>
            <Percent className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-emerald-600 tabular-nums">
            {formatBRL(plan.totalDiscountObtained)}
          </div>
          <div className="text-xs text-emerald-700 font-semibold mt-1 tabular-nums">
            Economia total de {formatPct(plan.totalDiscountPct, 1)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Valor Real a Pagar
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {formatBRL(plan.totalRealPayable)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {plan.items.length > 0 ? (
              <>
                Livre de dívidas em{' '}
                <strong className="text-emerald-700">
                  {formatMonthLabel(plan.debtFreeMonthKey)}
                </strong>{' '}
                ({plan.totalMonthsToDebtFree} {plan.totalMonthsToDebtFree === 1 ? 'mês' : 'meses'})
              </>
            ) : (
              'Sem dívidas pendentes'
            )}
          </div>
        </div>
      </div>

      {/* Editable Monthly Payoff Budget Planner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Orçamento Mensal para Quitação
              </h2>
              <p className="text-xs text-slate-500">
                Altere o valor mensal destinado a dívidas e veja o prazo e a data prevista de cada item da fila recalculados em tempo real.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
            <label className="text-xs font-semibold text-slate-600 whitespace-nowrap">
              Orçamento Mensal (R$):
            </label>
            <input
              type="number"
              step="100"
              min="100"
              value={activeDebtMonthlyBudget}
              onChange={(e) => setDebtMonthlyBudget(Math.max(100, Number(e.target.value) || 100))}
              className="w-32 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm font-bold text-slate-900 tabular-nums text-right"
            />
          </div>
        </div>

        <div className="mt-4">
          <input
            type="range"
            min={200}
            max={Math.max(5000, Math.ceil(plan.totalRealPayable / 2))}
            step={100}
            value={activeDebtMonthlyBudget}
            onChange={(e) => setDebtMonthlyBudget(Number(e.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </div>
      </div>

      {/* Sortable Priority Queue (#1, #2, #3...) */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
          <Award className="w-4 h-4 text-emerald-600" />
          Fila de Prioridade Ordenável (Use as setas para subir/descer prioridade)
        </h3>

        {plan.items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800">
              Parabéns! Nenhuma dívida ativa neste ambiente.
            </p>
          </div>
        ) : (
          plan.items.map((item, idx) => (
            <div
              key={item.debt.id}
              className={`bg-white rounded-2xl border p-5 transition ${
                idx === 0
                  ? 'border-emerald-300 ring-2 ring-emerald-500/10'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  {/* Reorder Up/Down Controls */}
                  <div className="flex flex-col items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => reorderDebt(item.debt.id, 'UP')}
                      className="p-1 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                      title="Subir prioridade"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <div
                      className={`w-8 h-8 rounded-lg font-display font-bold text-xs flex items-center justify-center ${
                        idx === 0
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      #{idx + 1}
                    </div>
                    <button
                      type="button"
                      disabled={idx === plan.items.length - 1}
                      onClick={() => reorderDebt(item.debt.id, 'DOWN')}
                      className="p-1 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                      title="Descer prioridade"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-slate-900">{item.debt.creditor}</h4>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 tabular-nums">
                        Desconto: {formatBRL(item.discountAmount)} ({formatPct(item.discountPct, 0)})
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {item.debt.description} • Juros:{' '}
                      <strong className="text-rose-600 tabular-nums">
                        {formatPct(item.debt.monthlyInterestRate, 1)} a.m.
                      </strong>{' '}
                      • Venc.: {formatDateBR(item.debt.dueDate)}
                    </p>
                    <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg tabular-nums">
                      <Calendar className="w-3.5 h-3.5" />
                      Previsão de quitação na fila:{' '}
                      <strong>{formatMonthLabel(item.estimatedPayoffMonthKey)}</strong> (
                      {item.cumulativeMonths}{' '}
                      {item.cumulativeMonths === 1 ? 'mês' : 'meses'} acumulado)
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4">
                  <div className="text-right">
                    <div className="text-xs text-slate-400 tabular-nums">
                      Custo Total:{' '}
                      <span className="line-through">{formatBRL(item.debt.currentBalance)}</span>
                    </div>
                    <div className="text-lg font-bold text-slate-900 tabular-nums">
                      {formatBRL(item.debt.discountOfferAmount)}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      Valor real a pagar
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => payOffDebt(item.debt.id, item.debt.discountOfferAmount)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition shadow-2xs"
                    >
                      Quitar Agora
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDebt(item.debt.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Excluir dívida"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Paid Off History */}
      {paidOffDebts.length > 0 && (
        <div className="bg-emerald-50/50 rounded-2xl border border-emerald-200/80 p-5">
          <h3 className="text-sm font-bold text-emerald-900 mb-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Dívidas Quitadas ({paidOffDebts.length})
          </h3>
          <div className="space-y-2">
            {paidOffDebts.map((d) => (
              <div
                key={d.id}
                className="bg-white rounded-xl border border-emerald-100 p-3 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-bold text-slate-900">{d.creditor}</span>
                  <span className="text-slate-500 ml-2">{d.description}</span>
                </div>
                <span className="font-semibold text-emerald-600 tabular-nums">
                  Quitado por {formatBRL(d.discountOfferAmount)} (Economia:{' '}
                  {formatBRL(Math.max(0, d.currentBalance - d.discountOfferAmount))})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Debt Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Cadastrar Dívida / Negociação"
      >
        <form onSubmit={handleAddDebt} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Credor</label>
              <input
                type="text"
                required
                placeholder="Ex: Banco Itaú / Serasa"
                value={creditor}
                onChange={(e) => setCreditor(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
              <input
                type="text"
                placeholder="Detalhes do acordo"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Valor Original (R$)
              </label>
              <input
                type="number"
                step="0.01"
                value={originalAmount}
                onChange={(e) => setOriginalAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Custo Total Atual (R$)
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={currentBalance}
                onChange={(e) => setCurrentBalance(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Valor Real a Pagar (R$)
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={discountOfferAmount}
                onChange={(e) => setDiscountOfferAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Juros Mensais (% a.m.)
              </label>
              <input
                type="number"
                step="0.1"
                value={monthlyInterestRate}
                onChange={(e) => setMonthlyInterestRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Vencimento</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Categoria</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800"
            >
              Salvar Dívida
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
