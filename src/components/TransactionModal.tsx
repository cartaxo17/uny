import React, { useMemo, useState } from 'react';
import { Calendar, Layers, TrendingDown, TrendingUp } from 'lucide-react';
import { Modal } from './Modal';
import { useUny } from '../context/UnyContext';
import type {
  PaymentMethod,
  TransactionFrequency,
  TransactionStatus,
  TransactionType,
} from '../types/uny';
import { addMonthsToDate, formatBRL, formatDateBR } from '../utils/format';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  defaultType?: TransactionType;
}

const EXPENSE_CATEGORIES = [
  'Moradia',
  'Contas Fixas',
  'Supermercado',
  'Alimentação',
  'Lazer & Lanches',
  'Educação',
  'Saúde',
  'Transporte',
  'Eletrônicos',
  'Casa & Móveis',
  'Cloud & Software',
  'Impostos & Fiscal',
  'Folha & Equipe',
  'Outros',
];

const INCOME_CATEGORIES = [
  'Salário',
  'Freelancer',
  '13º Salário',
  'Contratos MRR',
  'Projetos Sob Demanda',
  'Rendimentos',
  'Transferência Familiar',
  'Receita Extra',
];

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  onClose,
  defaultType = 'EXPENSE',
}) => {
  const { addTransaction, workspaceCards, state, activeWorkspace } = useUny();

  const [type, setType] = useState<TransactionType>(defaultType);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<TransactionFrequency>('VARIABLE');
  const [category, setCategory] = useState(
    defaultType === 'INCOME' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[2]
  );
  const [date, setDate] = useState(`${state.selectedMonth}-26`);
  const [status, setStatus] = useState<TransactionStatus>('PAID');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('PIX');
  const [cardId, setCardId] = useState(workspaceCards[0]?.id ?? '');
  const [installments, setInstallments] = useState(1);
  const [notes, setNotes] = useState('');

  const parsedAmount = parseFloat(amount.replace(',', '.')) || 0;
  const installmentValue = installments > 1 ? parsedAmount / installments : parsedAmount;

  const previewSchedule = useMemo(() => {
    if (installments <= 1 || parsedAmount <= 0 || !date) return [];
    const previewCount = Math.min(installments, 4);
    return Array.from({ length: previewCount }, (_, i) => ({
      number: i + 1,
      date: addMonthsToDate(date, i),
      value: installmentValue,
    }));
  }, [installments, parsedAmount, date, installmentValue]);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setCategory(nextType === 'INCOME' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[2]);
    if (nextType === 'INCOME') {
      setInstallments(1);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || parsedAmount <= 0) return;

    addTransaction({
      title,
      amount: parsedAmount,
      type,
      frequency: installments > 1 ? 'VARIABLE' : frequency,
      category,
      date,
      status,
      paymentMethod,
      cardId: paymentMethod === 'CREDIT_CARD' ? cardId || workspaceCards[0]?.id : undefined,
      totalInstallments: type === 'EXPENSE' ? installments : 1,
      notes,
      source: 'WEB',
    });

    setTitle('');
    setAmount('');
    setInstallments(1);
    setNotes('');
    onClose();
  };

  const categories = type === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo Lançamento"
      subtitle={`Ambiente ativo: ${activeWorkspace?.name ?? ''}`}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Tipo Receita / Despesa */}
        <div className="grid grid-cols-2 gap-2.5 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => handleTypeChange('EXPENSE')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition ${
              type === 'EXPENSE'
                ? 'bg-white text-rose-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingDown className="w-4 h-4" />
            Despesa
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('INCOME')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition ${
              type === 'INCOME'
                ? 'bg-white text-emerald-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            Receita
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
            <input
              type="text"
              required
              placeholder={type === 'INCOME' ? 'Ex: Projeto Freelancer' : 'Ex: Supermercado, Smartphone...'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {installments > 1 ? 'Valor Total da Compra (R$)' : 'Valor (R$)'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Data</label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Categoria</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Natureza</label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as TransactionFrequency)}
              disabled={installments > 1}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            >
              <option value="FIXED">Fixa / Recorrente</option>
              <option value="VARIABLE">Variável / Pontual</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Forma de Pagamento</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            >
              <option value="PIX">Pix</option>
              <option value="CREDIT_CARD">Cartão de Crédito</option>
              <option value="DEBIT">Débito</option>
              <option value="BOLETO">Boleto</option>
              <option value="TRANSFER">Transferência</option>
              <option value="CASH">Dinheiro</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TransactionStatus)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            >
              <option value="PAID">{type === 'INCOME' ? 'Recebido (Realizado)' : 'Pago (Realizado)'}</option>
              <option value="PENDING">Previsto / Pendente</option>
              <option value="OVERDUE">Em Atraso</option>
            </select>
          </div>

          {paymentMethod === 'CREDIT_CARD' && (
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Cartão de Crédito</label>
              {workspaceCards.length > 0 ? (
                <select
                  value={cardId || workspaceCards[0].id}
                  onChange={(e) => setCardId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                >
                  {workspaceCards.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.name} (final •••• {card.lastFour})
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  Nenhum cartão cadastrado neste ambiente ainda. O lançamento será salvo sem vínculo a cartão.
                </p>
              )}
            </div>
          )}

          {type === 'EXPENSE' && (
            <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-600" />
                  <span className="text-sm font-semibold text-slate-800">
                    Parcelamento Automático (1/N ... N/N)
                  </span>
                </div>
                <select
                  value={installments}
                  onChange={(e) => setInstallments(Number(e.target.value))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm font-semibold tabular-nums"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10, 12, 18, 24].map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? 'À vista (1x)' : `${n}x mensais`}
                    </option>
                  ))}
                </select>
              </div>

              {installments > 1 && parsedAmount > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-1.5">
                  <p className="text-xs text-slate-600">
                    Serão geradas <strong className="text-slate-900">{installments} parcelas</strong> de{' '}
                    <strong className="text-rose-600 tabular-nums">{formatBRL(installmentValue)}</strong> nos meses futuros:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {previewSchedule.map((p) => (
                      <span
                        key={p.number}
                        className="text-[11px] font-medium px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 tabular-nums"
                      >
                        {p.number}/{installments} • {formatDateBR(p.date)} ({formatBRL(p.value)})
                      </span>
                    ))}
                    {installments > 4 && (
                      <span className="text-[11px] font-medium px-2 py-1 rounded-lg bg-slate-200/70 text-slate-600">
                        +{installments - 4} parcelas futuras
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Observações (opcional)
            </label>
            <input
              type="text"
              placeholder="Detalhes adicionais..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={`px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition shadow-sm ${
              type === 'INCOME'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {installments > 1 ? `Gerar ${installments} Parcelas` : 'Salvar Lançamento'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
