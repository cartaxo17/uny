import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CreditCard,
  Database,
  ExternalLink,
  Handshake,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Target,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';
import type { NavSection } from '../types/uny';
import { addMonthsToKey, formatMonthLabel, ROLE_LABELS } from '../utils/format';
import { WorkspaceModal } from './WorkspaceModal';
import { UnyLogo } from './UnyLogo';

interface LayoutProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenNewTransaction: () => void;
  children: React.ReactNode;
}

const MAIN_NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'transactions', label: 'Lançamentos', icon: ArrowLeftRight },
  { id: 'cards', label: 'Cartões', icon: CreditCard },
  { id: 'third_parties', label: 'Terceiros', icon: Handshake },
  { id: 'debts', label: 'Dívidas', icon: ShieldAlert },
  { id: 'goals', label: 'Metas', icon: Target },
  { id: 'investments', label: 'Investimentos', icon: TrendingUp },
  { id: 'telegram', label: 'Bot Telegram', icon: Send },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export const Layout: React.FC<LayoutProps> = ({
  activeSection,
  onSelectSection,
  onOpenNewTransaction,
  children,
}) => {
  const {
    currentUser,
    activeWorkspace,
    userWorkspaces,
    state,
    effectiveRole,
    activeTheme,
    storageMode,
    cloudSchemaMissing,
    refreshCloudData,
    toggleActiveTheme,
    setActiveWorkspaceId,
    setSelectedMonth,
    logout,
  } = useUny();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [wsModalOpen, setWsModalOpen] = useState(false);

  const isRestrictedRole =
    effectiveRole === 'CHILD' ||
    effectiveRole === 'EMPLOYEE' ||
    effectiveRole === 'SUPER_ADMIN';

  const navItems = isRestrictedRole
    ? effectiveRole === 'SUPER_ADMIN'
      ? [{ id: 'super_admin' as NavSection, label: 'Administração', icon: ShieldCheck }]
      : [
          {
            id: 'dashboard' as NavSection,
            label: effectiveRole === 'CHILD' ? 'Minha Mesada' : 'Meus Reembolsos',
            icon: effectiveRole === 'CHILD' ? Wallet : Briefcase,
          },
        ]
    : MAIN_NAV_ITEMS;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Main Shell — Clean Header without any Demo/RBAC Simulation Ribbon */}
      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        {/* Desktop Sidebar — Fixed to viewport height */}
        <aside className="hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen w-64 shrink-0 bg-white border-r border-slate-200/80 px-4 py-5 overflow-hidden">
          <div className="flex items-center justify-between px-1 mb-6 shrink-0">
            <div className="flex flex-col gap-1">
              <UnyLogo size="md" onDark={activeTheme === 'dark'} />
              <div className="text-[11px] text-slate-400 font-medium pl-1">
                Finanças Multi-Ambiente
              </div>
            </div>
          </div>

          {!isRestrictedRole && activeWorkspace && (
            <button
              type="button"
              onClick={onOpenNewTransaction}
              className="mb-5 shrink-0 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Novo Lançamento
            </button>
          )}

          <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Authenticated User Card (Real Identity + Real Role + Logout) */}
          <div className="mt-4 pt-4 border-t border-slate-100 shrink-0">
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
                    currentUser?.avatarColor ?? 'bg-slate-900 text-white'
                  }`}
                >
                  {currentUser?.avatarInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {currentUser?.name}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {currentUser?.email}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 truncate">
                  {ROLE_LABELS[effectiveRole]}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair
                </button>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                {storageMode === 'SUPABASE' ? (
                  <>
                    <Cloud className="w-3 h-3 text-emerald-500" />
                    <span className="text-emerald-600">Sincronizado com Supabase</span>
                  </>
                ) : (
                  <>
                    <Database className="w-3 h-3 text-slate-400" />
                    <span>Armazenamento Local</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </aside>

        {/* Content Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
                  aria-label="Abrir menu"
                >
                  <Menu className="w-5 h-5" />
                </button>

                {/* Global Workspace Switcher (strictly user's linked workspaces) */}
                {activeWorkspace && effectiveRole !== 'SUPER_ADMIN' ? (
                  <div className="relative">
                    <button
                      type="button"
                      disabled={userWorkspaces.length <= 1 && isRestrictedRole}
                      onClick={() => setWsDropdownOpen((v) => !v)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition text-left disabled:opacity-90 disabled:cursor-default shadow-2xs"
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          activeWorkspace.type === 'HOUSE'
                            ? 'bg-teal-50 text-teal-700'
                            : 'bg-blue-50 text-blue-700'
                        }`}
                      >
                        {activeWorkspace.type === 'HOUSE' ? (
                          <Home className="w-4 h-4" />
                        ) : (
                          <Building2 className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 truncate max-w-[150px] sm:max-w-[240px]">
                            {activeWorkspace.name}
                          </span>
                          <span
                            className={`hidden sm:inline-flex text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                              activeWorkspace.type === 'HOUSE'
                                ? 'bg-teal-50 text-teal-700'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {activeWorkspace.type === 'HOUSE' ? 'Casa' : 'Empresa'}
                          </span>
                        </div>
                      </div>
                      {(!isRestrictedRole || userWorkspaces.length > 1) && (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>

                    {wsDropdownOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-30"
                          onClick={() => setWsDropdownOpen(false)}
                        />
                        <div className="absolute left-0 mt-2 w-76 bg-white rounded-2xl border border-slate-200 shadow-xl z-40 p-2">
                          <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            Seus Ambientes Vinculados
                          </div>
                          <div className="space-y-1">
                            {userWorkspaces.map((ws) => {
                              const selected = ws.id === activeWorkspace.id;
                              const myRole = ws.members.find(
                                (m) => m.userId === currentUser?.id
                              )?.role;
                              return (
                                <button
                                  key={ws.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveWorkspaceId(ws.id);
                                    setWsDropdownOpen(false);
                                    onSelectSection('dashboard');
                                  }}
                                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition ${
                                    selected
                                      ? 'bg-slate-100 text-slate-900'
                                      : 'hover:bg-slate-50 text-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                        ws.type === 'HOUSE'
                                          ? 'bg-teal-50 text-teal-700'
                                          : 'bg-blue-50 text-blue-700'
                                      }`}
                                    >
                                      {ws.type === 'HOUSE' ? (
                                        <Home className="w-4 h-4" />
                                      ) : (
                                        <Building2 className="w-4 h-4" />
                                      )}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="text-sm font-semibold truncate">
                                        {ws.name}
                                      </div>
                                      <div className="text-[11px] text-slate-400 truncate">
                                        {ws.type === 'HOUSE' ? 'Casa' : 'Empresa'} •{' '}
                                        {myRole ? ROLE_LABELS[myRole] : ''}
                                      </div>
                                    </div>
                                  </div>
                                  {selected && (
                                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {!isRestrictedRole && (
                            <div className="mt-2 pt-2 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() => {
                                  setWsDropdownOpen(false);
                                  setWsModalOpen(true);
                                }}
                                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Criar Novo Ambiente
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                      <ShieldCheck className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        Administração Global Uny
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Gestão de contas e planos • Dados financeiros privados bloqueados
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Controls: Theme Toggle + Month Switcher + Mobile Add */}
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={toggleActiveTheme}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition shadow-2xs"
                  title={
                    activeTheme === 'dark'
                      ? 'Mudar ambiente para tema Claro'
                      : 'Mudar ambiente para tema Escuro'
                  }
                >
                  {activeTheme === 'dark' ? (
                    <>
                      <Sun className="w-4 h-4 text-amber-400" />
                      <span className="hidden sm:inline">Claro</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-4 h-4 text-indigo-600" />
                      <span className="hidden sm:inline">Escuro</span>
                    </>
                  )}
                </button>

                {activeWorkspace && effectiveRole !== 'SUPER_ADMIN' && (
                  <div className="flex items-center bg-slate-100 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedMonth(addMonthsToKey(state.selectedMonth, -1))
                      }
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 transition"
                      aria-label="Mês anterior"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="px-2 sm:px-3 text-xs sm:text-sm font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                      {formatMonthLabel(state.selectedMonth)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedMonth(addMonthsToKey(state.selectedMonth, 1))
                      }
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 transition"
                      aria-label="Próximo mês"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {!isRestrictedRole && activeWorkspace && (
                  <button
                    type="button"
                    onClick={onOpenNewTransaction}
                    className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span className="hidden sm:inline">Novo</span>
                  </button>
                )}
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10">
            {storageMode === 'SUPABASE' && cloudSchemaMissing && (
              <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-amber-900">
                  <strong>Falta criar as tabelas no Supabase:</strong> abra o SQL Editor do projeto e execute o arquivo{' '}
                  <code className="font-mono font-bold">supabase/schema.sql</code> para ativar a persistência em nuvem.
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href="https://supabase.com/dashboard/project/afoxfonyszwikqxwpygw/sql/new"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition"
                  >
                    Abrir SQL Editor
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void refreshCloudData()}
                    className="px-3 py-1.5 rounded-xl border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition"
                  >
                    Recarregar
                  </button>
                </div>
              </div>
            )}
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-900/50 backdrop-blur-[1px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 h-full bg-white p-5 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <UnyLogo size="sm" onDark={activeTheme === 'dark'} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="text-xs">
                <div className="font-semibold text-slate-900">{currentUser?.name}</div>
                <div className="text-slate-400">{currentUser?.email}</div>
                <div className="mt-1 inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                  {ROLE_LABELS[effectiveRole]}
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair (Logout)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      {!isRestrictedRole && activeWorkspace && (
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-5 gap-1">
          {[
            { id: 'dashboard' as NavSection, label: 'Início', icon: LayoutDashboard },
            { id: 'transactions' as NavSection, label: 'Extrato', icon: ArrowLeftRight },
            { id: 'cards' as NavSection, label: 'Cartões', icon: CreditCard },
            { id: 'debts' as NavSection, label: 'Dívidas', icon: ShieldAlert },
            { id: 'settings' as NavSection, label: 'Conta', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold transition ${
                  active ? 'text-slate-900 bg-slate-100' : 'text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      )}

      <WorkspaceModal open={wsModalOpen} onClose={() => setWsModalOpen(false)} />
    </div>
  );
};
