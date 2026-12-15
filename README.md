# Agente WhatsApp Aureon

Sistema de atendimento automatico para WhatsApp Business usando a API oficial WhatsApp Cloud API da Meta, Node.js, TypeScript, Express, Prisma, SQLite e Anthropic Claude.

## Funcionalidades

- Webhook oficial `GET/POST /webhook/whatsapp`.
- Deduplicacao por `whatsappMessageId`.
- Rate limit simples por telefone.
- Conversas, mensagens, contatos e leads persistidos com Prisma.
- Contexto das ultimas 10 mensagens enviado ao Claude.
- Handoff humano por intencao: humano, atendente, pessoa, vendedor, consultor, reuniao, ligacao ou telefone.
- Endpoint interno `GET /admin/leads`.
- Health check em `GET /health`.

## Requisitos

- Node.js 20+
- Conta Meta Developers com WhatsApp Cloud API habilitado
- Chave da Anthropic
- Ngrok ou outro tunel HTTPS para teste local

## Configuracao

Copie o arquivo de exemplo:

```bash
cp .env.example .env
```

Preencha:

```env
PORT=3000
DATABASE_URL="file:./dev.db"
WHATSAPP_API_VERSION=v23.0
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_VERIFY_TOKEN=
WHATSAPP_APP_SECRET=
ANTHROPIC_API_KEY=
CLAUDE_MODEL=claude-haiku-4-5
BUSINESS_NAME=Aureon Digital
HUMAN_CONTACT_NAME=Equipe Aureon
ADMIN_API_TOKEN=
```

`CLAUDE_MODEL` fica configuravel porque o nome disponivel pode variar por conta/regiao. Ajuste para o modelo liberado no painel da Anthropic se necessario.

## Meta Developers e WhatsApp Cloud API

1. Acesse Meta Developers e crie um app do tipo Business.
2. Adicione o produto WhatsApp.
3. Em WhatsApp > API Setup, copie o `PHONE_NUMBER_ID` e gere/copiei o token de acesso.
4. Configure `WHATSAPP_API_VERSION`, por exemplo `v23.0`.
5. Defina um valor secreto em `WHATSAPP_VERIFY_TOKEN`.
6. Em Webhooks, configure a callback URL:

```text
https://SEU-DOMINIO/webhook/whatsapp
```

7. Use o mesmo `WHATSAPP_VERIFY_TOKEN` no campo Verify Token.
8. Assine o campo `messages` no objeto WhatsApp Business Account.
9. Se usar assinatura, copie o App Secret para `WHATSAPP_APP_SECRET`.

## Teste Local com Ngrok

Rode o servidor local e exponha a porta:

```bash
npm install
npm run prisma:migrate
npm run dev
ngrok http 3000
```

Use a URL HTTPS do ngrok como webhook:

```text
https://abc123.ngrok-free.app/webhook/whatsapp
```

Teste a verificacao:

```bash
curl "http://localhost:3000/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=SEU_TOKEN&hub.challenge=123"
```

A resposta esperada e `123`.

## Anthropic Claude

1. Crie uma conta ou acesse o console da Anthropic.
2. Gere uma API key.
3. Configure `ANTHROPIC_API_KEY`.
4. Configure `CLAUDE_MODEL` com um modelo habilitado para sua conta.

O servico usa a Messages API via `@anthropic-ai/sdk`.

## Rodando o Projeto

No Windows PowerShell, prefira os wrappers `.cmd`:

```powershell
npm.cmd install
npm.cmd run prisma:migrate
npm.cmd run dev
```

Comandos disponiveis:

```bash
npm run dev            # servidor em desenvolvimento
npm run build          # compila TypeScript para dist/
npm start              # executa dist/server.js
npm run prisma:migrate # cria o SQLite local se preciso e aplica migracoes
npm run prisma:studio  # abre o Prisma Studio
```

## Endpoints

```text
GET  /health
GET  /webhook/whatsapp
POST /webhook/whatsapp
GET  /admin/leads
```

Se `ADMIN_API_TOKEN` estiver definido, chame leads com:

```bash
curl -H "Authorization: Bearer SEU_ADMIN_API_TOKEN" http://localhost:3000/admin/leads
```

## Exemplo de Payload Recebido

```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "changes": [
        {
          "value": {
            "messaging_product": "whatsapp",
            "contacts": [
              {
                "profile": { "name": "Maria Souza" },
                "wa_id": "5516999999999"
              }
            ],
            "messages": [
              {
                "from": "5516999999999",
                "id": "wamid.HBgMNTUxNjk5OTk5OTk5ORUCABIY",
                "timestamp": "1760000000",
                "text": {
                  "body": "Oi, meu nome e Maria. Preciso de uma landing page urgente."
                },
                "type": "text"
              }
            ]
          },
          "field": "messages"
        }
      ]
    }
  ]
}
```

## Exemplo de Resposta Enviada para Meta

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "5516999999999",
  "type": "text",
  "text": {
    "preview_url": false,
    "body": "Oi, Maria! Consigo te ajudar com a landing page. Ela sera para captar leads, vender um produto ou divulgar um servico?"
  }
}
```

## Producao em VPS

1. Configure Node.js 20+ ou use Docker.
2. Troque SQLite por PostgreSQL: altere `provider = "postgresql"` em `prisma/schema.prisma` e use uma `DATABASE_URL` PostgreSQL.
3. Configure variaveis de ambiente no provedor.
4. Rode `npm ci`, `npx prisma migrate deploy`, `npm run build` e `npm start`.
5. Use Nginx/Caddy com HTTPS.
6. Configure o webhook publico HTTPS no painel da Meta.
7. Monitore logs e falhas de envio.

Docker:

```bash
docker build -t agente-whatsapp-aureon .
docker run --env-file .env -p 3000:3000 agente-whatsapp-aureon
```

## LGPD e Atendimento Humano

- Informe ao cliente quando dados forem usados para atendimento comercial.
- Colete apenas dados necessarios.
- Nao solicite senhas, documentos, cartao ou codigos bancarios.
- Mantenha caminho claro para atendimento humano.
- Revise leads regularmente em `/admin/leads`.
- Defina politica de retencao para mensagens e leads.

## Estrutura

```text
src/
  server.ts
  routes/
  services/
  prompts/
  config/
  lib/
  utils/
prisma/
  schema.prisma
```
