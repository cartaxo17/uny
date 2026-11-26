import React, { useState } from 'react';
import {
  Bot,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Lock,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Unlink,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';

export const TelegramSimulatorPage: React.FC = () => {
  const {
    currentUser,
    activeWorkspace,
    workspaceTelegramMessages,
    telegramAwaitingPassword,
    telegramConsultationUnlocked,
    sendTelegramBotCommand,
    simulateTelegramReceiptOcr,
    regenerateTelegramCode,
    toggleTelegramLink,
  } = useUny();

  const [input, setInput] = useState('');
  const [copied, setCopied] = useState(false);

  if (!activeWorkspace || !currentUser) return null;

  const pairCommand = `/vincular ${currentUser.telegramPairCode}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(pairCommand).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendTelegramBotCommand(input);
    setInput('');
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Bot Telegram (@UnyFinanceBot)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pareamento da conta, lançamentos por texto, OCR de cupom fiscal, troca de ambiente e consulta protegida por senha
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full ${
            currentUser.telegramLinked
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-amber-50 text-amber-700 border border-amber-200'
          }`}
        >
          {currentUser.telegramLinked ? (
            <>
              <Link2 className="w-3.5 h-3.5" />
              Pareado ({currentUser.telegramHandle})
            </>
          ) : (
            <>
              <Unlink className="w-3.5 h-3.5" />
              Não vinculado
            </>
          )}
        </span>
      </div>

      {/* Pairing & Security Rules Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-sky-700">
              Código de Vinculação de {currentUser.name}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Envie no chat abaixo ou no Telegram oficial para vincular sua conta.
            </p>
            <div className="mt-2.5 inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2">
              <code className="font-mono text-sm font-bold text-slate-900">{pairCommand}</code>
              <button
                type="button"
                onClick={handleCopy}
                className="text-sky-600 hover:text-sky-800"
                title="Copiar comando"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={regenerateTelegramCode}
                className="text-slate-400 hover:text-slate-800"
                title="Gerar novo código"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => toggleTelegramLink()}
            className={`px-4 py-2 rounded-xl text-xs font-semibold shrink-0 transition ${
              currentUser.telegramLinked
                ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                : 'bg-sky-600 text-white hover:bg-sky-700'
            }`}
          >
            {currentUser.telegramLinked ? 'Desvincular Conta' : 'Vincular Agora'}
          </button>
        </div>

        <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-col justify-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
            <ShieldAlert className="w-4 h-4" />
            Política de Segurança do Chat
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            • Consultas (<code className="text-sky-300">/resumo</code>) pedem apenas sua <strong>senha</strong> (sem 2FA).<br />
            • <strong>Edição e exclusão</strong> são bloqueadas no chat (permitidas apenas no Web App com 2FA).
          </p>
        </div>
      </div>

      {/* Telegram Chat Window */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[540px]">
        {/* Telegram Header */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-sky-500 text-white flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold flex items-center gap-1.5">
                @UnyFinanceBot
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
              </div>
              <div className="text-[11px] text-slate-400">
                Ambiente ativo: <strong className="text-white">{activeWorkspace.name}</strong>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {telegramConsultationUnlocked && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300">
                <Lock className="w-3 h-3" />
                Consulta liberada
              </span>
            )}
            <button
              type="button"
              onClick={simulateTelegramReceiptOcr}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition"
            >
              <Camera className="w-3.5 h-3.5" />
              Simular Foto Cupom (OCR)
            </button>
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50">
          {workspaceTelegramMessages.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400">
              Envie um gasto, uma foto de cupom fiscal ou um comando abaixo para testar o bot.
            </div>
          ) : (
            workspaceTelegramMessages.map((msg) => {
              const isUser = msg.sender === 'USER';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs whitespace-pre-line ${
                      isUser
                        ? 'bg-slate-900 text-white rounded-br-md'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md'
                    }`}
                  >
                    {msg.isReceiptOcr && (
                      <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold bg-white/15 px-2.5 py-1 rounded-lg text-sky-200">
                        <Camera className="w-3.5 h-3.5" />
                        Cupom Fiscal OCR anexado
                      </div>
                    )}
                    <div>{msg.text}</div>
                    <div className="text-[10px] mt-1 text-right text-slate-400">
                      {msg.timestamp}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Quick Command Chips */}
        <div className="px-4 py-2.5 bg-white border-t border-slate-100 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 mr-1">
            <Sparkles className="w-3 h-3 text-sky-500" />
            Atalhos:
          </span>
          {!currentUser.telegramLinked && (
            <button
              type="button"
              onClick={() => sendTelegramBotCommand(pairCommand)}
              className="text-xs font-medium px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 transition"
            >
              {pairCommand}
            </button>
          )}
          {[
            '15,00 salgado padaria nubank',
            '/ambiente',
            '/resumo',
            'excluir ultimo gasto',
          ].map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => sendTelegramBotCommand(cmd)}
              className="text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
            >
              {cmd}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={handleSend}
          className="p-3.5 bg-white border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type={telegramAwaitingPassword ? 'password' : 'text'}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              telegramAwaitingPassword
                ? 'Digite sua senha da conta Uny para liberar a consulta...'
                : 'Ex: "15,00 salgado padaria nubank", "/ambiente", "/resumo"...'
            }
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 transition"
          >
            <Send className="w-4 h-4" />
            Enviar
          </button>
        </form>
      </div>
    </div>
  );
};
