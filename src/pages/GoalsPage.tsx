import React, { useMemo, useState } from 'react';
import { Calendar, Plus, Sparkles, Target, Trash2 } from 'lucide-react';
import { useUny } from '../context/UnyContext';
import { Modal } from '../components/Modal';
import type { Goal } from '../types/uny';
import { formatBRL, formatDateBR, formatPct } from '../utils/format';

function monthsUntil(deadlineIso: string, baseMonthKey: string): number {
  const [by, bm] = baseMonthKey.split('-').map(Number);
  const [dy, dm] = deadlineIso.split('-').map(Number);
  if (!dy || !dm) return 12;
  return Math.max(1, (dy - by) * 12 + (dm - bm));
}

export const GoalsPage: React.FC = () => {
  const { state, activeWorkspace, workspaceGoals, addGoal, contributeToGoal, deleteGoal } =
    useUny();

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [contribTarget, setContribTarget] = useState<Goal | null>(null);
  const [contribAmount, setContribAmount] = useState('500');

  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [monthlyContribution, setMonthlyContribution] = useState('500');
  const [deadline, setDeadline] = useState('2027-12-31');
  const [category, setCategory] = useState('Patrimônio');

  const adultGoals = useMemo(
    () => workspaceGoals.filter((g) => !g.isChildGoal),
    [workspaceGoals]
  );

  const summary = useMemo(() => {
    const totalTarget = adultGoals.reduce((s, g) => s + g.targetAmount, 0);
    const totalSaved = adultGoals.reduce((s, g) => s + g.currentAmount, 0);
    const totalRequiredMonthly = adultGoals.reduce((s, g) => {
      const rem = Math.max(0, g.targetAmount - g.currentAmount);
      const months = monthsUntil(g.deadline, state.selectedMonth);
      return s + rem / months;
    }, 0);
    return { totalTarget, totalSaved, totalRequiredMonthly };
  }, [adultGoals, state.selectedMonth]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(targetAmount) || 0;
    if (!title.trim() || target <= 0) return;
    addGoal({
      title: title.trim(),
      targetAmount: target,
      currentAmount: parseFloat(currentAmount) || 0,
      monthlyContribution: parseFloat(monthlyContribution) || 0,
      deadline,
      category,
    });
    setTitle('');
    setTargetAmount('');
    setCurrentAmount('0');
    setNewModalOpen(false);
  };

  const handleContribute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribTarget) return;
    const val = parseFloat(contribAmount) || 0;
    if (val <= 0) return;
    contributeToGoal(contribTarget.id, val);
    setContribTarget(null);
  };

  if (!activeWorkspace) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Metas (Planejamento Futuro)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Objetivos de longo prazo com cálculo automático do aporte mensal necessário •{' '}
            {activeWorkspace.name}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNewModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Nova Meta
        </button>
      </div>

      {/* Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Acumulado em Metas
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-indigo-600 tabular-nums">
            {formatBRL(summary.totalSaved)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Valor-Alvo Total
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {formatBRL(summary.totalTarget)}
          </div>
        </div>
        <div className="bg-indigo-50/70 rounded-2xl border border-indigo-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-indigo-800">
            Aporte Mensal Necessário
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-indigo-700 tabular-nums">
            {formatBRL(summary.totalRequiredMonthly)}/mês
          </div>
        </div>
      </div>

      {/* Goals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {adultGoals.length === 0 ? (
          <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-400">
            Nenhuma meta criada neste ambiente. Comece definindo um objetivo!
          </div>
        ) : (
          adultGoals.map((goal) => {
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, (goal.currentAmount / goal.targetAmount) * 100)
                : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const monthsRemaining = monthsUntil(goal.deadline, state.selectedMonth);
            const requiredMonthly = remaining > 0 ? remaining / monthsRemaining : 0;

            return (
              <div
                key={goal.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <Target className="w-5 h-5" />
                      </span>
                      <div>
                        <span className="text-[11px] font-semibold text-indigo-600 uppercase tracking-wide">
                          {goal.category}
                        </span>
                        <h3 className="text-base font-bold text-slate-900">{goal.title}</h3>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteGoal(goal.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Excluir meta"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-5 flex items-baseline justify-between">
                    <span className="text-2xl font-display font-bold text-indigo-600 tabular-nums">
                      {formatBRL(goal.currentAmount)}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">
                      Alvo: {formatBRL(goal.targetAmount)}
                    </span>
                  </div>

                  <div className="mt-2.5 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
                    <span className="font-semibold text-indigo-700">
                      {formatPct(pct, 1)} concluído
                    </span>
                    <span>Faltam {formatBRL(remaining)}</span>
                  </div>

                  {remaining > 0 && (
                    <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-600">
                        Aporte mensal necessário ({monthsRemaining} meses):
                      </span>
                      <strong className="text-indigo-700">
                        {formatBRL(requiredMonthly)}/mês
                      </strong>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-500">
                    <div className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Data-alvo:{' '}
                      <strong className="text-slate-700">{formatDateBR(goal.deadline)}</strong>
                    </div>
                  </div>

                  {remaining > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setContribTarget(goal);
                        setContribAmount(String(Math.round(requiredMonthly) || 500));
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 text-xs font-semibold transition shadow-2xs"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      + Novo Aporte
                    </button>
                  ) : (
                    <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl">
                      Meta Atingida!
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Goal Modal */}
      <Modal open={newModalOpen} onClose={() => setNewModalOpen(false)} title="Nova Meta Financeira">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nome da Meta</label>
            <input
              type="text"
              required
              placeholder="Ex: Entrada do Apartamento"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Valor-Alvo (R$)
              </label>
              <input
                type="number"
                required
                min="1"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Valor Atual (R$)
              </label>
              <input
                type="number"
                min="0"
                value={currentAmount}
                onChange={(e) => setCurrentAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Aporte Planejado (R$/mês)
              </label>
              <input
                type="number"
                min="0"
                value={monthlyContribution}
                onChange={(e) => setMonthlyContribution(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Data-Alvo</label>
              <input
                type="date"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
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
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
            >
              Criar Meta
            </button>
          </div>
        </form>
      </Modal>

      {/* Contribute Modal */}
      <Modal
        open={Boolean(contribTarget)}
        onClose={() => setContribTarget(null)}
        title="Registrar Novo Aporte"
        subtitle={contribTarget?.title}
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Valor do Aporte (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setContribTarget(null)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
            >
              Confirmar Aporte
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
