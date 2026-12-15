// =============================================================================
// UNY FINANCE — SUPABASE EDGE FUNCTION: TELEGRAM BOT WEBHOOK
// Runtime: Deno (Supabase Edge Functions)
// Endpoint: https://<project-ref>.supabase.co/functions/v1/telegram-webhook
//
// Required Supabase Secrets (NEVER put these in client .env):
//   TELEGRAM_BOT_TOKEN       — Token from @BotFather
//   TELEGRAM_WEBHOOK_SECRET  — Random secret sent in X-Telegram-Bot-Api-Secret-Token
//   SUPABASE_URL             — Auto-injected by Supabase Edge Functions
//   SUPABASE_SERVICE_ROLE_KEY— Auto-injected by Supabase Edge Functions
//   SUPABASE_ANON_KEY        — Auto-injected by Supabase Edge Functions (used for /senha check)
// Optional Secret:
//   GEMINI_API_KEY           — Enables real AI OCR extraction on receipt photos!
// =============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

interface TelegramPhotoSize {
  file_id: string;
  width: number;
  height: number;
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    caption?: string;
    photo?: TelegramPhotoSize[];
    chat: { id: number; type: string };
    from?: { id: number; username?: string; first_name?: string };
  };
}

const BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';
const WEBHOOK_SECRET = Deno.env.get('TELEGRAM_WEBHOOK_SECRET') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY') ?? '';

const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

function addMonthsIso(isoDate: string, offset: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const idx = (m - 1) + offset;
  const ny = y + Math.floor(idx / 12);
  const nm = ((idx % 12) + 12) % 12;
  const maxDay = new Date(ny, nm + 1, 0).getDate();
  const day = Math.min(d, maxDay);
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function generateNextPairCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'UNY-';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function sendTelegramMessage(chatId: number, text: string): Promise<void> {
  if (!BOT_TOKEN) return;
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
    }),
  });
}

async function deleteTelegramMessage(chatId: number, messageId: number): Promise<void> {
  if (!BOT_TOKEN) return;
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/deleteMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId }),
  }).catch(() => {});
}

async function extractReceiptWithGemini(fileId: string): Promise<{
  merchant: string;
  amount: number;
  category: string;
} | null> {
  if (!BOT_TOKEN || !GEMINI_API_KEY) return null;
  try {
    const fileRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${encodeURIComponent(fileId)}`
    );
    const fileJson = await fileRes.json();
    const filePath = fileJson?.result?.file_path;
    if (!filePath) return null;

    const imgRes = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`);
    const bytes = new Uint8Array(await imgRes.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const base64 = btoa(binary);

    const gemRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: 'Extract the merchant name, total amount in BRL (number only), and category (one of: Supermercado, Alimentação, Lazer & Lanches, Saúde, Transporte, Outros) from this Brazilian receipt. Return strictly JSON: {"merchant":"...","amount":123.45,"category":"..."}',
                },
                { inline_data: { mime_type: 'image/jpeg', data: base64 } },
              ],
            },
          ],
        }),
      }
    );
    const gemJson = await gemRes.json();
    const rawText: string =
      gemJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]);
    if (typeof parsed.amount === 'number' && parsed.amount > 0) {
      return {
        merchant: String(parsed.merchant || 'Cupom Fiscal').slice(0, 80),
        amount: Math.round(parsed.amount * 100) / 100,
        category: String(parsed.category || 'Outros').slice(0, 50),
      };
    }
  } catch {
    // Fallback to caption parsing
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'GET') {
    return new Response(JSON.stringify({ ok: true, service: 'uny-telegram-webhook' }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  // Zero Trust: enforce Telegram Webhook Secret Token header when configured
  if (WEBHOOK_SECRET) {
    const incomingSecret = req.headers.get('x-telegram-bot-api-secret-token') ?? '';
    if (incomingSecret !== WEBHOOK_SECRET) {
      return new Response('Unauthorized', { status: 401 });
    }
  }

  let update: TelegramUpdate;
  try {
    update = (await req.json()) as TelegramUpdate;
  } catch {
    return new Response('Bad Request', { status: 400 });
  }

  const msg = update.message;
  if (!msg || !msg.chat?.id) {
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }

  const chatId = msg.chat.id;
  const rawText = (msg.text ?? msg.caption ?? '').trim();
  const lower = rawText.toLowerCase();
  const hasPhoto = Array.isArray(msg.photo) && msg.photo.length > 0;

  // Idempotency check
  const { data: dup } = await supabaseAdmin
    .from('telegram_messages')
    .select('id')
    .eq('telegram_update_id', update.update_id)
    .maybeSingle();
  if (dup) {
    return new Response(JSON.stringify({ ok: true, deduplicated: true }), { status: 200 });
  }

  // 1. Handle /start
  if (lower === '/start') {
    await sendTelegramMessage(
      chatId,
      '👋 <b>Bem-vindo ao Uny Finance Bot!</b>\n\n' +
        'Para conectar sua conta:\n' +
        '1. Abra o Uny Web → <b>Bot Telegram</b>\n' +
        '2. Copie seu código e envie aqui: <code>/vincular UNY-XXXX</code>\n\n' +
        'Depois você pode lançar despesas (ex: <code>15,00 salgado padaria nubank</code>), enviar foto de cupom fiscal, trocar de ambiente (<code>/ambiente</code>) ou consultar resumo (<code>/resumo</code>).'
    );
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }

  // 2. Handle /vincular UNY-XXXX
  if (lower.startsWith('/vincular')) {
    const match = rawText.match(/UNY-[A-Z0-9]{4}/i);
    if (!match) {
      await sendTelegramMessage(
        chatId,
        '⚠️ Formato inválido. Envie: <code>/vincular UNY-XXXX</code> (copie o código no painel Web do Uny).'
      );
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    const code = match[0].toUpperCase();
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, name, telegram_pair_code_expires_at')
      .eq('telegram_pair_code', code)
      .maybeSingle();

    if (!profile) {
      await sendTelegramMessage(
        chatId,
        '❌ Código não encontrado ou já utilizado. Gere um novo código em <b>Uny Web → Bot Telegram</b>.'
      );
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    // Find first operational workspace for this user
    const { data: memberships } = await supabaseAdmin
      .from('workspace_members')
      .select('workspace_id, role, workspaces(name)')
      .eq('user_id', profile.id)
      .in('role', ['ADMIN', 'HOUSE_MEMBER']);

    const firstWs = memberships?.[0];
    const handle = msg.from?.username
      ? `@${msg.from.username}`
      : msg.from?.first_name ?? `tg_${chatId}`;

    await supabaseAdmin
      .from('profiles')
      .update({
        telegram_chat_id: chatId,
        telegram_linked: true,
        telegram_handle: handle,
        telegram_active_workspace_id: firstWs?.workspace_id ?? null,
        telegram_pair_code: generateNextPairCode(), // Single-use rotation
      })
      .eq('id', profile.id);

    await supabaseAdmin.from('audit_logs').insert({
      workspace_id: firstWs?.workspace_id ?? null,
      actor_user_id: profile.id,
      actor_name: profile.name,
      action: 'TELEGRAM_LINKED',
      resource_type: 'profiles',
      resource_id: profile.id,
      severity: 'INFO',
      metadata: { handle, chat_id: chatId },
    });

    const wsName =
      (firstWs?.workspaces as unknown as { name?: string } | null)?.name ?? 'seu ambiente';

    await sendTelegramMessage(
      chatId,
      `✅ <b>Conta vinculada com sucesso, ${profile.name}!</b>\n` +
        `Ambiente ativo: <b>${wsName}</b>\n\n` +
        'Exemplos rápidos:\n' +
        '• <code>15,00 salgado padaria nubank</code>\n' +
        '• <code>parcela 600 3x farmacia santander</code>\n' +
        '• <code>recebi 1500 freela pix</code>\n' +
        '• <code>/ambiente</code> • <code>/resumo</code>'
    );
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }

  // Lookup linked user by chat_id
  const { data: userProfile } = await supabaseAdmin
    .from('profiles')
    .select(
      'id, name, email, telegram_active_workspace_id, telegram_consult_unlocked_until'
    )
    .eq('telegram_chat_id', chatId)
    .eq('telegram_linked', true)
    .maybeSingle();

  if (!userProfile) {
    await sendTelegramMessage(
      chatId,
      '🔒 Seu Telegram ainda não está vinculado a uma conta Uny.\nAcesse o Uny Web → <b>Bot Telegram</b> e envie <code>/vincular UNY-XXXX</code>.'
    );
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }

  // Load workspaces where user has operator permissions (ADMIN or HOUSE_MEMBER)
  const { data: opMemberships } = await supabaseAdmin
    .from('workspace_members')
    .select('workspace_id, role, workspaces(id, name, type)')
    .eq('user_id', userProfile.id)
    .in('role', ['ADMIN', 'HOUSE_MEMBER']);

  const workspaces = (opMemberships ?? [])
    .map((m) => m.workspaces as unknown as { id: string; name: string; type: string } | null)
    .filter((w): w is { id: string; name: string; type: string } => Boolean(w));

  if (workspaces.length === 0) {
    await sendTelegramMessage(
      chatId,
      '⚠️ Você ainda não possui nenhum ambiente (Casa ou Empresa) com permissão operacional. Crie um no painel Web do Uny.'
    );
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }

  const activeWs =
    workspaces.find((w) => w.id === userProfile.telegram_active_workspace_id) ?? workspaces[0];

  const logChatPair = async (
    userBody: string,
    botBody: string,
    linkedTxId?: string,
    isOcr = false
  ) => {
    await supabaseAdmin.from('telegram_messages').insert([
      {
        workspace_id: activeWs.id,
        user_id: userProfile.id,
        sender: 'USER',
        body: userBody,
        is_receipt_ocr: isOcr,
        telegram_update_id: update.update_id,
      },
      {
        workspace_id: activeWs.id,
        user_id: userProfile.id,
        sender: 'BOT',
        body: botBody,
        linked_transaction_id: linkedTxId ?? null,
      },
    ]);
  };

  // 3. Security Policy: Block edits & deletions via Telegram
  if (/(editar|alterar|apagar|excluir|deletar|remover|estornar|\b\/editar\b|\b\/excluir\b)/i.test(lower)) {
    const reply =
      '🛡️ <b>Ação bloqueada por segurança!</b>\n' +
      'Edições e exclusões não são permitidas pelo Telegram. Utilize o painel Web do Uny (protegido por 2FA).';
    await supabaseAdmin.from('audit_logs').insert({
      workspace_id: activeWs.id,
      actor_user_id: userProfile.id,
      actor_name: userProfile.name,
      action: 'TELEGRAM_BLOCKED_MUTATION',
      resource_type: 'telegram',
      severity: 'WARNING',
      metadata: { command: rawText.slice(0, 60) },
    });
    await logChatPair(rawText, reply);
    await sendTelegramMessage(chatId, reply);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }

  // 4. Switch Workspace (/ambiente)
  if (lower.startsWith('/ambiente')) {
    const arg = rawText.replace(/^\/ambiente/i, '').trim().toLowerCase();
    if (!arg) {
      const list = workspaces
        .map(
          (w, i) =>
            `${i + 1}. <b>${w.name}</b> (${w.type === 'HOUSE' ? 'Casa' : 'Empresa'})${w.id === activeWs.id ? ' ✅' : ''}`
        )
        .join('\n');
      const reply = `🏠 <b>Seus ambientes disponíveis:</b>\n${list}\n\nPara trocar, envie: <code>/ambiente nome</code>`;
      await logChatPair(rawText, reply);
      await sendTelegramMessage(chatId, reply);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    const found = workspaces.find((w) => w.name.toLowerCase().includes(arg));
    if (!found) {
      const reply = `⚠️ Nenhum ambiente encontrado com "${arg}". Envie <code>/ambiente</code> para listar.`;
      await logChatPair(rawText, reply);
      await sendTelegramMessage(chatId, reply);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    await supabaseAdmin
      .from('profiles')
      .update({ telegram_active_workspace_id: found.id })
      .eq('id', userProfile.id);

    const reply = `✅ Ambiente ativo alterado para <b>${found.name}</b>! Os próximos lançamentos irão para lá.`;
    await logChatPair(rawText, reply);
    await sendTelegramMessage(chatId, reply);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }

  // 5. Password Verification for Consultation (/senha <password>, no 2FA required)
  if (lower.startsWith('/senha')) {
    const candidate = rawText.replace(/^\/senha/i, '').trim();
    // Immediately delete password message from Telegram chat for privacy
    await deleteTelegramMessage(chatId, msg.message_id);

    if (!candidate) {
      await sendTelegramMessage(chatId, '🔐 Use: <code>/senha sua_senha_uny</code> (a mensagem será apagada automaticamente).');
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    const authCheck = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: ANON_KEY,
      },
      body: JSON.stringify({ email: userProfile.email, password: candidate }),
    });

    if (!authCheck.ok) {
      await sendTelegramMessage(chatId, '❌ Senha incorreta. Tente novamente com <code>/senha sua_senha</code>.');
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    const until = new Date(Date.now() + 15 * 60_000).toISOString();
    await supabaseAdmin
      .from('profiles')
      .update({ telegram_consult_unlocked_until: until })
      .eq('id', userProfile.id);

    const monthKey = new Date().toISOString().slice(0, 7);
    const { data: txs } = await supabaseAdmin
      .from('transactions')
      .select('amount, type, status')
      .eq('workspace_id', activeWs.id)
      .eq('month_key', monthKey);

    let realInc = 0, foreInc = 0, realExp = 0, foreExp = 0;
    for (const t of txs ?? []) {
      const val = Number(t.amount);
      if (t.type === 'INCOME') {
        foreInc += val;
        if (t.status === 'PAID') realInc += val;
      } else {
        foreExp += val;
        if (t.status === 'PAID') realExp += val;
      }
    }

    const reply =
      `🔓 <b>Consulta liberada por 15 min!</b>\n\n` +
      `📊 <b>Resumo ${activeWs.name} (${monthKey})</b>\n` +
      `• Receitas Realizadas: ${formatBRL(realInc)}\n` +
      `• Despesas Realizadas: ${formatBRL(realExp)}\n` +
      `• Saldo Realizado: <b>${formatBRL(realInc - realExp)}</b>\n` +
      `• Saldo Previsto: ${formatBRL(foreInc - foreExp)}`;
    await logChatPair('/senha ••••••', reply);
    await sendTelegramMessage(chatId, reply);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }

  // 6. Consultation (/resumo | /gastos | /saldo) — Password-protected
  if (lower.startsWith('/resumo') || lower.startsWith('/gastos') || lower.startsWith('/saldo')) {
    const unlockedUntil = userProfile.telegram_consult_unlocked_until
      ? new Date(userProfile.telegram_consult_unlocked_until).getTime()
      : 0;
    if (unlockedUntil <= Date.now()) {
      const reply =
        '🔐 <b>Consulta protegida por senha (sem 2FA).</b>\n' +
        'Envie <code>/senha sua_senha_uny</code> para liberar o resumo por 15 minutos (sua mensagem com a senha será apagada automaticamente).';
      await logChatPair(rawText, reply);
      await sendTelegramMessage(chatId, reply);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    const monthKey = new Date().toISOString().slice(0, 7);
    const { data: txs } = await supabaseAdmin
      .from('transactions')
      .select('amount, type, status')
      .eq('workspace_id', activeWs.id)
      .eq('month_key', monthKey);

    let realInc = 0, foreInc = 0, realExp = 0, foreExp = 0;
    for (const t of txs ?? []) {
      const val = Number(t.amount);
      if (t.type === 'INCOME') {
        foreInc += val;
        if (t.status === 'PAID') realInc += val;
      } else {
        foreExp += val;
        if (t.status === 'PAID') realExp += val;
      }
    }

    const reply =
      `📊 <b>Resumo ${activeWs.name} (${monthKey})</b>\n` +
      `• Receitas Realizadas: ${formatBRL(realInc)}\n` +
      `• Despesas Realizadas: ${formatBRL(realExp)}\n` +
      `• Saldo Realizado: <b>${formatBRL(realInc - realExp)}</b>\n` +
      `• Saldo Previsto: ${formatBRL(foreInc - foreExp)}`;
    await logChatPair(rawText, reply);
    await sendTelegramMessage(chatId, reply);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }

  // 7. Photo Receipt OCR
  if (hasPhoto) {
    const largestPhoto = msg.photo![msg.photo!.length - 1];
    const ocr = await extractReceiptWithGemini(largestPhoto.file_id);
    if (ocr) {
      const today = new Date().toISOString().slice(0, 10);
      const txId = crypto.randomUUID();
      await supabaseAdmin.from('transactions').insert({
        id: txId,
        workspace_id: activeWs.id,
        title: `${ocr.merchant} (Cupom OCR)`,
        amount: ocr.amount,
        type: 'EXPENSE',
        frequency: 'VARIABLE',
        category: ocr.category,
        date: today,
        month_key: today.slice(0, 7),
        status: 'PAID',
        payment_method: 'PIX',
        created_by_user_id: userProfile.id,
        notes: 'Extraído automaticamente via OCR de cupom fiscal no Telegram',
        source: 'TELEGRAM',
      });
      const reply =
        `📸 <b>Cupom fiscal lido via OCR e salvo em ${activeWs.name}!</b>\n` +
        `• Estabelecimento: ${ocr.merchant}\n` +
        `• Valor: <b>${formatBRL(ocr.amount)}</b>\n` +
        `• Categoria: ${ocr.category}`;
      await logChatPair(`[Foto Cupom OCR] ${ocr.merchant}`, reply, txId, true);
      await sendTelegramMessage(chatId, reply);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    } else if (!rawText) {
      const reply =
        '📸 Foto recebida! Para leitura automática sem legenda, configure o segredo <code>GEMINI_API_KEY</code> na Edge Function — ou envie a foto com legenda (ex: <code>89,50 mercado nubank</code>).';
      await logChatPair('[Foto recebida]', reply, undefined, true);
      await sendTelegramMessage(chatId, reply);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
  }

  // 8. Natural Language Transaction & Installment Parser
  const amountMatch = rawText.match(/(\d+(?:[.,]\d{1,2})?)/);
  if (!amountMatch) {
    const reply =
      'Não identifiquei um valor numérico. Exemplos:\n' +
      '• <code>15,00 salgado padaria nubank</code>\n' +
      '• <code>parcela 600 3x farmacia santander</code>\n' +
      '• <code>recebi 1500 freela pix</code>\n' +
      '• <code>/ambiente</code> • <code>/resumo</code>';
    await logChatPair(rawText, reply);
    await sendTelegramMessage(chatId, reply);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }

  const totalAmount = parseFloat(amountMatch[1].replace(',', '.'));
  const isIncome = /(recebi|ganhei|freela|salario|salário|venda|entrada|pix recebido)/i.test(lower);
  const instMatch = lower.match(/(\d{1,2})x\b/);
  const totalInstallments = isIncome ? 1 : Math.max(1, Math.min(36, instMatch ? parseInt(instMatch[1], 10) : 1));

  const { data: cards } = await supabaseAdmin
    .from('credit_cards')
    .select('id, name, bank')
    .eq('workspace_id', activeWs.id);

  const matchedCard = (cards ?? []).find(
    (c) => lower.includes(c.bank.toLowerCase()) || lower.includes(c.name.toLowerCase())
  );

  const paymentMethod = matchedCard
    ? 'CREDIT_CARD'
    : lower.includes('pix')
      ? 'PIX'
      : lower.includes('debito') || lower.includes('débito')
        ? 'DEBIT'
        : lower.includes('boleto')
          ? 'BOLETO'
          : totalInstallments > 1 && cards?.[0]
            ? 'CREDIT_CARD'
            : 'PIX';

  const cardId = paymentMethod === 'CREDIT_CARD' ? matchedCard?.id ?? cards?.[0]?.id ?? null : null;

  const cleanedTitle = rawText
    .replace(/(gastei|paguei|comprei|recebi|ganhei|parcela|parcelado|no|na|em|de|com|pix|nubank|neon|santander|credito|crédito|debito|débito|boleto)/gi, '')
    .replace(/\d{1,2}x\b/gi, '')
    .replace(/(\d+(?:[.,]\d{1,2})?)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const title = cleanedTitle
    ? cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1).slice(0, 100)
    : isIncome
      ? 'Receita via Telegram'
      : 'Despesa via Telegram';

  const category = isIncome
    ? 'Receita Extra'
    : /(mercado|supermercado|feira|padaria)/i.test(lower)
      ? 'Supermercado'
      : /(lanche|salgado|pizza|ifood|restaurante|cafe|café)/i.test(lower)
        ? 'Lazer & Lanches'
        : /(farmacia|farmácia|remedio|remédio)/i.test(lower)
          ? 'Saúde'
          : /(uber|gasolina|combustivel)/i.test(lower)
            ? 'Transporte'
            : 'Outros';

  const today = new Date().toISOString().slice(0, 10);
  const groupId = totalInstallments > 1 ? crypto.randomUUID() : null;
  const perInstallment = Math.round((totalAmount / totalInstallments) * 100) / 100;

  const rows = Array.from({ length: totalInstallments }, (_, i) => {
    const instDate = addMonthsIso(today, i);
    return {
      id: crypto.randomUUID(),
      workspace_id: activeWs.id,
      title,
      amount: perInstallment,
      type: isIncome ? 'INCOME' : 'EXPENSE',
      frequency: 'VARIABLE',
      category,
      date: instDate,
      month_key: instDate.slice(0, 7),
      status: i === 0 ? 'PAID' : 'PENDING',
      payment_method: paymentMethod,
      card_id: cardId,
      installment_group_id: groupId,
      installment_number: totalInstallments > 1 ? i + 1 : null,
      total_installments: totalInstallments > 1 ? totalInstallments : null,
      created_by_user_id: userProfile.id,
      notes: `Lançado via Telegram: "${rawText.slice(0, 120)}"`,
      source: 'TELEGRAM',
    };
  });

  await supabaseAdmin.from('transactions').insert(rows);

  const reply =
    `✅ <b>${isIncome ? 'Receita' : 'Despesa'} salva em ${activeWs.name}!</b>\n` +
    `• Descrição: ${title}\n` +
    `• Valor: <b>${formatBRL(totalAmount)}</b>${totalInstallments > 1 ? ` (${totalInstallments}x de ${formatBRL(perInstallment)})` : ''}\n` +
    `• Categoria: ${category}\n` +
    `• Pagamento: ${matchedCard ? matchedCard.name : paymentMethod}`;

  await logChatPair(rawText, reply, rows[0].id, hasPhoto);
  await sendTelegramMessage(chatId, reply);

  return new Response(JSON.stringify({ ok: true }), { status: 200 });
});
