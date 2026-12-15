# Deploy da Integração Real com o Telegram (`@UnyFinanceBot`)

Esta Edge Function recebe webhooks oficiais da Telegram Bot API, autentica pelo cabeçalho `X-Telegram-Bot-Api-Secret-Token`, vincula o `chat_id` do usuário via `/vincular UNY-XXXX`, grava transações/parcelas direto no Postgres e reflete em tempo real no front-end via **Supabase Realtime**.

## Passo a Passo (5 minutos)

### 1. Crie o Bot no Telegram
1. Abra o `@BotFather` no Telegram e envie `/newbot`.
2. Escolha o nome (ex.: `Uny Finance`) e o username (ex.: `UnyFinanceBot`).
3. Copie o **HTTP API Token** gerado.

### 2. Aplique o SQL no Supabase
Execute [supabase/schema.sql](../../schema.sql) (que já inclui a migration `20261215180000_telegram_integration.sql`) no SQL Editor do projeto:
`https://supabase.com/dashboard/project/afoxfonyszwikqxwpygw/sql/new`

### 3. Configure os Segredos da Edge Function (nunca coloque no `.env` do front-end!)
```powershell
npx supabase login
npx supabase link afoxfonyszwikqxwpygw
npx supabase secrets set TELEGRAM_BOT_TOKEN="SEU_TOKEN_DO_BOTFATHER"
npx supabase secrets set TELEGRAM_WEBHOOK_SECRET="uny_secret_$(Get-Random)"
# Opcional: habilita OCR real de fotos de cupom fiscal via Gemini Vision
npx supabase secrets set GEMINI_API_KEY="SUA_CHAVE_GEMINI_OPCIONAL"
```

### 4. Faça o Deploy da Edge Function
```powershell
npx supabase functions deploy telegram-webhook --no-verify-jwt
```
*(O `--no-verify-jwt` é necessário porque o Telegram envia o webhook com o cabeçalho `X-Telegram-Bot-Api-Secret-Token` em vez de JWT de usuário — a função valida o segredo antes de processar qualquer update.)*

### 5. Registre o Webhook na API do Telegram
Substitua `<SEU_TOKEN>` e `<SEU_WEBHOOK_SECRET>` e execute:
```powershell
curl.exe -X POST "https://api.telegram.org/bot<SEU_TOKEN>/setWebhook" `
  -H "Content-Type: application/json" `
  -d "{\"url\":\"https://afoxfonyszwikqxwpygw.supabase.co/functions/v1/telegram-webhook\",\"secret_token\":\"<SEU_WEBHOOK_SECRET>\"}"
```

Pronto! Abra seu bot no Telegram, envie `/vincular UNY-XXXX` (copiado em **Uny → Bot Telegram**) e todos os lançamentos aparecerão em tempo real no Uny!
