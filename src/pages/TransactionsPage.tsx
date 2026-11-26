import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileUp,
  Layers,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';
import type { TransactionType } from '../types/uny';
import {
  formatBRL,
  formatDateBR,
  formatMonthLabel,
  PAYMENT_METHOD_LABELS,
} from '../utils/format';

interface TransactionsPageProps {
  onOpenNewTransaction: () => void;
}

interface StatementLine {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: TransactionType;
  category: string;
  imported?: boolean;
}

export const TransactionsPage: React.FC<TransactionsPageProps> = ({
  onOpenNewTransaction,
}) => {
  const {
    state,
    activeWorkspace,
    workspaceTransactions,
    workspaceCards,
    getMonthlySummary,
    addTransaction,
    toggleTransactionStatus,
    deleteTransaction,
  } = useUny();

  const [activeTab, setActiveTab] = useState<'ledger' | 'reconcile'>('ledger');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'PENDING' | 'OVERDUE'>('ALL');
  const [freqFilter, setFreqFilter] = useState<'ALL' | 'FIXED' | 'VARIABLE'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [holderFilter, setHolderFilter] = useState<string>('ALL');

  // Reconciliation CSV/OFX state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statementName, setStatementName] = useState<string | null>(null);
  const [statementLines, setStatementLines] = useState<StatementLine[]>([]);

  const summary = useMemo(
    () => getMonthlySummary(state.selectedMonth),
    [getMonthlySummary, state.selectedMonth]
  );

  const monthAll = useMemo(
    () =>
      workspaceTransactions.filter(
        (t) => t.monthKey === state.selectedMonth && !t.isChildExpense
      ),
    [workspaceTransactions, state.selectedMonth]
  );

  const categoriesAvailable = useMemo(() => {
    const set = new Set<string>();
    for (const t of monthAll) set.add(t.category);
    return Array.from(set).sort();
  }, [monthAll]);

  const workspaceMembersList = useMemo(() => {
    if (!activeWorkspace) return [];
    return activeWorkspace.members
      .map((m) => state.users.find((u) => u.id === m.userId))
      .filter((u): u is NonNullable<typeof u> => Boolean(u));
  }, [activeWorkspace, state.users]);

  const userMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const u of state.users) m.set(u.id, u.name);
    return m;
  }, [state.users]);

  const cardMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of workspaceCards) m.set(c.id, c.name);
    return m;
  }, [workspaceCards]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthAll
      .filter((t) => (typeFilter === 'ALL' ? true : t.type === typeFilter))
      .filter((t) => (statusFilter === 'ALL' ? true : t.status === statusFilter))
      .filter((t) => (freqFilter === 'ALL' ? true : t.frequency === freqFilter))
      .filter((t) => (categoryFilter === 'ALL' ? true : t.category === categoryFilter))
      .filter((t) => (holderFilter === 'ALL' ? true : t.createdByUserId === holderFilter))
      .filter((t) =>
        q
          ? t.title.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q) ||
            (t.notes?.toLowerCase().includes(q) ?? false)
          : true
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [
    monthAll,
    typeFilter,
    statusFilter,
    freqFilter,
    categoryFilter,
    holderFilter,
    search,
  ]);

  // Statement matching against workspaceTransactions
  const reconciledRows = useMemo(() => {
    return statementLines.map((line) => {
      const matchedTx = workspaceTransactions.find(
        (tx) =>
          tx.type === line.type &&
          Math.abs(tx.amount - line.amount) < 0.05 &&
          tx.monthKey === line.date.slice(0, 7)
      );
      return {
        ...line,
        matched: Boolean(matchedTx),
        matchedTitle: matchedTx?.title,
      };
    });
  }, [statementLines, workspaceTransactions]);

  const loadSimulatedStatement = () => {
    const m = state.selectedMonth;
    const sampleExisting = monthAll.slice(0, 2);
    const lines: StatementLine[] = [
      ...sampleExisting.map((tx, i) => ({
        id: `stmt-match-${i}`,
        date: tx.date,
        description: tx.title.toUpperCase(),
        amount: tx.amount,
        type: tx.type,
        category: tx.category,
      })),
      {
        id: 'stmt-missing-1',
        date: `${m}-19`,
        description: 'UBER *TRIP SAO PAULO',
        amount: 34.9,
        type: 'EXPENSE',
        category: 'Transporte',
      },
      {
        id: 'stmt-missing-2',
        date: `${m}-22`,
        description: 'SPOTIFY FAMILIA ASSINATURA',
        amount: 34.9,
        type: 'EXPENSE',
        category: 'Contas Fixas',
      },
      {
        id: 'stmt-missing-3',
        date: `${m}-24`,
        description: 'RENDIMENTO CONTA PIX CDI',
        amount: 68.45,
        type: 'INCOME',
        category: 'Rendimentos',
      },
    ];
    setStatementName(`Extrato_Simulado_${m}.ofx`);
    setStatementLines(lines);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatementName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      const parsed: StatementLine[] = [];

      if (file.name.toLowerCase().endsWith('.ofx')) {
        const blocks = content.split(/<STMTTRN>/i).slice(1);
        blocks.forEach((blk, idx) => {
          const amtMatch = blk.match(/<TRNAMT>([-+]?\d+(?:[.,]\d+)?)/i);
          const memoMatch = blk.match(/<(?:MEMO|NAME)>([^\r\n<]+)/i);
          const dtMatch = blk.match(/<DTPOSTED>(\d{8})/i);
          if (amtMatch) {
            const rawVal = parseFloat(amtMatch[1].replace(',', '.'));
            const dStr = dtMatch
              ? `${dtMatch[1].slice(0, 4)}-${dtMatch[1].slice(4, 6)}-${dtMatch[1].slice(6, 8)}`
              : `${state.selectedMonth}-20`;
            parsed.push({
              id: `ofx-${idx}`,
              date: dStr,
              description: memoMatch ? memoMatch[1].trim() : `Lançamento OFX #${idx + 1}`,
              amount: Math.abs(rawVal),
              type: rawVal >= 0 ? 'INCOME' : 'EXPENSE',
              category: rawVal >= 0 ? 'Receita Extra' : 'Outros',
            });
          }
        });
      } else {
        // Basic CSV parser: date,description,amount
        const rows = content.split(/\r?\n/).filter((r) => r.trim().length > 0);
        rows.forEach((row, idx) => {
          const cols = row.split(/[;,]/).map((c) => c.trim().replace(/^"|"$/g, ''));
          if (cols.length >= 3) {
            const num = parseFloat(cols[2].replace(',', '.'));
            if (!Number.isNaN(num) && num !== 0) {
              const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(cols[0])
                ? cols[0]
                : `${state.selectedMonth}-20`;
              parsed.push({
                id: `csv-${idx}`,
                date: isoDate,
                description: cols[1] || `Linha CSV #${idx + 1}`,
                amount: Math.abs(num),
                type: num > 0 ? 'INCOME' : 'EXPENSE',
                category: num > 0 ? 'Receita Extra' : 'Outros',
              });
            }
          }
        });
      }

      if (parsed.length === 0) {
        loadSimulatedStatement();
      } else {
        setStatementLines(parsed);
      }
    };
    reader.readAsText(file);
  };

  const importStatementLine = (line: StatementLine) => {
    addTransaction({
      title: line.description,
      amount: line.amount,
      type: line.type,
      frequency: 'VARIABLE',
      category: line.category,
      date: line.date,
      status: 'PAID',
      paymentMethod: 'DEBIT',
      source: 'CSV_OFX',
      notes: `Importado via conciliação (${statementName ?? 'Extrato'})`,
    });
  };

  const importAllMissing = () => {
    for (const row of reconciledRows) {
      if (!row.matched) {
        importStatementLine(row);
      }
    }
  };

  if (!activeWorkspace) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Lançamentos & Conciliação
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {activeWorkspace.name} • {formatMonthLabel(state.selectedMonth)}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewTransaction}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Novo Lançamento / Parcelado
        </button>
      </div>

      {/* Internal Tabs */}
      <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
            activeTab === 'ledger'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Fluxo Mensal ({monthAll.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reconcile')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
            activeTab === 'reconcile'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          Conciliação de Extrato (CSV / OFX)
        </button>
      </div>

      {activeTab === 'ledger' ? (
        <>
          {/* Mini Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Receitas (Previsto)</div>
                <div className="text-lg font-bold text-emerald-600 tabular-nums mt-0.5">
                  {formatBRL(summary.forecastIncome)}
                </div>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 tabular-nums">
                Real: {formatBRL(summary.realizedIncome)}
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Despesas (Previsto)</div>
                <div className="text-lg font-bold text-rose-600 tabular-nums mt-0.5">
                  {formatBRL(summary.forecastExpense)}
                </div>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 tabular-nums">
                Real: {formatBRL(summary.realizedExpense)}
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Resultado Previsto</div>
                <div
                  className={`text-lg font-bold tabular-nums mt-0.5 ${
                    summary.forecastBalance >= 0 ? 'text-slate-900' : 'text-rose-600'
                  }`}
                >
                  {formatBRL(summary.forecastBalance)}
                </div>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 tabular-nums">
                {filtered.length} exibido(s)
              </span>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por descrição, categoria ou nota..."
                className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="ALL">Tipo: Todos</option>
                <option value="INCOME">Receitas</option>
                <option value="EXPENSE">Despesas</option>
              </select>

              <select
                value={freqFilter}
                onChange={(e) => setFreqFilter(e.target.value as typeof freqFilter)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="ALL">Natureza: Todas</option>
                <option value="FIXED">Fixas</option>
                <option value="VARIABLE">Variáveis</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="ALL">Categoria: Todas</option>
                {categoriesAvailable.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="ALL">Status: Todos</option>
                <option value="PAID">Paga / Recebida</option>
                <option value="PENDING">Pendente</option>
                <option value="OVERDUE">Atrasada</option>
              </select>

              <select
                value={holderFilter}
                onChange={(e) => setHolderFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="ALL">Titular: Todos</option>
                {workspaceMembersList.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Transactions List */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            {filtered.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  Nenhum lançamento encontrado para os filtros selecionados.
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Ajuste os filtros ou clique em &ldquo;Novo Lançamento&rdquo;.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filtered.map((tx) => {
                  const isIncome = tx.type === 'INCOME';
                  const isInstallment = Boolean(tx.totalInstallments && tx.totalInstallments > 1);
                  const holderName = userMap.get(tx.createdByUserId);
                  return (
                    <div
                      key={tx.id}
                      className="p-4 hover:bg-slate-50/70 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isIncome
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {isIncome ? (
                            <TrendingUp className="w-5 h-5" />
                          ) : (
                            <TrendingDown className="w-5 h-5" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {tx.title}
                            </span>
                            {isInstallment && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 tabular-nums">
                                <Layers className="w-3 h-3" />
                                {tx.installmentNumber}/{tx.totalInstallments}
                              </span>
                            )}
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              {tx.frequency === 'FIXED' ? 'Fixa' : 'Variável'}
                            </span>
                            {tx.source === 'TELEGRAM' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">
                                <Send className="w-2.5 h-2.5" />
                                Telegram
                              </span>
                            )}
                            {tx.source === 'CSV_OFX' && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700">
                                Extrato
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>{formatDateBR(tx.date)}</span>
                            <span>•</span>
                            <span>{tx.category}</span>
                            <span>•</span>
                            <span>
                              {tx.cardId
                                ? cardMap.get(tx.cardId) ?? 'Cartão'
                                : PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                            </span>
                            {holderName && (
                              <>
                                <span>•</span>
                                <span className="font-medium text-slate-600">{holderName}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="text-right">
                          <div
                            className={`text-sm font-bold tabular-nums ${
                              isIncome ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {isIncome ? '+' : '-'} {formatBRL(tx.amount)}
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleTransactionStatus(tx.id)}
                            className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full transition ${
                              tx.status === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : tx.status === 'OVERDUE'
                                  ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                            }`}
                            title="Clique para marcar/desmarcar como Paga"
                          >
                            {tx.status === 'PAID' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <Clock className="w-3 h-3" />
                            )}
                            {tx.status === 'PAID'
                              ? isIncome
                                ? 'Recebida'
                                : 'Paga'
                              : tx.status === 'OVERDUE'
                                ? 'Atrasada'
                                : 'Pendente'}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (isInstallment) {
                              const deleteAll = window.confirm(
                                'Este lançamento faz parte de um parcelamento. Clique OK para excluir TODAS as parcelas ou Cancelar para excluir apenas esta parcela.'
                              );
                              deleteTransaction(tx.id, deleteAll);
                            } else {
                              deleteTransaction(tx.id, false);
                            }
                          }}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                          title="Excluir lançamento"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        /* CONCILIAÇÃO DE EXTRATO (CSV / OFX) */
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Importar Extrato Bancário (CSV ou OFX)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Compare automaticamente os lançamentos do seu banco com o Uny e importe itens faltantes em 1 clique.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.ofx,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
                >
                  <FileUp className="w-4 h-4" />
                  Carregar Arquivo CSV / OFX
                </button>
                <button
                  type="button"
                  onClick={loadSimulatedStatement}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold transition shadow-2xs"
                >
                  <Sparkles className="w-4 h-4 text-teal-300" />
                  Simular Extrato Bancário
                </button>
              </div>
            </div>
          </div>

          {reconciledRows.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Resultado da Conferência — {statementName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {reconciledRows.filter((r) => r.matched).length} conciliado(s) •{' '}
                    {reconciledRows.filter((r) => !r.matched).length} faltante(s) no Uny
                  </p>
                </div>
                {reconciledRows.some((r) => !r.matched) && (
                  <button
                    type="button"
                    onClick={importAllMissing}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                  >
                    Importar Todos os Faltantes
                  </button>
                )}
              </div>

              <div className="divide-y divide-slate-100">
                {reconciledRows.map((row) => (
                  <div
                    key={row.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {row.description}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            row.matched
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {row.matched ? 'Conciliado' : 'Faltante no Uny'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatDateBR(row.date)} • {row.category}
                        {row.matchedTitle ? ` • Bateu com "${row.matchedTitle}"` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          row.type === 'INCOME' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {row.type === 'INCOME' ? '+' : '-'} {formatBRL(row.amount)}
                      </span>
                      {row.matched ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                          <CheckCircle2 className="w-4 h-4" />
                          OK
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => importStatementLine(row)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
                        >
                          Importar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
