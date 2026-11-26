import React, { useMemo, useState } from 'react';
import {
  Building2,
  EyeOff,
  Home,
  Lock,
  Send,
  Shield,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';
import type { PlanTier } from '../types/uny';
import { formatDateBR, formatPct } from '../utils/format';

export const SuperAdminPage: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    state,
    currentUser,
    createSystemUser,
    toggleUserSuperAdmin,
    updateWorkspacePlan,
    toggleWorkspaceStatus,
  } = useUny();

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('123456');
  const [newIsSuperAdmin, setNewIsSuperAdmin] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const metrics = useMemo(() => {
    const totalUsers = state.users.length;
    const totalWorkspaces = state.workspaces.length;
    const houses = state.workspaces.filter((w) => w.type === 'HOUSE').length;
    const companies = state.workspaces.filter((w) => w.type === 'COMPANY').length;
    const twoFactorPct =
      totalUsers > 0
        ? (state.users.filter((u) => u.twoFactorEnabled).length / totalUsers) * 100
        : 0;
    const telegramPct =
      totalUsers > 0
        ? (state.users.filter((u) => u.telegramLinked).length / totalUsers) * 100
        : 0;
    return { totalUsers, totalWorkspaces, houses, companies, twoFactorPct, telegramPct };
  }, [state.users, state.workspaces]);

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = createSystemUser({
      name: newName,
      email: newEmail,
      password: newPassword,
      isSuperAdmin: newIsSuperAdmin,
    });
    if (!res.ok) {
      setMsg({ type: 'err', text: res.error ?? 'Erro ao cadastrar usuário.' });
      return;
    }
    setNewName('');
    setNewEmail('');
    setNewPassword('123456');
    setNewIsSuperAdmin(false);
    setMsg({
      type: 'ok',
      text: 'Usuário cadastrado no sistema! Agora ele pode fazer login ou ser vinculado a qualquer Casa/Empresa.',
    });
  };

  return (
    <div className="space-y-6">
      {/* Privacy Lock Shield */}
      <div className="bg-indigo-950 text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden">
        <div className="flex items-start gap-3.5 relative z-10">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/25 border border-indigo-400/30 flex items-center justify-center shrink-0">
            <EyeOff className="w-5 h-5 text-indigo-200" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
              <Lock className="w-3.5 h-3.5" />
              Zero-Knowledge Privacy Lock Ativo (SUPER_ADMIN)
            </div>
            <h2 className={`${embedded ? 'text-lg' : 'text-xl'} font-display font-bold mt-1`}>
              Administração Global da Plataforma Uny
            </h2>
            <p className="text-xs text-indigo-200 mt-1 max-w-2xl">
              Gestão global de usuários, contas e planos. Saldos, extratos, cartões, dívidas e metas privadas das casas e empresas permanecem estritamente bloqueados.
            </p>
          </div>
        </div>
      </div>

      {/* Aggregate Telemetry KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Contas Cadastradas
            </span>
            <Users className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {metrics.totalUsers}
          </div>
          <div className="text-xs text-slate-400 mt-1">Usuários únicos na plataforma</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Ambientes Isolados
            </span>
            <Building2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {metrics.totalWorkspaces}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {metrics.houses} Casa(s) • {metrics.companies} Empresa(s)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Adoção de 2FA (TOTP)
            </span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-emerald-600 tabular-nums">
            {formatPct(metrics.twoFactorPct, 0)}
          </div>
          <div className="text-xs text-slate-400 mt-1">Contas protegidas por 2FA</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pareamento Telegram
            </span>
            <Send className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-indigo-600 tabular-nums">
            {formatPct(metrics.telegramPct, 0)}
          </div>
          <div className="text-xs text-slate-400 mt-1">Usuários vinculados ao bot</div>
        </div>
      </div>

      {/* Create New System User */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-indigo-600" />
            Criar Novo Usuário no Sistema
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Cadastre uma pessoa com senha inicial e defina se ela é usuário padrão ou Super Admin da plataforma.
          </p>
        </div>

        {msg && (
          <div
            className={`text-xs font-semibold px-4 py-2.5 rounded-xl border ${
              msg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {msg.text}
          </div>
        )}

        <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            placeholder="Nome completo"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="email"
            required
            placeholder="E-mail"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="password"
            required
            minLength={4}
            placeholder="Senha inicial"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <select
            value={newIsSuperAdmin ? 'SUPER_ADMIN' : 'STANDARD'}
            onChange={(e) => setNewIsSuperAdmin(e.target.value === 'SUPER_ADMIN')}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white font-medium"
          >
            <option value="STANDARD">Usuário Padrão</option>
            <option value="SUPER_ADMIN">Super Admin (Plataforma)</option>
          </select>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition"
          >
            Cadastrar Usuário
          </button>
        </form>
      </div>

      {/* System Users Directory */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Usuários da Plataforma</h3>
          <p className="text-xs text-slate-500">
            Lista global de contas, vínculos ativos e privilégios administrativos.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/70">
                <th className="px-6 py-3">Usuário</th>
                <th className="px-6 py-3">E-mail</th>
                <th className="px-6 py-3">Ambientes</th>
                <th className="px-6 py-3">Segurança</th>
                <th className="px-6 py-3 text-right">Nível Plataforma</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {state.users.map((u) => {
                const wsCount = state.workspaces.filter((w) =>
                  w.members.some((m) => m.userId === u.id)
                ).length;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/50">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-8 h-8 rounded-lg text-xs font-bold flex items-center justify-center ${u.avatarColor}`}
                        >
                          {u.avatarInitials}
                        </span>
                        <span className="font-semibold text-slate-900">{u.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-600 font-mono text-xs">{u.email}</td>
                    <td className="px-6 py-3.5 text-slate-600 tabular-nums text-xs">
                      {wsCount} ambiente(s)
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            u.twoFactorEnabled
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          2FA {u.twoFactorEnabled ? 'ON' : 'OFF'}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            u.telegramLinked
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          TG {u.telegramLinked ? 'OK' : '—'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        disabled={u.id === currentUser?.id}
                        onClick={() => toggleUserSuperAdmin(u.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition disabled:opacity-60 ${
                          u.isSuperAdmin
                            ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        {u.isSuperAdmin ? 'Super Admin' : 'Padrão'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Workspaces & Plans Management Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">
            Gestão de Ambientes & Planos
          </h3>
          <p className="text-xs text-slate-500">
            Nenhuma informação financeira privada é exibida nesta tabela.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/70">
                <th className="px-6 py-3">Ambiente</th>
                <th className="px-6 py-3">Tipo</th>
                <th className="px-6 py-3">Membros</th>
                <th className="px-6 py-3">Criado em</th>
                <th className="px-6 py-3">Plano</th>
                <th className="px-6 py-3">Dados Financeiros</th>
                <th className="px-6 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {state.workspaces.map((ws) => (
                <tr key={ws.id} className="hover:bg-slate-50/50">
                  <td className="px-6 py-4 font-semibold text-slate-900">{ws.name}</td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        ws.type === 'HOUSE'
                          ? 'bg-teal-50 text-teal-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {ws.type === 'HOUSE' ? (
                        <Home className="w-3 h-3" />
                      ) : (
                        <Building2 className="w-3 h-3" />
                      )}
                      {ws.type === 'HOUSE' ? 'Casa' : 'Empresa'}
                    </span>
                  </td>
                  <td className="px-6 py-4 tabular-nums text-slate-600">
                    {ws.members.length} usuário(s)
                  </td>
                  <td className="px-6 py-4 text-slate-500 tabular-nums">
                    {formatDateBR(ws.createdAt)}
                  </td>
                  <td className="px-6 py-4">
                    <select
                      value={ws.plan}
                      onChange={(e) => updateWorkspacePlan(ws.id, e.target.value as PlanTier)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-bold bg-white text-slate-800"
                    >
                      <option value="FREE">FREE</option>
                      <option value="PRO">PRO</option>
                      <option value="ENTERPRISE">ENTERPRISE</option>
                    </select>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 bg-slate-100 px-2.5 py-1 rounded-lg">
                      <Lock className="w-3 h-3" />
                      Criptografado / Bloqueado
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleWorkspaceStatus(ws.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        ws.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                      }`}
                    >
                      {ws.status === 'ACTIVE' ? 'Ativo' : 'Suspenso'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
