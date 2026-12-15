# Política de Segurança, Governança e Hardening — Uny Finance

Este documento consolida a arquitetura de **Segurança da Informação, Governança, Protocolos Seguros e Hardening** aplicada no repositório **Uny** (camada de aplicação, banco PostgreSQL/Supabase, CI/CD e proxy reverso) e os controles de infraestrutura obrigatórios para operação em produção.

---

## 1. Políticas e Governança

### 1.1. Princípio do Privilégio Mínimo (Least Privilege)
- **Implementado no código e banco (`supabase/migrations/20261215170000_security_hardening_audit_logs.sql`):**
  - `REVOKE ALL` para a role `anon` em todas as tabelas e sequências de `public`.
  - Grants mínimos por tabela para `authenticated` (por exemplo, `audit_logs` possui apenas `SELECT` e `INSERT`).
  - **RBAC por ambiente (`workspace_members`):**
    - `ADMIN`: gestão completa apenas do(s) ambiente(s) em que é proprietário.
    - `HOUSE_MEMBER`: acesso operacional sem poder remover Admins ou excluir o ambiente.
    - `CHILD`: isolamento estrito (enforced no RLS) apenas aos próprios gastos e metas.
    - `EMPLOYEE`: isolamento estrito (enforced no RLS) apenas aos próprios reembolsos/despesas operacionais.
    - `SUPER_ADMIN`: bloqueado por Zero-Knowledge Lock de consultar dados financeiros privados de Casas/Empresas.
- **Infraestrutura:** contas de serviço separadas por componente (CI/CD, backup, banco, monitoramento) sem credenciais compartilhadas e tokens com escopo restrito (Scoped PATs).

### 1.2. Zero Trust Architecture (ZTA)
- *"Never trust, always verify"*: nenhuma requisição é confiada pela rede de origem.
- **Implementado:**
  - `ALTER TABLE ... FORCE ROW LEVEL SECURITY` em todas as 11 tabelas do Postgres.
  - Validação contínua via JWT assinado do Supabase Auth + funções `SECURITY DEFINER` isoladas em schema `private` (não exposto na API PostgREST) sempre verificando `(select auth.uid())`.
  - Autenticação multifator (MFA / TOTP) obrigatória no fluxo Web (`src/pages/AuthPage.tsx`).
  - Edição e exclusão bloqueadas no canal secundário (Bot Telegram), exigindo sessão Web autenticada.

### 1.3. Gestão de Patches e Vulnerabilidades (CVEs / SLA)
- **Implementado em CI/CD:**
  - `.github/workflows/security-audit.yml`: executa `npm audit --audit-level=moderate`, scanner estático de segredos/chaves privadas e build estrito em todo `push`, `pull_request` e semanalmente via `cron`.
  - `.github/dependabot.yml`: PRs automáticos semanais de correção para dependências `npm` e `github-actions`.
- **SLA de Remediação de CVEs:**

| Severidade CVSS | SLA Máximo de Correção | Ação Obrigatória |
| :--- | :--- | :--- |
| **Crítica (9.0 – 10.0)** | **24 horas** | Hotfix emergencial + rotação de segredos afetados |
| **Alta (7.0 – 8.9)** | **72 horas** | Patch prioritário + validação de regressão |
| **Média (4.0 – 6.9)** | **14 dias** | Inclusão na sprint corrente via Dependabot |
| **Baixa (0.1 – 3.9)** | **30 dias** | Manutenção planejada mensal |

### 1.4. Backup Regra 3-2-1 com Imutabilidade
- **3 cópias** dos dados (Produção + Snapshot gerenciado + Dump criptografado offsite).
- **2 mídias/provedores distintos** (ex.: Supabase Managed PITR + Amazon S3 / Cloudflare R2 / Backblaze B2).
- **1 cópia offsite imutável (WORM / Object Lock em Compliance Mode)** protegida contra ransomware e exclusão acidental:
  ```bash
  # Exemplo de rotina automatizada de backup criptografado (AES-256) para bucket S3 com Object Lock
  pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner | \
    openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_ENCRYPTION_KEY | \
    aws s3 cp - "s3://uny-backups-immutable/pg/uny-$(date +%F).dump.enc" \
      --object-lock-mode COMPLIANCE \
      --object-lock-retain-until-date "$(date -u -d '+30 days' +%Y-%m-%dT%H:%M:%SZ)"
  ```
- **Teste de Restauração (DR Drill):** validação trimestral de restore em ambiente isolado com verificação de RPO <= 15 min e RTO <= 2 h.

### 1.5. Retenção e Centralização de Logs (Auditoria / Conformidade)
- **Implementado:**
  - Tabela `public.audit_logs` com trigger `private.prevent_audit_log_mutation()` bloqueando qualquer `UPDATE` ou `DELETE` (append-only imutável).
  - Trigger automático `trg_audit_workspace_members` auditando toda alteração de papéis RBAC no banco.
  - Painel **Configurações > Auditoria & Segurança** visível para Administradores.
  - `deploy/nginx.conf` configurado com log estruturado em JSON (`uny_siem_json`) pronto para ingestão centralizada.
- **Política de Retenção:**
  - Logs quentes (SIEM / Postgres): **90 dias**.
  - Logs frios arquivados (Object Lock / WORM): **5 anos** (conformidade fiscal, LGPD e auditoria).

---

## 2. Protocolos Seguros

| Camada | Protocolos Obrigatórios | Implementação / Padrão |
| :--- | :--- | :--- |
| **Transporte / Web** | **TLS 1.2 / 1.3**, **HTTPS**, **HSTS** | Configurado em `deploy/nginx.conf` e `public/_headers` (`max-age=63072000; includeSubDomains; preload`, cifras AEAD modernas, redirect 301 HTTP→HTTPS). |
| **Acesso e Transferência** | **SSHv2 (Ed25519 / RSA 4096)**, **SFTP**, **SCP**, **FTPS** | Proibido Telnet/FTP puro; acesso administrativo exclusivamente via SSHv2 com chave Ed25519 (sem senha). |
| **Túneis (VPN)** | **WireGuard**, **IPsec (IKEv2)**, **OpenVPN** | Acesso a bastions, banco interno e painéis administrativos apenas via VPN corporativa (preferência **WireGuard** por menor superfície de ataque e criptografia moderna ChaCha20/Curve25519). |
| **DNS** | **DNSSEC**, **DoH**, **DoT** | Zona DNS com **DNSSEC** ativo (registros DS/RRSIG); servidores e estações resolvendo nomes via **DoT (porta 853)** ou **DoH (HTTPS)** para impedir spoofing e interceptação. |
| **Identidade / Autenticação** | **OAuth 2.0**, **OIDC**, **MFA (TOTP)**, **Kerberos / LDAPS** | Supabase Auth (OAuth 2.0 / OIDC / JWT + MFA TOTP) já integrado; ambientes corporativos Enterprise suportam federação SAML/OIDC e integração com diretórios **LDAPS (636)** / **Kerberos**. |

---

## 3. Boas Práticas Técnicas (Hardening e Defesa)

### 3.1. Rede
- **Segmentação (VLANs / Sub-redes / DMZ):**
  - *DMZ Pública:* WAF / CDN + Proxy Reverso (`deploy/nginx.conf`).
  - *Sub-rede Privada App:* Serviços internos sem IP público direto.
  - *Sub-rede Privada Dados:* PostgreSQL / Supabase isolado, acessível apenas via TLS e lista de permissão.
- **Firewall Default Deny (Ingress / Egress):**
  ```bash
  # Exemplo UFW (Default Deny entrada e saída)
  ufw default deny incoming
  ufw default deny outgoing
  ufw allow in 443/tcp          # HTTPS (Proxy Reverso)
  ufw allow out 443/tcp         # HTTPS saída (Supabase / APIs)
  ufw allow out 853/tcp         # DNS over TLS (DoT)
  ufw allow in on wg0 to any port 22 proto tcp  # SSH apenas via VPN WireGuard
  ufw enable
  ```
- **WAF, Proxy Reverso, Rate Limiting e IPS/IDS:**
  - Rate Limiting implementado na aplicação (`src/utils/security.ts` — 5 tentativas/min por conta) e no proxy (`deploy/nginx.conf` — `limit_req_zone` + `limit_conn`).
  - WAF gerenciado na borda (Cloudflare WAF / AWS WAF) com regras OWASP Core Rule Set + IDS/IPS (Suricata / CrowdSec / Fail2Ban) no perímetro.

### 3.2. Sistema Operacional (Linux Server Hardening)
- **Redução de superfície de ataque:** imagem mínima (distroless/Alpine/Ubuntu Minimal), desabilitar serviços/portas ociosas, atualizações automáticas de segurança (`unattended-upgrades`).
- **Controle de Acesso Obrigatório (MAC):** **AppArmor** (Ubuntu/Debian) ou **SELinux** em modo `Enforcing` (RHEL/Rocky) com perfis restritos por daemon.
- **Hardening de SSH (`/etc/ssh/sshd_config.d/99-uny-hardening.conf`):**
  ```sshconfig
  Protocol 2
  PermitRootLogin no
  PasswordAuthentication no
  KbdInteractiveAuthentication no
  PubkeyAuthentication yes
  AuthenticationMethods publickey
  AllowUsers deploy
  X11Forwarding no
  AllowTcpForwarding no
  ClientAliveInterval 300
  ClientAliveCountMax 2
  MaxAuthTries 3
  ```

### 3.3. Dados e Aplicação
- **Criptografia At-Rest:**
  - Estações Windows: **BitLocker** com TPM 2.0 obrigatório.
  - Servidores Linux: **LUKS2 (AES-256-XTS)** nos volumes de disco e backup.
  - Banco de Dados: **TDE / AES-256** (habilitado por padrão nos volumes gerenciados do Supabase Postgres).
- **Gestão de Segredos (Vault / KMS):**
  - Nenhum segredo (`service_role`, `sb_secret_`, senhas de banco) pode existir no código ou no Git (validado pelo CI `.github/workflows/security-audit.yml` e `.gitignore`).
  - Produção deve injetar segredos em runtime via **HashiCorp Vault**, **AWS KMS / Secrets Manager**, **GCP Secret Manager** ou **Supabase Vault** com rotação periódica.
- **Sanitização de Inputs:**
  - Implementada em `src/utils/security.ts` (`sanitizeText`, `sanitizeEmail`, `sanitizeAmount`, `evaluatePasswordStrength`) e aplicada na entrada de autenticação e transações, somada às constraints `CHECK` do PostgreSQL e `Content-Security-Policy` estrita (`index.html` + `public/_headers`).

### 3.4. Operação Contínua (SIEM / EDR / SOAR)
- **SIEM:** Centralizar logs JSON do Proxy Reverso (`uny_access_siem.json`), eventos do Supabase Auth/Postgres (`public.audit_logs`) e syslog do SO em plataforma SIEM (Wazuh, Elastic Security, Microsoft Sentinel ou Datadog).
- **EDR:** Agente EDR ativo nos hosts e estações corporativas (CrowdStrike, SentinelOne, Microsoft Defender for Endpoint ou Wazuh Agent) com detecção comportamental e integridade de arquivos (FIM).
- **SOAR:** Playbooks automatizados para:
  1. Bloqueio automático de IP no WAF após picos de 401/429 (credential stuffing).
  2. Revogação imediata de sessões e alerta crítico quando detectada elevação inesperada para `ADMIN` ou `SUPER_ADMIN` em `audit_logs`.
  3. Abertura automática de ticket de incidente em CVEs Críticas detectadas pelo workflow semanal.
