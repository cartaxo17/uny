import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Landmark,
  PieChart,
  Plus,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';
import { Modal } from '../components/Modal';
import type { Investment, InvestmentAssetType } from '../types/uny';
import { formatBRL, formatPct } from '../utils/format';

const ASSET_LABELS: Record<InvestmentAssetType, string> = {
  RESERVA: 'Reserva de Emergência',
  TESOURO: 'Renda Fixa (Tesouro)',
  CDB: 'Renda Fixa (CDB / LCI)',
  FII: 'Fundos Imobiliários',
  ACOES: 'Ações & ETFs',
  CRIPTO: 'Criptoativos',
};

export const InvestmentsPage: React.FC = () => {
  const {
    activeWorkspace,
    workspaceInvestments,
    workspaceGoals,
    addInvestment,
    addInvestmentContribution,
    deleteInvestment,
  } = useUny();

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [aporteTarget, setAporteTarget] = useState<Investment | null>(null);
  const [aporteValue, setAporteValue] = useState('500');

  const [name, setName] = useState('');
  const [type, setType] = useState<InvestmentAssetType>('CDB');
  const [institution, setInstitution] = useState('');
  const [investedAmount, setInvestedAmount] = useState('');
  const [currentValue, setCurrentValue] = useState('');
  const [monthlyYieldPct, setMonthlyYieldPct] = useState('0.95');
  const [liquidity, setLiquidity] = useState<Investment['liquidity']>('DIARIA');
  const [linkedGoalId, setLinkedGoalId] = useState('');

  const availableGoals = useMemo(
    () => workspaceGoals.filter((g) => !g.isChildGoal),
    [workspaceGoals]
  );

  const goalMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const g of workspaceGoals) m.set(g.id, g.title);
    return m;
  }, [workspaceGoals]);

  const totals = useMemo(() => {
    const invested = workspaceInvestments.reduce((s, i) => s + i.investedAmount, 0);
    const current = workspaceInvestments.reduce((s, i) => s + i.currentValue, 0);
    const gain = current - invested;
    const gainPct = invested > 0 ? (gain / invested) * 100 : 0;
    const estMonthlyIncome = workspaceInvestments.reduce(
      (s, i) => s + (i.currentValue * i.monthlyYieldPct) / 100,
      0
    );
    return { invested, current, gain, gainPct, estMonthlyIncome };
  }, [workspaceInvestments]);

  const allocation = useMemo(() => {
    const map = new Map<InvestmentAssetType, number>();
    for (const inv of workspaceInvestments) {
      map.set(inv.type, (map.get(inv.type) ?? 0) + inv.currentValue);
    }
    return Array.from(map.entries())
      .map(([assetType, value]) => ({
        assetType,
        value,
        pct: totals.current > 0 ? (value / totals.current) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [workspaceInvestments, totals.current]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const inv = parseFloat(investedAmount) || 0;
    const cur = parseFloat(currentValue) || inv;
    if (!name.trim() || inv <= 0) return;
    addInvestment({
      name: name.trim(),
      type,
      institution: institution.trim() || 'Corretora',
      investedAmount: inv,
      currentValue: cur,
      monthlyYieldPct: parseFloat(monthlyYieldPct) || 0.85,
      liquidity,
      linkedGoalId: linkedGoalId || undefined,
    });
    setName('');
    setInstitution('');
    setInvestedAmount('');
    setCurrentValue('');
    setLinkedGoalId('');
    setNewModalOpen(false);
  };

  const handleAporte = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aporteTarget) return;
    const val = parseFloat(aporteValue) || 0;
    if (val <= 0) return;
    addInvestmentContribution(aporteTarget.id, val);
    setAporteTarget(null);
  };

  if (!activeWorkspace) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Investimentos</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Patrimônio investido separado do caixa mensal e vinculado às suas metas •{' '}
            {activeWorkspace.name}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNewModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Novo Aporte / Ativo
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Patrimônio Investido
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-indigo-600 tabular-nums">
            {formatBRL(totals.current)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Separado do caixa mensal</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Valor Aplicado
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {formatBRL(totals.invested)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Ganho Acumulado
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-emerald-600 tabular-nums flex items-baseline gap-2">
            {formatBRL(totals.gain)}
            <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">
              +{formatPct(totals.gainPct)}
            </span>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Rendimento Est./Mês
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-emerald-600 tabular-nums">
            {formatBRL(totals.estMonthlyIncome)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Assets List */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Carteira de Ativos</h2>
            <span className="text-xs font-semibold text-slate-400">
              {workspaceInvestments.length} ativo(s)
            </span>
          </div>

          {workspaceInvestments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Nenhum ativo cadastrado neste ambiente.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {workspaceInvestments.map((inv) => {
                const profit = inv.currentValue - inv.investedAmount;
                const profitPct =
                  inv.investedAmount > 0 ? (profit / inv.investedAmount) * 100 : 0;
                const goalName = inv.linkedGoalId ? goalMap.get(inv.linkedGoalId) : null;
                return (
                  <div
                    key={inv.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <Landmark className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{inv.name}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                            {ASSET_LABELS[inv.type]}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {inv.institution} • Liquidez {inv.liquidity} • Est.{' '}
                          <span className="tabular-nums font-medium">
                            {formatPct(inv.monthlyYieldPct, 2)}/mês
                          </span>
                        </div>
                        {goalName && (
                          <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
                            <Target className="w-3 h-3" />
                            Meta vinculada: {goalName}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="text-right">
                        <div className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatBRL(inv.currentValue)}
                        </div>
                        <div className="text-xs font-semibold text-emerald-600 inline-flex items-center gap-0.5 tabular-nums">
                          <ArrowUpRight className="w-3 h-3" />+{formatBRL(profit)} (
                          {formatPct(profitPct)})
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setAporteTarget(inv);
                            setAporteValue('500');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white text-xs font-semibold transition"
                        >
                          + Aporte
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteInvestment(inv.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Allocation Panel */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
          <div className="flex items-center gap-2 mb-5">
            <PieChart className="w-4 h-4 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">Alocação por Classe</h2>
          </div>

          {allocation.length === 0 ? (
            <p className="text-xs text-slate-400">Sem dados de alocação.</p>
          ) : (
            <div className="space-y-4">
              {allocation.map((item) => (
                <div key={item.assetType}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-700">
                      {ASSET_LABELS[item.assetType]}
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatPct(item.pct, 1)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    {formatBRL(item.value)}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 p-4 rounded-xl bg-indigo-50/70 border border-indigo-100">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
              <TrendingUp className="w-4 h-4 text-indigo-600" />
              Projeção 12 Meses (Juros Compostos)
            </div>
            <p className="text-xs text-indigo-700 mt-1.5 leading-relaxed tabular-nums">
              Mantendo o patrimônio atual sem novos aportes, a estimativa em 12 meses é de{' '}
              <strong>{formatBRL(totals.current + totals.estMonthlyIncome * 12.6)}</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* New Investment Modal */}
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="Novo Aporte / Ativo"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nome do Ativo</label>
            <input
              type="text"
              required
              placeholder="Ex: Tesouro IPCA+ 2035"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Classe</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as InvestmentAssetType)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {Object.entries(ASSET_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Instituição</label>
              <input
                type="text"
                required
                placeholder="Ex: BTG / Nubank"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Valor Aplicado (R$)
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={investedAmount}
                onChange={(e) => setInvestedAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Saldo Atual (R$)
              </label>
              <input
                type="number"
                step="0.01"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                placeholder="Igual ao aplicado"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Rendimento Est. (%/mês)
              </label>
              <input
                type="number"
                step="0.05"
                value={monthlyYieldPct}
                onChange={(e) => setMonthlyYieldPct(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Liquidez</label>
              <select
                value={liquidity}
                onChange={(e) => setLiquidity(e.target.value as Investment['liquidity'])}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="DIARIA">Diária (D+0)</option>
                <option value="D+2">D+2</option>
                <option value="VENCIMENTO">No Vencimento</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Vincular a uma Meta (opcional)
            </label>
            <select
              value={linkedGoalId}
              onChange={(e) => setLinkedGoalId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">Sem vínculo a meta</option>
              {availableGoals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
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
              Adicionar Ativo
            </button>
          </div>
        </form>
      </Modal>

      {/* Contribution Modal */}
      <Modal
        open={Boolean(aporteTarget)}
        onClose={() => setAporteTarget(null)}
        title="Novo Aporte"
        subtitle={aporteTarget?.name}
      >
        <form onSubmit={handleAporte} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Valor a Aportar (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              value={aporteValue}
              onChange={(e) => setAporteValue(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAporteTarget(null)}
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
