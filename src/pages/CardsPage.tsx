import React, { useMemo, useState } from 'react';
import { CreditCard as CardIcon, Layers, Plus, Trash2 } from 'lucide-react';
import { useUny } from '../context/UnyContext';
import { Modal } from '../components/Modal';
import type { CreditCard } from '../types/uny';
import {
  addMonthsToKey,
  CURRENT_MONTH_KEY,
  formatBRL,
  formatDateBR,
  formatMonthLabel,
  formatPct,
} from '../utils/format';

const CARD_GRADIENTS: Record<CreditCard['color'], string> = {
  purple: 'from-violet-700 via-purple-700 to-fuchsia-800',
  cyan: 'from-cyan-600 via-teal-600 to-emerald-700',
  rose: 'from-rose-600 via-red-600 to-rose-800',
  slate: 'from-slate-800 via-slate-900 to-slate-950',
  emerald: 'from-emerald-600 via-emerald-700 to-teal-800',
};

export const CardsPage: React.FC = () => {
  const { state, activeWorkspace, workspaceCards, workspaceTransactions, addCard, deleteCard } =
    useUny();

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [bank, setBank] = useState('');
  const [lastFour, setLastFour] = useState('');
  const [limit, setLimit] = useState('5000');
  const [closingDay, setClosingDay] = useState('20');
  const [dueDay, setDueDay] = useState('28');
  const [color, setColor] = useState<CreditCard['color']>('purple');

  const activeCard = useMemo(() => {
    if (selectedCardId) {
      const found = workspaceCards.find((c) => c.id === selectedCardId);
      if (found) return found;
    }
    return workspaceCards[0] ?? null;
  }, [workspaceCards, selectedCardId]);

  const cardInvoices = useMemo(() => {
    const map = new Map<string, number>();
    for (const card of workspaceCards) {
      const total = workspaceTransactions
        .filter(
          (t) =>
            t.cardId === card.id &&
            t.monthKey === state.selectedMonth &&
            t.type === 'EXPENSE'
        )
        .reduce((sum, t) => sum + t.amount, 0);
      map.set(card.id, total);
    }
    return map;
  }, [workspaceCards, workspaceTransactions, state.selectedMonth]);

  const activeCardItems = useMemo(() => {
    if (!activeCard) return [];
    return workspaceTransactions
      .filter(
        (t) =>
          t.cardId === activeCard.id &&
          t.monthKey === state.selectedMonth &&
          t.type === 'EXPENSE'
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [activeCard, workspaceTransactions, state.selectedMonth]);

  const futureProjection = useMemo(() => {
    if (!activeCard) return [];
    return [0, 1, 2, 3].map((offset) => {
      const mKey = addMonthsToKey(state.selectedMonth, offset);
      const total = workspaceTransactions
        .filter((t) => t.cardId === activeCard.id && t.monthKey === mKey && t.type === 'EXPENSE')
        .reduce((sum, t) => sum + t.amount, 0);
      return { monthKey: mKey, total };
    });
  }, [activeCard, workspaceTransactions, state.selectedMonth]);

  const isInvoiceClosed = (card: CreditCard) => {
    if (state.selectedMonth < CURRENT_MONTH_KEY) return true;
    if (state.selectedMonth > CURRENT_MONTH_KEY) return false;
    return 26 >= card.closingDay;
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !bank.trim()) return;
    addCard({
      name: name.trim(),
      bank: bank.trim(),
      lastFour: (lastFour.replace(/\D/g, '') || '0000').slice(-4).padStart(4, '0'),
      limit: parseFloat(limit) || 1000,
      closingDay: parseInt(closingDay, 10) || 20,
      dueDay: parseInt(dueDay, 10) || 28,
      color,
    });
    setName('');
    setBank('');
    setLastFour('');
    setModalOpen(false);
  };

  if (!activeWorkspace) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Cartões de Crédito
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Faturas de {formatMonthLabel(state.selectedMonth)} e comprometimento futuro •{' '}
            {activeWorkspace.name}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Novo Cartão
        </button>
      </div>

      {workspaceCards.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <CardIcon className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700">
            Nenhum cartão cadastrado em {activeWorkspace.name}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Adicione Nubank, Neon, Santander ou outro cartão para controlar limites e parcelas.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {workspaceCards.map((card) => {
              const invoice = cardInvoices.get(card.id) ?? 0;
              const pct = card.limit > 0 ? Math.min(100, (invoice / card.limit) * 100) : 0;
              const isSelected = activeCard?.id === card.id;
              const closed = isInvoiceClosed(card);
              return (
                <div
                  key={card.id}
                  onClick={() => setSelectedCardId(card.id)}
                  className={`cursor-pointer rounded-2xl p-5 text-white bg-gradient-to-br ${
                    CARD_GRADIENTS[card.color]
                  } transition relative overflow-hidden ${
                    isSelected
                      ? 'ring-4 ring-slate-900/20 shadow-lg scale-[1.01]'
                      : 'opacity-90 hover:opacity-100 shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-white/75">{card.bank}</span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            closed
                              ? 'bg-amber-400/25 text-amber-100'
                              : 'bg-emerald-400/25 text-emerald-100'
                          }`}
                        >
                          {closed ? 'Fatura Fechada' : 'Fatura Aberta'}
                        </span>
                      </div>
                      <div className="text-lg font-display font-bold mt-1">{card.name}</div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteCard(card.id);
                      }}
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 transition"
                      title="Remover cartão"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="mt-5 font-mono text-sm tracking-widest text-white/85">
                    •••• •••• •••• {card.lastFour}
                  </div>

                  <div className="mt-5 pt-4 border-t border-white/15">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-white/75">
                        Fatura {formatMonthLabel(state.selectedMonth, true)}
                      </span>
                      <span className="text-base font-bold tabular-nums">{formatBRL(invoice)}</span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-white/20 overflow-hidden">
                      <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-white/75 tabular-nums">
                      <span>
                        Limite: {formatBRL(card.limit)} ({formatPct(pct, 0)})
                      </span>
                      <span>
                        Fecha dia {card.closingDay} • Vence dia {card.dueDay}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {activeCard && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Lançamentos na Fatura — {activeCard.name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {formatMonthLabel(state.selectedMonth)} • Final •••• {activeCard.lastFour}
                    </p>
                  </div>
                  <span className="text-base font-bold text-rose-600 tabular-nums">
                    {formatBRL(cardInvoices.get(activeCard.id) ?? 0)}
                  </span>
                </div>

                {activeCardItems.length === 0 ? (
                  <p className="text-sm text-slate-400 py-8 text-center">
                    Nenhuma compra neste cartão em {formatMonthLabel(state.selectedMonth)}.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {activeCardItems.map((tx) => (
                      <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {tx.title}
                            </span>
                            {tx.totalInstallments && tx.totalInstallments > 1 && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 tabular-nums">
                                <Layers className="w-3 h-3" />
                                {tx.installmentNumber}/{tx.totalInstallments}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {formatDateBR(tx.date)} • {tx.category}
                          </div>
                        </div>
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatBRL(tx.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
                <h2 className="text-base font-bold text-slate-900 mb-1">
                  Faturas Futuras (Parcelas)
                </h2>
                <p className="text-xs text-slate-500 mb-4">
                  Previsão automática das parcelas já lançadas
                </p>
                <div className="space-y-3">
                  {futureProjection.map((p, idx) => (
                    <div
                      key={p.monthKey}
                      className={`p-3 rounded-xl border flex items-center justify-between ${
                        idx === 0
                          ? 'border-slate-900 bg-slate-50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-800">
                          {formatMonthLabel(p.monthKey)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {idx === 0 ? 'Fatura selecionada' : 'Comprometido em parcelas'}
                        </div>
                      </div>
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatBRL(p.total)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Adicionar Cartão de Crédito"
        subtitle={`Será vinculado ao ambiente ${activeWorkspace.name}`}
      >
        <form onSubmit={handleAddCard} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Apelido do Cartão
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Nubank Platinum"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Banco</label>
              <input
                type="text"
                required
                placeholder="Ex: Nubank"
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Últimos 4 dígitos
              </label>
              <input
                type="text"
                maxLength={4}
                placeholder="4829"
                value={lastFour}
                onChange={(e) => setLastFour(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Limite (R$)
              </label>
              <input
                type="number"
                required
                min="100"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Cor</label>
              <select
                value={color}
                onChange={(e) => setColor(e.target.value as CreditCard['color'])}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="purple">Roxo (Nubank)</option>
                <option value="cyan">Azul/Ciano (Neon)</option>
                <option value="rose">Vermelho (Santander)</option>
                <option value="slate">Black / Corporativo</option>
                <option value="emerald">Esmeralda</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Dia Fechamento
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={closingDay}
                onChange={(e) => setClosingDay(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Dia Vencimento
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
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
              Salvar Cartão
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
