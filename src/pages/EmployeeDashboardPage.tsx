import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  Receipt,
  XCircle,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';
import { Modal } from '../components/Modal';
import { formatBRL, formatDateBR, formatMonthLabel } from '../utils/format';

export const EmployeeDashboardPage: React.FC = () => {
  const { state, currentUser, activeWorkspace, workspaceTransactions, addTransaction } = useUny();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Transporte Corporativo');
  const [notes, setNotes] = useState('');

  const myExpenses = useMemo(
    () =>
      workspaceTransactions
        .filter(
          (t) =>
            t.monthKey === state.selectedMonth &&
            t.isEmployeeExpense &&
            (!currentUser || t.createdByUserId === currentUser.id)
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [workspaceTransactions, state.selectedMonth, currentUser]
  );

  const stats = useMemo(() => {
    let approved = 0;
    let pending = 0;
    for (const tx of myExpenses) {
      if (tx.approvalStatus === 'APPROVED') approved += tx.amount;
      else if (tx.approvalStatus === 'PENDING_APPROVAL') pending += tx.amount;
    }
    return { approved, pending, total: approved + pending };
  }, [myExpenses]);

  const handleCreate = (e: React.FormEvent) => {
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
      status: 'PENDING',
      paymentMethod: 'PIX',
      notes,
      isEmployeeExpense: true,
      approvalStatus: 'PENDING_APPROVAL',
    });

    setTitle('');
    setAmount('');
    setNotes('');
    setModalOpen(false);
  };

  if (!activeWorkspace) return null;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* RBAC Privacy Isolation Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3">
        <span className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
          <Lock className="w-4 h-4" />
        </span>
        <div>
          <div className="text-xs font-bold text-blue-900 uppercase tracking-wide">
            Modo Funcionário da Empresa (RBAC: EMPLOYEE)
          </div>
          <p className="text-xs text-blue-800 mt-0.5">
            Você visualiza apenas seus próprios lançamentos de despesas operacionais e reembolsos. Faturamento, lucro líquido, folha salarial, caixa e dívidas corporativas estão bloqueados.
          </p>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900">
              Minhas Despesas & Reembolsos
            </h1>
            <p className="text-sm text-slate-500">
              {activeWorkspace.name} • {formatMonthLabel(state.selectedMonth)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Solicitar Reembolso
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Aprovado p/ Reembolso
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-emerald-600 tabular-nums">
            {formatBRL(stats.approved)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Aguardando Aprovação
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-amber-600 tabular-nums">
            {formatBRL(stats.pending)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Enviado no Mês
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {formatBRL(stats.total)}
          </div>
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-blue-600" />
            Meus Lançamentos Operacionais
          </h2>
          <span className="text-xs text-slate-400">{myExpenses.length} registro(s)</span>
        </div>

        {myExpenses.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Nenhum pedido de reembolso enviado neste mês.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {myExpenses.map((tx) => {
              const status = tx.approvalStatus ?? 'PENDING_APPROVAL';
              return (
                <div
                  key={tx.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">{tx.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {formatDateBR(tx.date)} • {tx.category}
                      {tx.notes ? ` • ${tx.notes}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <span className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatBRL(tx.amount)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
                        status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : status === 'REJECTED'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {status === 'APPROVED' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : status === 'REJECTED' ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {status === 'APPROVED'
                        ? 'Aprovado'
                        : status === 'REJECTED'
                          ? 'Recusado'
                          : 'Pendente'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Request Reimbursement Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Solicitar Reembolso / Despesa Operacional"
        subtitle="Será enviado para aprovação do Admin da empresa"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
            <input
              type="text"
              required
              placeholder="Ex: Uber visita cliente, almoço comercial..."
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
                <option value="Transporte Corporativo">Transporte Corporativo</option>
                <option value="Alimentação Corporativa">Alimentação Corporativa</option>
                <option value="Software & Ferramentas">Software & Ferramentas</option>
                <option value="Eventos & Viagens">Eventos & Viagens</option>
                <option value="Material de Escritório">Material de Escritório</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Justificativa / Nota Fiscal (opcional)
            </label>
            <input
              type="text"
              placeholder="Ex: Reunião com cliente Alpha"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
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
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700"
            >
              Enviar para Aprovação
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
