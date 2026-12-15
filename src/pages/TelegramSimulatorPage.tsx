import React, { useState } from 'react';
import {
  Bot,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Lock,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Terminal,
  Unlink,
} from 'lucide-react';
import { useUny } from '../context/UnyContext';

const WEBHOOK_URL = `${import.meta.env.VITE_SUPABASE_URL || 'https://afoxfonyszwikqxwpygw.supabase.co'}/functions/v1/telegram-webhook`;

export const TelegramSimulatorPage: React.FC = () => {
  const {
    currentUser,
    activeWorkspace,
    workspaceTelegramMessages,
    telegramAwaitingPassword,
    telegramConsultationUnlocked,
    cloudSyncing,
    refreshCloudData,
    sendTelegramBotCommand,
    simulateTelegramReceiptOcr,
    regenerateTelegramCode,
    toggleTelegramLink,
  } = useUny();

  const [tab, setTab] = useState<'setup' | 'chat'>('setup');
  const [input, setInput] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [webhookSecretDraft, setWebhookSecretDraft] = useState('uny_tg_secret_2026');

  if (!activeWorkspace || !currentUser) return null;

  const pairCommand = `/vincular ${currentUser.telegramPairCode}`;

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendTelegramBotCommand(input);
    setInput('');
  };

  const deploySnippet = `npx supabase login
npx supabase link afoxfonyszwikqxwpygw
npx supabase secrets set TELEGRAM_BOT_TOKEN="SEU_TOKEN_BOTFATHER"
npx supabase secrets set TELEGRAM_WEBHOOK_SECRET="${webhookSecretDraft}"
npx supabase functions deploy telegram-webhook --no-verify-jwt`;

  const setWebhookSnippet = `curl.exe -X POST "https://api.telegram.org/botSEU_TOKEN_BOTFATHER/setWebhook" -H "Content-Type: application/json" -d "{\\"url\\":\\"${WEBHOOK_URL}\\",\\"secret_token\\":\\"${webhookSecretDraft}\\"}"`;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Integração Bot Telegram (@UnyFinanceBot)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Webhook real em Supabase Edge Functions + sincronização em tempo real (Realtime) para{' '}
            <strong className="text-slate-800">{activeWorkspace.name}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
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
          <button
            type="button"
            onClick={() => void refreshCloudData()}
            disabled={cloudSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
            Sincronizar
          </button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 gap-1">
        <button
          type="button"
          onClick={() => setTab('setup')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
            tab === 'setup' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Radio className="w-4 h-4" />
          Integração Real (BotFather + Webhook)
        </button>
        <button
          type="button"
          onClick={() => setTab('chat')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
            tab === 'chat' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Bot className="w-4 h-4" />
          Chat Ao Vivo & Simulador ({workspaceTelegramMessages.length})
        </button>
      </div>

      {/* Pairing Code + Security Policy */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-sky-700">
              Código de Uso Único de {currentUser.name}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Envie no seu bot do Telegram para vincular seu <code className="font-mono">chat_id</code> à sua conta Uny.
            </p>
            <div className="mt-2.5 inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2">
              <code className="font-mono text-sm font-bold text-slate-900">{pairCommand}</code>
              <button
                type="button"
                onClick={() => copyText(pairCommand, 'pair')}
                className="text-sky-600 hover:text-sky-800"
                title="Copiar comando"
              >
                {copiedKey === 'pair' ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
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
            {currentUser.telegramLinked ? 'Desvincular Conta' : 'Marcar como Vinculado'}
          </button>
        </div>

        <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-col justify-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
            <ShieldAlert className="w-4 h-4" />
            Segurança Zero Trust do Webhook
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            • Validação obrigatória de <code className="text-sky-300">X-Telegram-Bot-Api-Secret-Token</code>.<br />
            • Consultas (<code className="text-sky-300">/resumo</code>) pedem <code className="text-sky-300">/senha</code> (apagada na hora).<br />
            • Edições e exclusões são bloqueadas no chat.
          </p>
        </div>
      </div>

      {tab === 'setup' ? (
        <div className="space-y-4">
          {/* Endpoint URL Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-sky-600" />
                  Configuração do Webhook Real (Supabase Edge Function)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  A Edge Function já está pronta em <code className="font-mono">supabase/functions/telegram-webhook/index.ts</code>.
                </p>
              </div>
              <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                Realtime Ativo
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                URL do Webhook no Supabase
              </label>
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                <code className="text-xs font-mono text-slate-800 truncate flex-1">
                  {WEBHOOK_URL}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(WEBHOOK_URL, 'url')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold"
                >
                  {copiedKey === 'url' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  Copiar
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Segredo do Webhook (<code className="font-mono">TELEGRAM_WEBHOOK_SECRET</code>)
              </label>
              <input
                type="text"
                value={webhookSecretDraft}
                onChange={(e) => setWebhookSecretDraft(e.target.value)}
                className="w-full sm:max-w-md px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono"
              />
            </div>

            {/* Step 1: Deploy */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  1. Definir segredos e publicar a Edge Function (PowerShell)
                </span>
                <button
                  type="button"
                  onClick={() => copyText(deploySnippet, 'deploy')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-800"
                >
                  {copiedKey === 'deploy' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'deploy' ? 'Copiado!' : 'Copiar comandos'}
                </button>
              </div>
              <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                {deploySnippet}
              </pre>
            </div>

            {/* Step 2: Register Webhook */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  2. Registrar o Webhook na API oficial do Telegram
                </span>
                <button
                  type="button"
                  onClick={() => copyText(setWebhookSnippet, 'webhook')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-800"
                >
                  {copiedKey === 'webhook' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'webhook' ? 'Copiado!' : 'Copiar curl'}
                </button>
              </div>
              <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                {setWebhookSnippet}
              </pre>
            </div>

            <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">
              <strong>OCR Real de Cupom Fiscal (Opcional):</strong> para extrair valor e estabelecimento automaticamente de fotos enviadas ao bot, adicione também o segredo{' '}
              <code className="font-mono font-bold">GEMINI_API_KEY</code> via{' '}
              <code className="font-mono">npx supabase secrets set GEMINI_API_KEY="..."</code>.
            </div>
          </div>
        </div>
      ) : (
        /* LIVE CHAT & SIMULATOR WINDOW */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[540px]">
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

          <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50">
            {workspaceTelegramMessages.length === 0 ? (
              <div className="text-center py-12 text-xs text-slate-400">
                Envie um gasto, foto de cupom fiscal ou comando abaixo (ou envie direto pelo Telegram no celular para aparecer aqui em tempo real).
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
      )}
    </div>
  );
};
