import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Home,
  KeyRound,
  Lock,
  Moon,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  User as UserIcon,
  UserPlus,
  Users,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';
import type { WorkspaceRole } from '../types/uny';
import { ROLE_LABELS } from '../utils/format';
import { WorkspaceModal } from '../components/WorkspaceModal';
import { SuperAdminPage } from './SuperAdminPage';

type SettingsTab = 'profile' | 'members' | 'workspaces' | 'audit' | 'platform';

const SimulatedQRCode: React.FC<{ seed: string }> = ({ seed }) => {
  const size = 15;
  const cells: boolean[] = [];
  for (let i = 0; i < size * size; i++) {
    const r = Math.floor(i / size);
    const c = i % size;
    const isCorner =
      (r < 4 && c < 4) || (r < 4 && c >= size - 4) || (r >= size - 4 && c < 4);
    if (isCorner) {
      const lr = r < 4 ? r : r - (size - 4);
      const lc = c < 4 ? c : c - (size - 4);
      cells.push(
        lr === 0 ||
          lr === 3 ||
          lc === 0 ||
          lc === 3 ||
          (lr === 1 && lc === 1) ||
          (lr === 2 && lc === 2)
      );
    } else {
      const charCode = seed.charCodeAt(i % seed.length) || 42;
      cells.push((charCode * (i + 7)) % 5 < 2);
    }
  }
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-36 h-36 bg-white p-2 rounded-xl border border-slate-200"
    >
      {cells.map((filled, idx) =>
        filled ? (
          <rect
            key={idx}
            x={idx % size}
            y={Math.floor(idx / size)}
            width={1}
            height={1}
            fill="#0f172a"
          />
        ) : null
      )}
    </svg>
  );
};

export const SettingsPage: React.FC = () => {
  const {
    state,
    currentUser,
    activeWorkspace,
    userWorkspaces,
    workspaceAuditLogs,
    effectiveRole,
    activeTheme,
    setWorkspaceTheme,
    setActiveWorkspaceId,
    updateUserProfile,
    changeUserPassword,
    toggleTwoFactor,
    regenerateBackupCodes,
    linkExistingUserToWorkspace,
    createAndLinkUserToWorkspace,
    updateMemberRole,
    removeWorkspaceMember,
    updateWorkspace,
    deleteWorkspace,
  } = useUny();

  const [tab, setTab] = useState<SettingsTab>('profile');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [wsModalOpen, setWsModalOpen] = useState(false);

  // Profile & password forms
  const [profileName, setProfileName] = useState(currentUser?.name ?? '');
  const [profileEmail, setProfileEmail] = useState(currentUser?.email ?? '');
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  // Member add / link form
  const [addMode, setAddMode] = useState<'EXISTING' | 'NEW'>('EXISTING');
  const [selectedExistingUserId, setSelectedExistingUserId] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('HOUSE_MEMBER');
  const [inviteAllowance, setInviteAllowance] = useState('250');

  // Workspace edit form
  const [wsName, setWsName] = useState(activeWorkspace?.name ?? '');
  const [wsDesc, setWsDesc] = useState(activeWorkspace?.description ?? '');

  useEffect(() => {
    setProfileName(currentUser?.name ?? '');
    setProfileEmail(currentUser?.email ?? '');
  }, [currentUser]);

  useEffect(() => {
    setWsName(activeWorkspace?.name ?? '');
    setWsDesc(activeWorkspace?.description ?? '');
  }, [activeWorkspace]);

  const unlinkedSystemUsers = useMemo(() => {
    if (!activeWorkspace) return [];
    const linked = new Set(activeWorkspace.members.map((m) => m.userId));
    return state.users.filter((u) => !linked.has(u.id));
  }, [state.users, activeWorkspace]);

  const isAdmin = effectiveRole === 'ADMIN';

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 3500);
  };

  const copyValue = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateUserProfile(profileName, profileEmail);
    if (!res.ok) notify(res.error ?? 'Erro ao salvar perfil.', 'err');
    else notify('Perfil atualizado com sucesso!');
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) {
      notify('A nova senha e a confirmação não coincidem.', 'err');
      return;
    }
    const res = changeUserPassword(currentPass, newPass);
    if (!res.ok) {
      notify(res.error ?? 'Não foi possível alterar a senha.', 'err');
    } else {
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
      notify('Senha alterada com sucesso!');
    }
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace) return;
    if (addMode === 'EXISTING') {
      const targetId = selectedExistingUserId || unlinkedSystemUsers[0]?.id;
      if (!targetId) {
        notify('Selecione um usuário para vincular.', 'err');
        return;
      }
      const res = linkExistingUserToWorkspace(
        activeWorkspace.id,
        targetId,
        inviteRole,
        inviteRole === 'CHILD' ? parseFloat(inviteAllowance) || 250 : undefined
      );
      if (!res.ok) notify(res.error ?? 'Erro ao vincular usuário.', 'err');
      else {
        setSelectedExistingUserId('');
        notify('Usuário vinculado ao ambiente com sucesso!');
      }
    } else {
      const res = createAndLinkUserToWorkspace(activeWorkspace.id, {
        name: inviteName,
        email: inviteEmail,
        password: invitePassword,
        role: inviteRole,
        monthlyAllowance: inviteRole === 'CHILD' ? parseFloat(inviteAllowance) || 250 : undefined,
      });
      if (!res.ok) notify(res.error ?? 'Erro ao criar e vincular usuário.', 'err');
      else {
        setInviteName('');
        setInviteEmail('');
        setInvitePassword('');
        notify('Novo usuário criado e vinculado ao ambiente! Ele já pode fazer login.');
      }
    }
  };

  const handleSaveWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || !wsName.trim()) return;
    updateWorkspace(activeWorkspace.id, { name: wsName.trim(), description: wsDesc.trim() });
    notify('Configurações do ambiente atualizadas.');
  };

  if (!currentUser || !activeWorkspace) return null;

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-slate-900">Configurações</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Perfil, segurança 2FA, gestão de membros RBAC e seus ambientes isolados
        </p>
      </div>

      {/* Organized Settings Tabs */}
      <div className="inline-flex flex-wrap bg-white border border-slate-200 rounded-xl p-1 gap-1">
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
            tab === 'profile' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Meu Perfil & Segurança
        </button>
        <button
          type="button"
          onClick={() => setTab('members')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
            tab === 'members' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Membros & Permissões
        </button>
        <button
          type="button"
          onClick={() => setTab('workspaces')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
            tab === 'workspaces'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Meus Ambientes ({userWorkspaces.length})
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
              tab === 'audit'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Auditoria & Segurança ({workspaceAuditLogs.length})
          </button>
        )}
        {currentUser.isSuperAdmin && (
          <button
            type="button"
            onClick={() => setTab('platform')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
              tab === 'platform'
                ? 'bg-indigo-600 text-white'
                : 'text-indigo-700 hover:bg-indigo-50'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Administração da Plataforma
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`text-xs font-semibold px-4 py-3 rounded-xl border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: MEU PERFIL & SEGURANÇA */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Profile + Change Password */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                  <UserIcon className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Dados do Usuário Logado</h2>
                  <p className="text-xs text-slate-500">
                    Papel no ambiente atual: <strong>{ROLE_LABELS[effectiveRole]}</strong>
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Nome</label>
                  <input
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">E-mail</label>
                  <input
                    type="email"
                    required
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
                >
                  Salvar Perfil
                </button>
              </form>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Alteração de Senha</h2>
                  <p className="text-xs text-slate-500">
                    Usada no login Web e nas consultas protegidas do Bot Telegram
                  </p>
                </div>
              </div>

              <form onSubmit={handleChangePassword} className="space-y-3">
                <input
                  type="password"
                  required
                  placeholder="Senha atual"
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="password"
                    required
                    minLength={4}
                    placeholder="Nova senha"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={4}
                    placeholder="Confirmar nova senha"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
                >
                  Atualizar Senha
                </button>
              </form>
            </div>
          </div>

          {/* 2FA Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5 h-fit">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Autenticação em 2 Fatores (2FA)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Google Authenticator, Authy ou 1Password (TOTP)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleTwoFactor}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  currentUser.twoFactorEnabled
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {currentUser.twoFactorEnabled ? 'Ativo' : 'Desativado'}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <SimulatedQRCode seed={currentUser.twoFactorSecret} />
              <div className="space-y-2 text-center sm:text-left">
                <div className="text-xs font-semibold text-slate-700">
                  Escaneie o QR Code no App Authenticator
                </div>
                <p className="text-[11px] text-slate-500">
                  Ou insira manualmente a chave secreta abaixo:
                </p>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-mono text-xs font-bold text-slate-800">
                  <span>{currentUser.twoFactorSecret}</span>
                  <button
                    type="button"
                    onClick={() => copyValue(currentUser.twoFactorSecret, 'secret')}
                    className="text-slate-400 hover:text-slate-900"
                    title="Copiar chave"
                  >
                    {copiedText === 'secret' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                  Códigos de Backup de Emergência
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      copyValue(currentUser.twoFactorBackupCodes.join('\n'), 'backup')
                    }
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    {copiedText === 'backup' ? 'Copiados!' : 'Copiar todos'}
                  </button>
                  <button
                    type="button"
                    onClick={regenerateBackupCodes}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Regenerar
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {currentUser.twoFactorBackupCodes.map((code) => (
                  <div
                    key={code}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs text-center text-slate-700 tabular-nums"
                  >
                    {code}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MEMBROS & PERMISSÕES DO AMBIENTE */}
      {tab === 'members' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
            <div className="mb-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-600" />
                Usuários Vinculados a &ldquo;{activeWorkspace.name}&rdquo;
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAdmin
                  ? 'Defina o nível de acesso de cada pessoa neste ambiente específico. Uma mesma pessoa pode participar de vários ambientes com papéis distintos.'
                  : 'Você possui acesso operacional como Membro da Casa. Apenas Administradores podem vincular, alterar ou desvincular membros.'}
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {activeWorkspace.members.map((member) => {
                const user = state.users.find((u) => u.id === member.userId);
                if (!user) return null;
                return (
                  <div
                    key={member.userId}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold ${user.avatarColor}`}
                      >
                        {user.avatarInitials}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {user.name}
                          {user.id === currentUser.id && (
                            <span className="ml-2 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                              Você
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">{user.email}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        disabled={!isAdmin}
                        value={member.role}
                        onChange={(e) => {
                          const res = updateMemberRole(
                            member.userId,
                            e.target.value as WorkspaceRole
                          );
                          if (!res.ok && res.error) notify(res.error, 'err');
                          else notify('Permissão atualizada!');
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white disabled:bg-slate-50 disabled:text-slate-500"
                      >
                        <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
                        <option value="HOUSE_MEMBER">{ROLE_LABELS.HOUSE_MEMBER}</option>
                        <option value="CHILD">{ROLE_LABELS.CHILD}</option>
                        <option value="EMPLOYEE">{ROLE_LABELS.EMPLOYEE}</option>
                      </select>

                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => {
                          const res = removeWorkspaceMember(member.userId);
                          if (!res.ok && res.error) notify(res.error, 'err');
                          else notify('Usuário desvinculado do ambiente.');
                        }}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-35"
                        title="Desvincular deste ambiente"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {isAdmin && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-slate-700" />
                    Adicionar / Criar Usuário no Ambiente
                  </h3>
                  <p className="text-xs text-slate-500">
                    Vincule uma conta já existente ou crie um novo login diretamente para este ambiente.
                  </p>
                </div>

                <div className="inline-flex bg-slate-100 rounded-xl p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setAddMode('EXISTING')}
                    className={`px-3 py-1.5 rounded-lg transition ${
                      addMode === 'EXISTING' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    Vincular Existente
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddMode('NEW')}
                    className={`px-3 py-1.5 rounded-lg transition ${
                      addMode === 'NEW' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    Criar Novo Usuário
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddMember} className="space-y-3">
                {addMode === 'EXISTING' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={selectedExistingUserId || unlinkedSystemUsers[0]?.id || ''}
                      onChange={(e) => setSelectedExistingUserId(e.target.value)}
                      disabled={unlinkedSystemUsers.length === 0}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white disabled:opacity-50"
                    >
                      {unlinkedSystemUsers.length === 0 ? (
                        <option value="">Todos os usuários já estão vinculados</option>
                      ) : (
                        unlinkedSystemUsers.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({u.email})
                          </option>
                        ))
                      )}
                    </select>

                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white font-medium"
                    >
                      <option value="ADMIN">Admin (Proprietário)</option>
                      <option value="HOUSE_MEMBER">Membro da Casa</option>
                      <option value="CHILD">Criança / Dependente</option>
                      <option value="EMPLOYEE">Funcionário da Empresa</option>
                    </select>

                    <button
                      type="submit"
                      disabled={unlinkedSystemUsers.length === 0}
                      className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-40 transition"
                    >
                      Vincular ao Ambiente
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Nome completo"
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                    <input
                      type="email"
                      required
                      placeholder="E-mail de acesso"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                    <input
                      type="password"
                      required
                      minLength={4}
                      placeholder="Senha inicial"
                      value={invitePassword}
                      onChange={(e) => setInvitePassword(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white font-medium"
                    >
                      <option value="ADMIN">Admin (Proprietário)</option>
                      <option value="HOUSE_MEMBER">Membro da Casa</option>
                      <option value="CHILD">Criança / Dependente</option>
                      <option value="EMPLOYEE">Funcionário da Empresa</option>
                    </select>
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition"
                    >
                      Criar e Vincular
                    </button>
                  </div>
                )}

                {inviteRole === 'CHILD' && (
                  <div className="flex items-center gap-3 text-xs text-slate-600 pt-1">
                    <span>Mesada mensal inicial (R$):</span>
                    <input
                      type="number"
                      value={inviteAllowance}
                      onChange={(e) => setInviteAllowance(e.target.value)}
                      className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 tabular-nums font-semibold"
                    />
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MEUS AMBIENTES (CASAS & EMPRESAS) */}
      {tab === 'workspaces' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Meus Ambientes Vinculados
                </h2>
                <p className="text-xs text-slate-500">
                  Espaços (Casas e Empresas) acessíveis pela conta de {currentUser.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWsModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
              >
                <Plus className="w-4 h-4" />
                Criar Novo Ambiente
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {userWorkspaces.map((ws) => {
                const isCurrent = ws.id === activeWorkspace.id;
                const myRole = ws.members.find((m) => m.userId === currentUser.id)?.role;
                return (
                  <div
                    key={ws.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                      isCurrent
                        ? 'border-slate-900 bg-slate-50/70'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            ws.type === 'HOUSE'
                              ? 'bg-teal-50 text-teal-700'
                              : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {ws.type === 'HOUSE' ? (
                            <Home className="w-5 h-5" />
                          ) : (
                            <Building2 className="w-5 h-5" />
                          )}
                        </span>
                        <div>
                          <div className="text-sm font-bold text-slate-900">{ws.name}</div>
                          <div className="text-xs text-slate-500">
                            {ws.type === 'HOUSE' ? 'Casa' : 'Empresa'} • {ws.members.length}{' '}
                            membro(s)
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {myRole ? ROLE_LABELS[myRole] : ''}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="text-xs text-slate-400 truncate pr-2">
                        {ws.description}
                      </span>
                      {isCurrent ? (
                        <span className="text-xs font-bold text-emerald-600 shrink-0">
                          Ambiente Ativo
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveWorkspaceId(ws.id)}
                          className="text-xs font-semibold text-slate-900 hover:underline shrink-0"
                        >
                          Ativar →
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Edit Active Workspace + Workspace Theme */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
            <div>
              <h3 className="text-base font-bold text-slate-900 mb-1">
                Aparência do Ambiente ({activeWorkspace.name})
              </h3>
              <p className="text-xs text-slate-500 mb-3">
                Cada Casa ou Empresa pode ter seu próprio tema visual (Claro ou Escuro) salvo independentemente.
              </p>
              <div className="grid grid-cols-2 gap-3 max-w-md">
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceTheme('light', activeWorkspace.id);
                    notify(`Tema Claro aplicado em "${activeWorkspace.name}".`);
                  }}
                  className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-left transition ${
                    activeTheme === 'light'
                      ? 'border-slate-900 bg-slate-50 ring-2 ring-slate-900/15'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <Sun className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Claro</div>
                    <div className="text-[11px] text-slate-500">Fintech Minimalist</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceTheme('dark', activeWorkspace.id);
                    notify(`Tema Escuro aplicado em "${activeWorkspace.name}".`);
                  }}
                  className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-left transition ${
                    activeTheme === 'dark'
                      ? 'border-teal-500 bg-slate-50 ring-2 ring-teal-500/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <Moon className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Escuro</div>
                    <div className="text-[11px] text-slate-500">Noturno / Alto contraste</div>
                  </div>
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-100">
              <h3 className="text-base font-bold text-slate-900 mb-4">
                Editar Dados do Ambiente ({activeWorkspace.name})
              </h3>
              <form onSubmit={handleSaveWorkspace} className="space-y-4 max-w-lg">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Nome do Ambiente
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={wsName}
                    onChange={(e) => setWsName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={wsDesc}
                    onChange={(e) => setWsDesc(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50"
                  />
                </div>
                {isAdmin && (
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition"
                  >
                    Salvar Alterações
                  </button>
                )}
              </form>
            </div>
          </div>

          <div className="bg-rose-50/60 rounded-2xl border border-rose-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-rose-950">Excluir Ambiente Ativo</h3>
              <p className="text-xs text-rose-800 mt-1">
                {isAdmin
                  ? 'Remove permanentemente este ambiente e todos os dados vinculados.'
                  : 'Apenas Administradores podem excluir um ambiente.'}
              </p>
            </div>
            <button
              type="button"
              disabled={!isAdmin}
              onClick={() => {
                if (
                  window.confirm(
                    `Tem certeza que deseja excluir o ambiente "${activeWorkspace.name}"?`
                  )
                ) {
                  const res = deleteWorkspace(activeWorkspace.id);
                  if (!res.ok && res.error) notify(res.error, 'err');
                }
              }}
              className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition disabled:opacity-40 shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              Excluir Ambiente
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: AUDITORIA & SEGURANÇA (APPEND-ONLY IMMUTABLE LOGS) */}
      {tab === 'audit' && isAdmin && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Privilégio Mínimo (RLS)', status: 'Ativo (FORCE RLS)', color: 'text-emerald-600' },
              { label: 'Transporte & Headers', status: 'TLS 1.3 + CSP + HSTS', color: 'text-emerald-600' },
              { label: 'Rate Limiting + Senha Forte', status: '5 tent./min + Política', color: 'text-emerald-600' },
              { label: 'Trilha de Auditoria', status: 'Imutável (Append-Only)', color: 'text-indigo-600' },
            ].map((item) => (
              <div key={item.label} className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {item.label}
                </div>
                <div className={`mt-1.5 text-sm font-bold ${item.color}`}>{item.status}</div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Logs de Auditoria Imutáveis — {activeWorkspace.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Eventos críticos de autenticação, RBAC e alterações protegidos contra edição ou exclusão.
                </p>
              </div>
            </div>

            {workspaceAuditLogs.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                Nenhum evento de auditoria registrado ainda nesta sessão.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {workspaceAuditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          log.severity === 'CRITICAL'
                            ? 'bg-rose-50 text-rose-700'
                            : log.severity === 'WARNING'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {log.severity}
                      </span>
                      <span className="font-mono font-bold text-slate-800">{log.action}</span>
                      <span className="text-slate-500">
                        por <strong className="text-slate-700">{log.actorName}</strong> ({log.resourceType})
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {new Date(log.createdAt).toLocaleString('pt-BR')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: ADMINISTRAÇÃO DA PLATAFORMA (SUPER_ADMIN ONLY) */}
      {tab === 'platform' && currentUser.isSuperAdmin && <SuperAdminPage embedded />}

      <WorkspaceModal open={wsModalOpen} onClose={() => setWsModalOpen(false)} />
    </div>
  );
};
