import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Cloud,
  Database,
  Home,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';
import { UnyLogo } from '../components/UnyLogo';
import { isSupabaseConfigured } from '../lib/supabase';

export const AuthPage: React.FC = () => {
  const {
    authStep,
    pendingUser,
    activeTheme,
    storageMode,
    setStorageMode,
    toggleActiveTheme,
    startLogin,
    registerAccount,
    verifyTwoFactor,
    logout,
  } = useUny();

  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [submitting, setSubmitting] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  const [error, setError] = useState<string | null>(null);

  const [otp, setOtp] = useState<string[]>(['', '', '', '', '', '']);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      const res = await startLogin(email, password);
      if (!res.ok) {
        setError(res.error ?? 'Erro ao autenticar.');
      } else {
        setOtp(['', '', '', '', '', '']);
        setTimeout(() => otpRefs.current[0]?.focus(), 80);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    if (regPassword !== regConfirm) {
      setError('A senha e a confirmação de senha não conferem.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await registerAccount({
        name: regName,
        email: regEmail,
        password: regPassword,
      });
      if (!res.ok) {
        setError(res.error ?? 'Não foi possível criar a conta.');
      } else if (res.needsEmailConfirmation) {
        setInfoMessage(
          'Conta criada no Supabase! Verifique seu e-mail para confirmar o cadastro e depois faça login.'
        );
        setMode('LOGIN');
        setEmail(regEmail);
      } else {
        setOtp(['', '', '', '', '', '']);
        setTimeout(() => otpRefs.current[0]?.focus(), 80);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    setError(null);
    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length > 0) {
      e.preventDefault();
      const next = ['', '', '', '', '', ''];
      for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
      setOtp(next);
      otpRefs.current[Math.min(pasted.length, 5)]?.focus();
    }
  };

  const handleVerify2FA = (e: React.FormEvent) => {
    e.preventDefault();
    const code = otp.join('');
    const res = verifyTwoFactor(code);
    if (!res.ok) {
      setError(res.error ?? 'Código inválido.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand / Value Panel */}
      <div className="lg:w-[46%] bg-slate-900 text-white p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-teal-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-3">
            <UnyLogo size="lg" onDark />
            <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 text-teal-300">
              Multi-Ambiente
            </span>
          </div>

          <h1 className="mt-10 text-3xl lg:text-4xl font-display font-bold leading-tight tracking-tight">
            Sua vida financeira organizada, sem misturar as coisas.
          </h1>
          <p className="mt-4 text-slate-300 text-sm lg:text-base leading-relaxed max-w-md">
            Controle receitas, parcelas futuras, cartões, terceiros, dívidas com planejamento de quitação, metas e investimentos — protegido por 2FA e RBAC real por ambiente.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-lg">
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
              <div className="w-8 h-8 rounded-lg bg-teal-500/20 text-teal-300 flex items-center justify-center mb-2.5">
                <Home className="w-4 h-4" />
              </div>
              <p className="text-sm font-semibold">Ambientes Casa</p>
              <p className="text-xs text-slate-400 mt-1">
                Orçamento do casal, Casa da Mãe e mesada educativa para dependentes.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
              <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-300 flex items-center justify-center mb-2.5">
                <Building2 className="w-4 h-4" />
              </div>
              <p className="text-sm font-semibold">Ambientes Empresa</p>
              <p className="text-xs text-slate-400 mt-1">
                Fluxo de caixa PJ e reembolsos de funcionários com permissões RBAC.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-10 pt-6 border-t border-white/10 flex flex-wrap items-center gap-4 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Autenticação Real + 2FA (TOTP)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-teal-400" />
            RBAC aplicado automaticamente no login
          </span>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 relative">
        <button
          type="button"
          onClick={toggleActiveTheme}
          className="absolute top-5 right-5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold transition shadow-2xs"
          title="Alternar tema claro/escuro"
        >
          {activeTheme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              Claro
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-indigo-600" />
              Escuro
            </>
          )}
        </button>
        <div className="w-full max-w-md">
          {authStep === 'LOGIN' ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-7 sm:p-8">
              {/* Storage Mode Switcher: Supabase Cloud vs Demo Local */}
              {isSupabaseConfigured && (
                <div className="mb-4 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                    {storageMode === 'SUPABASE' ? (
                      <>
                        <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                        Supabase (Nuvem)
                      </>
                    ) : (
                      <>
                        <Database className="w-3.5 h-3.5 text-amber-600" />
                        Demo Local
                      </>
                    )}
                  </span>
                  <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setStorageMode('SUPABASE');
                        setError(null);
                        setInfoMessage(null);
                      }}
                      className={`px-2.5 py-1 rounded-md transition ${
                        storageMode === 'SUPABASE'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Supabase
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStorageMode('LOCAL');
                        setError(null);
                        setInfoMessage(null);
                      }}
                      className={`px-2.5 py-1 rounded-md transition ${
                        storageMode === 'LOCAL'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Demo Local
                    </button>
                  </div>
                </div>
              )}

              {infoMessage && (
                <div className="mb-4 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
                  {infoMessage}
                </div>
              )}

              {/* Mode Switcher Tabs: Login / Criar Nova Conta */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('LOGIN');
                    setError(null);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    mode === 'LOGIN'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('REGISTER');
                    setError(null);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    mode === 'REGISTER'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Criar Nova Conta
                </button>
              </div>

              {mode === 'LOGIN' ? (
                <>
                  <div className="mb-5">
                    <h2 className="text-2xl font-display font-bold text-slate-900">
                      Acessar sua conta
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      Informe seu e-mail e senha para carregar seus ambientes vinculados.
                    </p>
                  </div>

                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">
                        E-mail
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="seu@email.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">
                        Senha
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="password"
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Digite sua senha"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                        />
                      </div>
                    </div>

                    {error && (
                      <div className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-60 transition shadow-sm"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          Continuar para 2FA
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Seed accounts clickable quick-fill for local demo testing */}
                  {storageMode === 'LOCAL' ? (
                    <div className="mt-6 pt-5 border-t border-slate-100">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Perfis de Teste (clique para preencher • senha: 123456)
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-600">
                        {[
                          {
                            email: 'fernando@uny.app',
                            badge: 'Admin • Super Admin',
                            badgeClass: 'text-slate-600',
                          },
                          {
                            email: 'larissa@uny.app',
                            badge: 'Admin (2 Casas)',
                            badgeClass: 'text-teal-700',
                          },
                          {
                            email: 'lucas@uny.app',
                            badge: 'Criança / Dependente',
                            badgeClass: 'text-amber-700',
                          },
                          {
                            email: 'camila@ragnatela.com',
                            badge: 'Funcionário PJ',
                            badgeClass: 'text-blue-700',
                          },
                          {
                            email: 'maria@uny.app',
                            badge: 'Membro da Casa',
                            badgeClass: 'text-emerald-700',
                          },
                        ].map((acct) => {
                          const isSelected = email.trim().toLowerCase() === acct.email;
                          return (
                            <button
                              key={acct.email}
                              type="button"
                              onClick={() => {
                                setEmail(acct.email);
                                setPassword('123456');
                                setError(null);
                              }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition cursor-pointer ${
                                isSelected
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-slate-50 border-slate-100 hover:bg-slate-100 hover:border-slate-200 text-slate-700'
                              }`}
                            >
                              <span className="font-mono text-[11px]">{acct.email}</span>
                              <span
                                className={`text-[10px] font-semibold ${
                                  isSelected ? 'text-teal-300' : acct.badgeClass
                                }`}
                              >
                                {acct.badge}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
                      <span>Primeiro acesso no Supabase?</span>
                      <button
                        type="button"
                        onClick={() => setMode('REGISTER')}
                        className="font-semibold text-emerald-600 hover:underline"
                      >
                        Criar conta na nuvem →
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="mb-5">
                    <h2 className="text-2xl font-display font-bold text-slate-900">
                      Criar nova conta
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      Cadastre-se no Uny para iniciar seu próprio ambiente financeiro.
                    </p>
                  </div>

                  <form onSubmit={handleRegisterSubmit} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">
                        Nome Completo
                      </label>
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Seu nome"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">
                        E-mail
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="voce@email.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                          Senha
                        </label>
                        <input
                          type="password"
                          required
                          minLength={4}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Mín. 4 caracteres"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                          Confirmar Senha
                        </label>
                        <input
                          type="password"
                          required
                          minLength={4}
                          value={regConfirm}
                          onChange={(e) => setRegConfirm(e.target.value)}
                          placeholder="Repita a senha"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                        />
                      </div>
                    </div>

                    {error && (
                      <div className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition shadow-sm"
                    >
                      <UserPlus className="w-4 h-4" />
                      Criar Conta e Configurar 2FA
                    </button>
                  </form>
                </>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-7 sm:p-8">
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar ao login
              </button>

              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                <KeyRound className="w-6 h-6" />
              </div>

              <h2 className="text-2xl font-display font-bold text-slate-900">
                Verificação em 2 Etapas
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Digite o código de 6 dígitos gerado pelo App Authenticator para{' '}
                <strong className="text-slate-800">{pendingUser?.name}</strong>.
              </p>

              <div className="mt-4 flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-medium">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                Modo Demo: digite qualquer código de 6 dígitos para validar
              </div>

              <form onSubmit={handleVerify2FA} className="mt-6 space-y-5">
                <div className="grid grid-cols-6 gap-2">
                  {otp.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      aria-label={`Dígito ${idx + 1} do código 2FA`}
                      className="w-full h-13 text-center text-xl font-bold tabular-nums rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition"
                    />
                  ))}
                </div>

                {error && (
                  <div className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition shadow-sm"
                >
                  <UserCheck className="w-4 h-4" />
                  Validar 2FA e Entrar
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
