import React, { useMemo, useState } from 'react';
import { Building2, Home, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import { Modal } from './Modal';
import { useUny } from '../context/UnyContext';
import type {
  InitialWorkspaceMemberDraft,
  WorkspaceRole,
  WorkspaceType,
} from '../types/uny';
import { ROLE_LABELS } from '../utils/format';

interface WorkspaceModalProps {
  open: boolean;
  onClose: () => void;
}

export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({ open, onClose }) => {
  const { state, currentUser, createWorkspace } = useUny();

  const [name, setName] = useState('');
  const [type, setType] = useState<WorkspaceType>('HOUSE');
  const [description, setDescription] = useState('');

  // Member binding builder
  const [memberMode, setMemberMode] = useState<'EXISTING' | 'NEW'>('EXISTING');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('123456');
  const [memberRole, setMemberRole] = useState<WorkspaceRole>('HOUSE_MEMBER');
  const [monthlyAllowance, setMonthlyAllowance] = useState('250');

  const [draftMembers, setDraftMembers] = useState<InitialWorkspaceMemberDraft[]>([]);

  const availableUsers = useMemo(() => {
    const addedIds = new Set(
      draftMembers.filter((m) => m.mode === 'EXISTING').map((m) => m.existingUserId)
    );
    return state.users.filter(
      (u) => u.id !== currentUser?.id && !addedIds.has(u.id)
    );
  }, [state.users, currentUser, draftMembers]);

  const handleAddDraftMember = () => {
    if (memberMode === 'EXISTING') {
      const targetId = selectedUserId || availableUsers[0]?.id;
      if (!targetId) return;
      setDraftMembers((prev) => [
        ...prev,
        {
          mode: 'EXISTING',
          existingUserId: targetId,
          role: memberRole,
          monthlyAllowance:
            memberRole === 'CHILD' ? parseFloat(monthlyAllowance) || 250 : undefined,
        },
      ]);
      setSelectedUserId('');
    } else {
      if (!newUserName.trim() || !newUserEmail.trim()) return;
      setDraftMembers((prev) => [
        ...prev,
        {
          mode: 'NEW',
          newUserName: newUserName.trim(),
          newUserEmail: newUserEmail.trim().toLowerCase(),
          newUserPassword: newUserPassword.trim() || '123456',
          role: memberRole,
          monthlyAllowance:
            memberRole === 'CHILD' ? parseFloat(monthlyAllowance) || 250 : undefined,
        },
      ]);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('123456');
    }
  };

  const handleRemoveDraft = (index: number) => {
    setDraftMembers((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createWorkspace(name, type, description, draftMembers);
    setName('');
    setDescription('');
    setType('HOUSE');
    setDraftMembers([]);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo Ambiente Isolado"
      subtitle="Os dados financeiros de cada Casa ou Empresa nunca se misturam."
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
            Tipo de Ambiente
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setType('HOUSE');
                setMemberRole('HOUSE_MEMBER');
              }}
              className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition ${
                type === 'HOUSE'
                  ? 'border-teal-600 bg-teal-50/70 text-teal-800 ring-2 ring-teal-500/20'
                  : 'border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                <Home className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-sm">Casa</div>
                <div className="text-xs opacity-75">Família & Pessoal</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setType('COMPANY');
                setMemberRole('EMPLOYEE');
              }}
              className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition ${
                type === 'COMPANY'
                  ? 'border-blue-600 bg-blue-50/70 text-blue-800 ring-2 ring-blue-500/20'
                  : 'border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-sm">Empresa</div>
                <div className="text-xs opacity-75">PJ & Equipes</div>
              </div>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nome do Ambiente
            </label>
            <input
              type="text"
              required
              placeholder={type === 'HOUSE' ? 'Ex: Casa de Praia' : 'Ex: Consultoria Studio'}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Descrição (opcional)
            </label>
            <input
              type="text"
              placeholder="Finalidade deste orçamento"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>
        </div>

        {/* Members Binding Section */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-700">
              <Users className="w-4 h-4 text-slate-500" />
              Vincular Pessoas & Papéis (RBAC)
            </div>
            <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMemberMode('EXISTING')}
                className={`px-2.5 py-1 rounded-md transition ${
                  memberMode === 'EXISTING' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                Usuário Existente
              </button>
              <button
                type="button"
                onClick={() => setMemberMode('NEW')}
                className={`px-2.5 py-1 rounded-md transition ${
                  memberMode === 'NEW' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                Novo Usuário
              </button>
            </div>
          </div>

          {memberMode === 'EXISTING' ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={selectedUserId || availableUsers[0]?.id || ''}
                onChange={(e) => setSelectedUserId(e.target.value)}
                disabled={availableUsers.length === 0}
                className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium disabled:opacity-50"
              >
                {availableUsers.length === 0 ? (
                  <option value="">Todos os usuários já vinculados</option>
                ) : (
                  availableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))
                )}
              </select>

              <select
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as WorkspaceRole)}
                className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="ADMIN">Admin (Proprietário)</option>
                <option value="HOUSE_MEMBER">Membro da Casa</option>
                <option value="CHILD">Criança / Dependente</option>
                <option value="EMPLOYEE">Funcionário</option>
              </select>

              <button
                type="button"
                disabled={availableUsers.length === 0}
                onClick={handleAddDraftMember}
                className="sm:col-span-3 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Vincular
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Nome do usuário"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                type="email"
                placeholder="E-mail"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                type="password"
                placeholder="Senha inicial"
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <select
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as WorkspaceRole)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="ADMIN">Admin (Proprietário)</option>
                <option value="HOUSE_MEMBER">Membro da Casa</option>
                <option value="CHILD">Criança / Dependente</option>
                <option value="EMPLOYEE">Funcionário</option>
              </select>
              <button
                type="button"
                onClick={handleAddDraftMember}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Incluir Novo Usuário no Ambiente
              </button>
            </div>
          )}

          {memberRole === 'CHILD' && (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span>Mesada mensal da criança (R$):</span>
              <input
                type="number"
                value={monthlyAllowance}
                onChange={(e) => setMonthlyAllowance(e.target.value)}
                className="w-24 px-2.5 py-1 rounded-lg border border-slate-200 bg-white tabular-nums font-semibold"
              />
            </div>
          )}

          {/* Pending Members Preview */}
          <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
            <div className="flex items-center justify-between text-xs bg-white px-3 py-2 rounded-xl border border-slate-200/80">
              <div>
                <span className="font-semibold text-slate-900">{currentUser?.name}</span>
                <span className="text-slate-400 ml-1.5">(Você)</span>
              </div>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                Admin (Proprietário)
              </span>
            </div>

            {draftMembers.map((draft, idx) => {
              const label =
                draft.mode === 'EXISTING'
                  ? state.users.find((u) => u.id === draft.existingUserId)?.name ?? 'Usuário'
                  : `${draft.newUserName} (${draft.newUserEmail}) • Novo`;
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs bg-white px-3 py-2 rounded-xl border border-slate-200/80"
                >
                  <span className="font-medium text-slate-800 truncate pr-2">{label}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                      {ROLE_LABELS[draft.role]}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDraft(idx)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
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
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 transition shadow-sm"
          >
            Criar Ambiente
          </button>
        </div>
      </form>
    </Modal>
  );
};
