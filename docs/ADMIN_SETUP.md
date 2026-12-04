# Configuração do admin e da validação no servidor

Este guia explica os três passos manuais que ativam a validação de
pedidos no servidor e o login admin por papéis. Nenhum deles pode ser
feito por commit: todos exigem acesso ao Console do Firebase ou à
Vercel. **A ordem importa**: crie o documento do admin ANTES de
publicar as regras, senão o painel fica sem acesso entre um passo e o
outro.

## 1. Criar o documento do admin (`admins/{uid}`)

1. No [Console do Firebase](https://console.firebase.google.com), abra
   o projeto e vá em **Authentication** e copie o **UID** do usuário
   admin (ex.: o usuário `admin@paulistano.com.br`).
2. Vá em **Firestore Database** → coleção **`admins`** → **Add document**.
3. Use o UID copiado como **Document ID** e preencha:
   - `tenantId` (string): `paulistano`
   - `role` (string): `admin` — ou `superadmin`, para gerenciar todas as lojas.
4. Salve.

Sem esse documento, o login continua funcionando em modo legado
(papel `admin`, com aviso no console), mas as regras novas negam o
acesso ao painel — por isso o documento vem primeiro.

## 2. Publicar as regras do Firestore

No terminal, com o Firebase CLI instalado e logado:

```bash
firebase deploy --only firestore:rules
```

Ou, no Console do Firebase, em **Firestore Database → Rules**, cole o
conteúdo de `firestore.rules` e clique em **Publish**.

Depois de publicar, só usuários com documento em `admins/{uid}` e papel
`admin`/`superadmin` leem pedidos, feedbacks e carteiras de fidelidade.
A leitura pública de `settings/loyalty` e `settings/feedbacks` passa a
ser negada (a leitura da carteira do cliente é feita por
`GET /api/loyalty`).

## 3. Cadastrar a conta de serviço na Vercel

Sem ela, as rotas `/api/orders` e `/api/loyalty` respondem **503** e o
site usa o modo legado (o pedido é gravado direto no Firestore, sem
revalidação de preços, cupom e frete).

1. No Console do Firebase, vá em **Project settings → Service accounts**
   → **Generate new private key** e baixe o arquivo JSON.
2. Na Vercel, abra o projeto → **Settings → Environment Variables** e
   crie a variável **`FIREBASE_SERVICE_ACCOUNT_JSON`** com o conteúdo
   inteiro do JSON (em uma linha só), para **Production** (e Preview, se
   quiser testar).
3. Faça um novo deploy (ou aguarde o próximo push): as variáveis só
   valem para deploys feitos depois do cadastro.
4. Confirme que `POST /api/orders` deixou de responder 503: faça um
   pedido de teste com a loja aberta e veja o pedido gravado com
   `validatedBy: 'server'`.

> Nunca commite o arquivo JSON da chave nem cole o conteúdo dele em
> nenhum arquivo do repositório. A variável é somente do servidor
> (`FIREBASE_SERVICE_ACCOUNT_JSON`, sem prefixo `NEXT_PUBLIC_`).

## O que mudou no código (resumo)

- `lib/pix.ts` — QR Code real (pacote `qrcode`) com o payload BR Code.
- `app/api/orders/route.ts` — valida e grava o pedido no servidor:
  preços do Firestore, cupom (primeira compra e 1 uso por mês), frete
  e cashback; grava com `validatedBy: 'server'` e atualiza a carteira.
- `app/api/loyalty/route.ts` — devolve a carteira de um só cliente.
- `app/api/admin/session/route.ts` — cria o cookie HttpOnly da sessão
  admin a partir do Firebase ID Token.
- `lib/admin-auth.ts` / `middleware.ts` /
  `components/admin/admin-auth-guard.tsx` — sessão por ID token
  (cookie HttpOnly), sem chave pública e sem token forjável; papel por
  usuário em `admins/{uid}`.
- `firestore.rules` — `isAdmin()` exige papel; feedbacks e fidelidade
  só para admin; `tenantId` obrigatório na criação de pedidos e
  feedbacks.
- `lib/order-submit.ts` — tenta `POST /api/orders` e cai para o modo
  legado (gravação direta) quando o servidor responde 503.
