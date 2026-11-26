import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Handshake,
  Layers,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';
import { Modal } from '../components/Modal';
import type { ThirdPartyDirection, ThirdPartySettlement } from '../types/uny';
import { formatBRL, formatDateBR } from '../utils/format';

export const ThirdPartiesPage: React.FC = () => {
  const {
    activeWorkspace,
    workspaceThirdParties,
    workspaceCards,
    addThirdParty,
    settleThirdParty,
    payThirdPartyInstallment,
    deleteThirdParty,
  } = useUny();

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [settleTarget, setSettleTarget] = useState<ThirdPartySettlement | null>(null);
  const [settleAmount, setSettleAmount] = useState('');

  // Form states
  const [personName, setPersonName] = useState('');
  const [description, setDescription] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [direction, setDirection] = useState<ThirdPartyDirection>('RECEIVABLE');
  const [dueDate, setDueDate] = useState('2026-12-10');
  const [category, setCategory] = useState('Rateio');
  const [cardName, setCardName] = useState(workspaceCards[0]?.name ?? '');
  const [totalInstallments, setTotalInstallments] = useState('1');

  const receivables = useMemo(
    () => workspaceThirdParties.filter((t) => t.direction === 'RECEIVABLE'),
    [workspaceThirdParties]
  );

  const payables = useMemo(
    () => workspaceThirdParties.filter((t) => t.direction === 'PAYABLE'),
    [workspaceThirdParties]
  );

  // Group receivables by person
  const receivablesByPerson = useMemo(() => {
    const map = new Map<
      string,
      { personName: string; items: ThirdPartySettlement[]; openTotal: number; total: number }
    >();
    for (const item of receivables) {
      const existing = map.get(item.personName) ?? {
        personName: item.personName,
        items: [],
        openTotal: 0,
        total: 0,
      };
      existing.items.push(item);
      existing.total += item.totalAmount;
      existing.openTotal += Math.max(0, item.totalAmount - item.settledAmount);
      map.set(item.personName, existing);
    }
    return Array.from(map.values());
  }, [receivables]);

  const totals = useMemo(() => {
    let receivableOpen = 0;
    let payableOpen = 0;
    for (const item of workspaceThirdParties) {
      const rem = Math.max(0, item.totalAmount - item.settledAmount);
      if (item.direction === 'RECEIVABLE') receivableOpen += rem;
      else payableOpen += rem;
    }
    return {
      receivableOpen,
      payableOpen,
      net: receivableOpen - payableOpen,
    };
  }, [workspaceThirdParties]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(totalAmount.replace(',', '.')) || 0;
    if (!personName.trim() || val <= 0) return;
    const inst = Math.max(1, parseInt(totalInstallments, 10) || 1);
    addThirdParty({
      personName: personName.trim(),
      description: description.trim() || 'Acerto financeiro',
      totalAmount: val,
      direction,
      dueDate,
      category,
      cardName: direction === 'RECEIVABLE' ? cardName || undefined : undefined,
      totalInstallments: direction === 'PAYABLE' && inst > 1 ? inst : undefined,
    });
    setPersonName('');
    setDescription('');
    setTotalAmount('');
    setTotalInstallments('1');
    setNewModalOpen(false);
  };

  const handleSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    const val = parseFloat(settleAmount.replace(',', '.')) || 0;
    if (val <= 0) return;
    settleThirdParty(settleTarget.id, val);
    setSettleTarget(null);
    setSettleAmount('');
  };

  if (!activeWorkspace) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Terceiros (Controle Bidirecional)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            A Receber (agrupado por pessoa) e A Pagar (com parcelas X/N) • {activeWorkspace.name}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNewModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Novo Acerto
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              A Receber de Terceiros
            </span>
            <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-amber-600 tabular-nums">
            {formatBRL(totals.receivableOpen)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              A Pagar a Terceiros
            </span>
            <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-rose-600 tabular-nums">
            {formatBRL(totals.payableOpen)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Saldo Líquido Terceiros
            </span>
            <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Handshake className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`mt-2.5 text-2xl font-display font-bold tabular-nums ${
              totals.net >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {totals.net >= 0 ? '+' : ''}
            {formatBRL(totals.net)}
          </div>
        </div>
      </div>

      {/* Bidirectional Two-Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* COLUMN 1: A RECEBER DE TERCEIROS (Agrupado por Pessoa) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              A Receber de Terceiros (Agrupado por Pessoa)
            </h2>
            <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full tabular-nums">
              {receivablesByPerson.length} pessoa(s)
            </span>
          </div>

          {receivablesByPerson.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">
              Nenhum valor a receber cadastrado neste ambiente.
            </div>
          ) : (
            receivablesByPerson.map((group) => (
              <div
                key={group.personName}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs"
              >
                <div className="px-5 py-3.5 bg-amber-50/60 border-b border-amber-100 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                      <User className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-bold text-slate-900">{group.personName}</div>
                      <div className="text-[11px] text-slate-500">
                        {group.items.length} lançamento(s) vinculado(s)
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-amber-800 font-medium">Em aberto</div>
                    <div className="text-base font-bold text-amber-700 tabular-nums">
                      {formatBRL(group.openTotal)}
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {group.items.map((item) => {
                    const remaining = Math.max(0, item.totalAmount - item.settledAmount);
                    return (
                      <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">
                            {item.description}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                            <span>Venc.: {formatDateBR(item.dueDate)}</span>
                            {item.cardName && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px]">
                                <CreditCard className="w-3 h-3" />
                                {item.cardName}
                              </span>
                            )}
                          </div>
                          {item.settledAmount > 0 && item.status !== 'SETTLED' && (
                            <div className="text-[11px] text-emerald-600 font-medium mt-1 tabular-nums">
                              Já recebido: {formatBRL(item.settledAmount)} de {formatBRL(item.totalAmount)}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {item.status === 'SETTLED' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Recebido
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => settleThirdParty(item.id, remaining)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition tabular-nums"
                              >
                                Marcar como Recebido ({formatBRL(remaining)})
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSettleTarget(item);
                                  setSettleAmount(String(remaining.toFixed(2)));
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium"
                              >
                                Parcial
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteThirdParty(item.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* COLUMN 2: A PAGAR A TERCEIROS (Parcelas X/N & Pagar Parcela) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              A Pagar a Terceiros (Empréstimos & Parcelas)
            </h2>
            <span className="text-xs font-semibold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full tabular-nums">
              {payables.length} compromisso(s)
            </span>
          </div>

          {payables.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">
              Nenhum valor a pagar a terceiros neste ambiente.
            </div>
          ) : (
            payables.map((item) => {
              const remaining = Math.max(0, item.totalAmount - item.settledAmount);
              const pct = item.totalAmount > 0 ? (item.settledAmount / item.totalAmount) * 100 : 0;
              const hasInstallments = Boolean(item.totalInstallments && item.totalInstallments > 1);
              const installmentValue = hasInstallments
                ? item.totalAmount / (item.totalInstallments || 1)
                : remaining;
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{item.personName}</h3>
                        {hasInstallments && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 tabular-nums">
                            <Layers className="w-3 h-3" />
                            Parcelas: {item.paidInstallments ?? 0}/{item.totalInstallments}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteThirdParty(item.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between text-xs mb-1.5 tabular-nums">
                      <span className="text-slate-500">
                        Pago: <strong className="text-slate-800">{formatBRL(item.settledAmount)}</strong>
                      </span>
                      <span className="font-bold text-rose-600">
                        Restante: {formatBRL(remaining)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.status === 'SETTLED' ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-500">
                      Próximo vencimento:{' '}
                      <strong className="text-slate-700">{formatDateBR(item.dueDate)}</strong>
                    </div>

                    {item.status === 'SETTLED' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-lg">
                        <CheckCircle2 className="w-4 h-4" />
                        Quitado
                      </span>
                    ) : hasInstallments ? (
                      <button
                        type="button"
                        onClick={() => payThirdPartyInstallment(item.id)}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold transition tabular-nums"
                      >
                        Pagar Parcela {(item.paidInstallments ?? 0) + 1}/{item.totalInstallments} (
                        {formatBRL(installmentValue)})
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSettleTarget(item);
                          setSettleAmount(String(remaining.toFixed(2)));
                        }}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 text-white hover:bg-rose-700 text-xs font-semibold transition tabular-nums"
                      >
                        Pagar ({formatBRL(remaining)})
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Create Modal */}
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="Novo Acerto com Terceiro"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setDirection('RECEIVABLE')}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                direction === 'RECEIVABLE'
                  ? 'bg-white text-amber-700 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              A Receber (Me devem)
            </button>
            <button
              type="button"
              onClick={() => setDirection('PAYABLE')}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                direction === 'PAYABLE'
                  ? 'bg-white text-rose-600 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              A Pagar (Eu devo)
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nome da Pessoa / Familiar
            </label>
            <input
              type="text"
              required
              placeholder="Ex: João Pedro"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
            <input
              type="text"
              required
              placeholder={
                direction === 'RECEIVABLE'
                  ? 'Ex: Compra feita no meu cartão para ele(a)'
                  : 'Ex: Empréstimo ou compra parcelada no cartão de amigo'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Valor Total (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Vencimento</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          {direction === 'RECEIVABLE' ? (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Cartão Utilizado (opcional)
              </label>
              <input
                type="text"
                placeholder="Ex: Nubank Ultravioleta"
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Número de Parcelas (1 = à vista)
              </label>
              <input
                type="number"
                min="1"
                max="36"
                value={totalInstallments}
                onChange={(e) => setTotalInstallments(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
          )}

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
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-amber-600 text-white hover:bg-amber-700"
            >
              Salvar Acerto
            </button>
          </div>
        </form>
      </Modal>

      {/* Partial Settlement Modal */}
      <Modal
        open={Boolean(settleTarget)}
        onClose={() => setSettleTarget(null)}
        title="Registrar Baixa Parcial / Total"
        subtitle={settleTarget ? `${settleTarget.personName} — ${settleTarget.description}` : ''}
      >
        <form onSubmit={handleSettle} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Valor (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={settleAmount}
              onChange={(e) => setSettleAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSettleTarget(null)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Confirmar Baixa
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
