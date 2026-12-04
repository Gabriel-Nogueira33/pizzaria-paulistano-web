<div align="center">

# 🍕 Pizzaria Paulistano Web — Multi-Tenant FoodService & Delivery SaaS

**Plataforma White-Label de E-Commerce Gastronômico, KDS em Tempo Real, Pix EMVCo, Cashback & Business Intelligence / Multi-Tenant Cloud Operating System for Fast-Food Chains & Pizzerias**

[![Next.js 15](https://img.shields.io/badge/Next.js-15.5_(App_Router)-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9_(Strict)-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.1-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Firebase Firestore](https://img.shields.io/badge/Firebase-Firestore_Real--Time-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![PWA Ready](https://img.shields.io/badge/PWA-Standalone_%26_Web_Push-10B981?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![Power BI Ready](https://img.shields.io/badge/Power_BI-Analytics_%26_ABC_Curve-F2C811?style=for-the-badge&logo=powerbi&logoColor=black)](https://powerbi.microsoft.com/)

</div>

---

## 🔗 Demonstração ao vivo

- **Principal (Vercel):** [pizzaria-paulistano-web.vercel.app](https://pizzaria-paulistano-web.vercel.app/)
- **Alternativa (Netlify):** [pizzariapaulistano.netlify.app](https://pizzariapaulistano.netlify.app/)

## 📸 Prints

![Catálogo de pizzas — 4 cartões agrupados](docs/screenshots/catalogo-pizzas.png)

![Modal de pizza aberto — Pizza Grande Salgada](docs/screenshots/modal-pizza.png)

---

## 1. Visão Executiva do Produto (Executive Overview)

**Pizzaria Paulistano Web** é uma plataforma SaaS **Multi-Tenant White-Label** de alta conversão projetada para redes de pizzarias, esfiharias, gelaterias e franquias de fast-food. Inspirada nos padrões de experiência do usuário de plataformas líderes como **iFood**, **Keeta** e **Anota Aí**, a arquitetura elimina taxas de intermediação de marketplaces ao oferecer um ecossistema próprio completo:

- **Front-Office (Vitrine & PWA):** Cardápio digital dinâmico sincronizado em tempo real, personalização avançada de múltiplos sabores/bordas/adicionais, busca fonética insensível a acentos, cálculo de frete por geolocalização (`km`), carteira de fidelidade com resgate de **5% de cashback** em 1 clique, pagamento via **Pix Automatizado (padrão EMVCo BR Code)** e rastreio de pedido ao vivo com **Web Push Notifications**.
- **Back-Office Operacional (KDS & Logística):** **Kitchen Display System (KDS)** reativo via Firestore `onSnapshot`, impressão de comanda térmica **58mm/80mm** isolada via `@media print`, controle instantâneo de ruptura de estoque, gestão de expediente automatizada, cupons promocionais e despacho de motoboys.
- **Governança Corporativa & BI (Super Admin & Power BI):** Painel Master para gestão de múltiplas franquias (`tenantId`), ativação/suspensão operacional remota, análise de **Curva ABC (Pareto)**, distribuição de meios de pagamento, mapa de horários de pico e exportação nativa de datasets `.csv` (UTF-8 com BOM) estruturados para **Microsoft Power BI**.

---

### Backend: Firebase (Firestore + Auth)

O backend é **Firebase (Firestore + Auth)**: os dados (catálogo, pedidos, avaliações e configurações por tenant) ficam no Firestore e o login do lojista usa o Firebase Auth (ver `lib/firebase.ts` e `lib/admin-auth.ts`). O Supabase, usado no início do projeto, foi removido do repositório (`lib/supabase.ts`, `supabase/migrations` e a seção correspondente do `.env.example`).

## 2. Arquitetura & Diagrama de Fluxo End-to-End

```mermaid
flowchart TB
  subgraph Client["📱 Camada Cliente (Storefront & PWA Instalável)"]
    UI["Vitrine Multi-Tenant\n(app/page.tsx)"]
    Cart["Carrinho Canônico & Cupons\n(hooks/use-cart.ts | lib/coupons.ts)"]
    Loyalty["Fidelidade & Cashback 5%\n(lib/loyalty.ts | loyalty-cashback-box.tsx)"]
    Geo["Frete por Geolocalização (Km)\n(lib/maps.ts)"]
    Checkout["Checkout Modal & Pix EMVCo CRC16\n(lib/pix.ts | checkout-payment-modal.tsx)"]
    Tracking["Timeline Live 4 Etapas & Web Push\n(order-tracking-modal.tsx | lib/push.ts)"]
    Feedback["Avaliação Pós-Venda (1-5 ★ & Tags)\n(order-feedback-modal.tsx)"]
  end

  subgraph Firestore["🔥 Camada Real-Time Data Mesh (Firebase Firestore)"]
    TenantEngine["Isolamento Multi-Tenant (tenantId)\n(lib/tenant.ts | middleware.ts)"]
    ColProducts[("products\n(Catálogo & Estoque)")]
    ColOrders[("orders\n(Pedidos & Métricas)")]
    ColFeedbacks[("feedbacks\n(NPS & Pós-Venda)")]
    ColSettings[("settings/*\n(Categorias, Horários, Taxas,\nCupons, Fidelidade, Franquias)")]
  end

  subgraph Operations["👨‍🍳 Camada Operacional (Lojista & Cozinha)"]
    KDS["Painel KDS em Tempo Real\n(components/admin/kds-board.tsx)"]
    Thermal["Impressão Térmica 58mm/80mm\n(@media print #thermal-receipt-print)"]
    AdminModules["Gestão de Cardápio, Categorias,\nHorários, Cupons e Motoboys"]
  end

  subgraph Executive["🏛️ Camada Executiva (Holding & Business Intelligence)"]
    B2BLanding["Landing Page B2B & Captação de Leads\n(app/landing/page.tsx)"]
    SuperAdmin["Super Admin Master de Franquias\n(super-admin-franchises.tsx)"]
    BI["Analytics, Curva ABC & Exportação CSV\n(analytics-dashboard.tsx ➔ Power BI)"]
  end

  UI --> Cart
  Cart --> Loyalty
  Cart --> Geo
  Loyalty --> Checkout
  Geo --> Checkout
  Checkout -- "addDoc(orders) + Debita/Credita Cashback" --> ColOrders
  ColProducts -- "onSnapshot (Catálogo & Ruptura)" --> UI
  ColSettings -- "onSnapshot (Horários, Taxas, Categorias)" --> UI
  ColOrders -- "onSnapshot (Fila Instantânea)" --> KDS
  KDS --> Thermal
  KDS -- "updateDoc(status) + Espelho Público" --> Tracking
  Tracking -- "Status === delivered" --> Feedback
  Feedback -- "addDoc(feedbacks)" --> ColFeedbacks
  AdminModules <--> TenantEngine
  TenantEngine <--> ColSettings
  B2BLanding -- "Onboarding de Franquia" --> SuperAdmin
  SuperAdmin -- "Ativar / Suspender tenantId" --> ColSettings
  ColOrders -- "Agregação Real-Time & Dataset CSV" --> BI
```

---

## 3. Módulos e Engenharia Implementada (8 Camadas do Sistema)

### 3.1. Arquitetura Multi-Tenant White-Label & Segurança (`lib/tenant.ts`, `middleware.ts`)
- Resolução dinâmica do `tenantId` via parâmetro de URL (`?tenant=<slug>`), subdomínio, sessão autenticada do lojista ou variável de ambiente (`DEFAULT_TENANT_ID = 'paulistano'`).
- Isolamento lógico estrito com retrocompatibilidade (`matchesTenant`) e documentos de configuração particionados por unidade (`getDeliverySettingsDocId`, `getHoursSettingsDocId`, `getCouponsSettingsDocId`, `getCategoriesSettingsDocId`, `getLoyaltySettingsDocId`, `getFeedbacksSettingsDocId`, `getFranchisesSettingsDocId`).
- Proteção de rotas administrativas (`/admin/*`) via `middleware.ts` (Edge Cookie verification) e `components/admin/admin-auth-guard.tsx`.

### 3.2. Checkout Dedicado & Gateway Pix EMVCo Automatizado (`lib/pix.ts`, `components/checkout-payment-modal.tsx`)
- Separação arquitetural entre o **Drawer do Carrinho** (gestão de itens, cupom, consulta de cashback e CEP) e o **Modal Dedicado de Pagamento** (`CheckoutPaymentModal`).
- Gerador determinístico de payload **Pix Copia e Cola (padrão EMVCo BR Code TLV)** com cálculo de **CRC16-CCITT (`0x1021`)** sobre o valor líquido final do pedido (`finalTotal`) e renderização de **QR Code vetorial SVG** com cópia rápida (`navigator.clipboard`) e confirmação de status.

### 3.3. Painel KDS em Tempo Real, Comanda Térmica 58mm/80mm & Rastreio Live (`components/admin/kds-board.tsx`, `components/order-tracking-modal.tsx`)
- Quadro Kanban de cozinha dividido em *1. Pendentes*, *2. Em Preparo* e *3. Saiu para Entrega*, sincronizado via `onSnapshot` com atribuição de entregador/veículo.
- **Comanda Térmica 58mm/80mm:** Layout de impressão isolado por `@media print` (`#thermal-receipt-print`) acionado individualmente por card via `window.print()`.
- **Rastreio Estilo iFood/Keeta:** Ao confirmar o pedido, o cliente acompanha a evolução ao vivo com barra de progresso (`25%` a `100%`) e timeline de 4 etapas sincronizada sem necessidade de refresh.

### 3.4. Programa de Fidelidade & Resgate de Cashback (`lib/loyalty.ts`, `components/loyalty-cashback-box.tsx`)
- Motor de retenção multi-tenant com taxa de **5% de cashback** (`CASHBACK_RATE = 0.05`) e **1 ponto por R$ 1,00 gasto**, vinculado ao WhatsApp ou CPF normalizado do cliente (`normalizeCustomerKey`).
- Consulta e resgate com 1 clique diretamente no carrinho ou no modal de checkout, abatendo o saldo disponível do subtotal e creditando automaticamente o novo cashback gerado na confirmação do pedido.

### 3.5. Cálculo de Frete Dinâmico por Geolocalização (`lib/maps.ts`)
- Geocodificação de CEP ou endereço via **Google Maps Geocoding API** (quando `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` está configurada) ou **ViaCEP + matriz regional de coordenadas**, calculando a distância em quilômetros pela **Fórmula de Haversine** com fator de rota urbana (`1.22x`).
- Aplicação automática da regra tarifária dinâmica (**Taxa Base R$ 6,00 até 3,0 km + R$ 2,00 por km adicional iniciado**), com fallback imediato para taxa fixa por bairro ou retirada no balcão.

### 3.6. Sistema de Avaliações Pós-Venda & Painel de Satisfação (`lib/feedbacks.ts`, `components/order-feedback-modal.tsx`, `components/admin/feedback-management.tsx`)
- Acionamento pós-entrega na timeline de rastreio com seletor interativo de **1 a 5 estrelas**, tags rápidas de elogio/crítica (*Entrega rápida*, *Comida quentinha*, *Sabor excelente*, etc.) e comentário livre.
- Aba **"Avaliações & NPS"** no dashboard administrativo consolidando *Nota Média Geral*, *Total de Avaliações*, *Taxa de Aprovação (4★ e 5★)*, *Destaque Mais Citado* e distribuição percentual por nota.

### 3.7. Performance (Core Web Vitals), SEO Local Dinâmico, PWA & Web Push (`next.config.ts`, `components/seo-structured-data.tsx`, `public/sw.js`, `lib/push.ts`)
- **Core Web Vitals:** Skeletons dimensionados (`CatalogSectionSkeleton`, `ProductCardSkeleton`, `KdsBoardSkeleton` em `components/ui/skeleton.tsx`) para **CLS = 0**, fontes com `display: 'swap'` (FCP), `priority` no banner LCP e Code Splitting via `next/dynamic` (TTI).
- **SEO Local & Open Graph White-Label:** `generateMetadata` e `generateViewport` dinâmicos por `tenantId` em `app/layout.tsx` + injeção de **Schema.org JSON-LD (`Restaurant`)** em `components/seo-structured-data.tsx`.
- **PWA & Web Push Notifications:** Manifesto instalável (`public/manifest.json`), ícones adaptativos (`public/icon-192.svg`, `public/icon-512.svg`) e Service Worker (`public/sw.js`) integrado à **Web Push / Notifications API** (`lib/push.ts`) para alertar o cliente a cada mudança de status no KDS.

### 3.8. Landing Page B2B & Super Admin Master de Franquias (`app/landing/page.tsx`, `components/admin/super-admin-franchises.tsx`, `app/admin/super/page.tsx`)
- **Vitrine B2B (`/landing`):** Página institucional de alta conversão com estética glassmorphism (`slate-950`, `cyan`, `violet`, `emerald`), preview interativo KDS/BI, links para lojas demo e formulário de onboarding conectado à coleção `leads`.
- **Super Admin (`/admin/super` e aba no Dashboard):** Governança centralizada de todos os `tenantId`s da rede, exibindo faturamento consolidado, volume de pedidos, ticket médio por unidade e toggle em tempo real para ativar ou suspender franquias.

---

## 4. Integração com Data Analytics & Microsoft Power BI

O módulo de Business Intelligence (`components/admin/analytics-dashboard.tsx` e rota `/admin/analytics`) transforma os dados transacionais do Firestore em inteligência executiva acionável:

### 4.1. KPIs em Tempo Real & Curva ABC (Lei de Pareto)
- **Consolidação Financeira:** Faturamento Bruto, Volume de Pedidos (Concluídos vs. Em Andamento), Ticket Médio e Share por Meio de Pagamento (*Pix* vs. *Cartão* vs. *Dinheiro*).
- **Curva ABC Automatizada:** Classificação dinâmica do portfólio de produtos e sabores por participação acumulada na receita:
  - **Classe A (até 80% da receita):** Produtos carros-chefe que exigem disponibilidade contínua de insumos.
  - **Classe B (80% a 95%):** Produtos de giro intermediário.
  - **Classe C (95% a 100%):** Itens de cauda longa candidatos a combos ou promoções.
- **Mapa de Calor de Horários de Pico:** Agrupamento por faixa horária para dimensionamento de equipe de cozinha e frota de motoboys.

### 4.2. Schema do Dataset Exportável (`.csv` UTF-8 com BOM para Power BI)
O botão **"Exportar Dataset (CSV para Power BI)"** gera instantaneamente o arquivo `paulistano_analytics_<tenantId>_<YYYY-MM-DD>.csv` com a seguinte modelagem tabular pronta para ingestão no Power Query:

| Coluna | Tipo | Descrição Analítica (Power BI) |
| :--- | :--- | :--- |
| `orderId` | `String` | Chave primária do pedido no Firestore (`orders/{orderId}`) |
| `tenantId` | `String` | Identificador da franquia/unidade para filtros de holding |
| `date` | `ISO-8601` | Timestamp completo para hierarquias temporais (Ano/Mês/Dia/Hora) |
| `customerName` | `String` | Identificação do cliente para análises de recorrência e coorte (LTV) |
| `neighborhood` | `String` | Bairro/região ou endereço geocodificado para mapa coroplético de entregas |
| `paymentMethod` | `String` | Modalidade de pagamento (*Pix*, *Cartão*, *Dinheiro*) |
| `itemCount` | `Integer` | Volume total de itens vendidos na transação |
| `itemsSummary` | `String` | Detalhamento textual dos SKUs e quantidades do pedido |
| `deliveryFee` | `Decimal (BRL)` | Receita logística de taxa de entrega (convertida de centavos para R$) |
| `totalValue` | `Decimal (BRL)` | Valor líquido final da venda (após cupons e resgate de cashback) |
| `status` | `String` | Estágio operacional (`pending`, `preparing`, `out_for_delivery`, `delivered`, `cancelled`) |
| `courierName` | `String` | Entregador responsável para relatório de comissionamento e SLA de frota |

---

## 5. Estrutura de Diretórios do Repositório

```text
pizzaria-paulistano-web/
├── app/
│   ├── admin/
│   │   ├── analytics/page.tsx        # Rota dedicada de Business Intelligence & Power BI
│   │   ├── dashboard/page.tsx        # Painel Administrativo Multi-Tenant (9 módulos integrados)
│   │   ├── kds/page.tsx              # Rota dedicada de tela cheia para KDS da Cozinha
│   │   ├── login/page.tsx            # Portal de Autenticação Multi-Tenant para Lojistas
│   │   └── super/page.tsx            # Rota dedicada do Super Admin Master de Franquias
│   ├── landing/page.tsx              # Landing Page B2B Institucional do SaaS & Onboarding
│   ├── globals.css                   # Estilos globais, utilitários Tailwind e regras @media print
│   ├── layout.tsx                    # Root Layout com generateMetadata dinâmico, PWA e JSON-LD
│   └── page.tsx                      # Vitrine pública Multi-Tenant, ScrollSpy, Busca e Carrinho
├── components/
│   ├── admin/
│   │   ├── admin-auth-guard.tsx      # Guard client-side de sessão administrativa por tenantId
│   │   ├── analytics-dashboard.tsx   # KPIs, Curva ABC, Horários de Pico e Exportador CSV Power BI
│   │   ├── category-management.tsx   # CRUD e ordenação dinâmica de categorias do cardápio
│   │   ├── coupon-management.tsx     # Gestão de cupons percentuais/fixos, mínimo e validade
│   │   ├── delivery-management.tsx   # Gestão de motoboys e tabela de taxas por bairro
│   │   ├── feedback-management.tsx   # Painel de Avaliações Pós-Venda, NPS e filtro por estrelas
│   │   ├── hours-management.tsx      # Grade semanal de horários e chave mestre Aberto/Fechado
│   │   ├── kds-board.tsx             # Quadro KDS em tempo real + Comanda Térmica 58mm/80mm
│   │   ├── product-management.tsx    # CRUD de produtos e chave de ruptura/estoque em tempo real
│   │   └── super-admin-franchises.tsx# Governança Master da Rede, KPIs globais e ativação de tenants
│   ├── ui/
│   │   └── skeleton.tsx              # Skeletons dimensionados (Catálogo, Cards e KDS) para CLS = 0
│   ├── checkout-payment-modal.tsx    # Modal dedicado de pagamento (Pix, Cartão, Dinheiro, Frete Km)
│   ├── loyalty-cashback-box.tsx      # Card interativo de consulta e resgate de Cashback (5%)
│   ├── order-feedback-modal.tsx      # Modal pós-venda de avaliação com estrelas, tags e comentário
│   ├── order-tracking-modal.tsx      # Timeline ao vivo (4 etapas) + ativação de Web Push
│   ├── pix-payment-box.tsx           # Box Pix com QR Code vetorial SVG e Copia e Cola EMVCo
│   ├── pizza-modal.tsx               # Configurador de pizzas (1-3 sabores, bordas e adicionais)
│   ├── product-customization-modal.tsx # Configurador de Barca, Roleta, Sorvetes e observações
│   ├── pwa-register.tsx              # Registro e atualização automática do Service Worker
│   └── seo-structured-data.tsx       # Injeção de JSON-LD Schema.org (Restaurant) por tenantId
├── hooks/
│   ├── use-cart.ts                   # Estado do carrinho com IDs canônicos determinísticos
│   └── use-mobile.ts                 # Hook responsivo de detecção de viewport
├── lib/
│   ├── admin-auth.ts                 # Autenticação Firebase Auth + sessão multi-tenant e cookie
│   ├── categories.ts                 # Normalização, ordenação e mapeamento de categorias
│   ├── coupons.ts                    # Motor de validação e cálculo de cupons promocionais
│   ├── feedbacks.ts                  # Modelagem e persistência de avaliações pós-venda
│   ├── firebase.ts                   # Inicialização Firebase App, Firestore e Auth
│   ├── loyalty.ts                    # Regras de negócio de fidelidade (5% cashback + pontos)
│   ├── maps.ts                       # Geocodificação (Google Maps / ViaCEP) e distância Haversine
│   ├── pix.ts                        # Gerador BR Code EMVCo TLV + CRC16-CCITT e matriz QR
│   ├── push.ts                       # Utilitário Web Push API e integração com Service Worker
│   ├── store-hours.ts                # Avaliador de horário de funcionamento em tempo real
│   ├── tenant.ts                     # Resolução de tenantId, isolamento e perfis White-Label SEO
│   └── utils.ts                      # Utilitário cn() para mesclar classes (clsx + tailwind-merge)
├── public/
│   ├── icon-192.svg                  # Ícone adaptativo PWA (192x192)
│   ├── icon-512.svg                  # Ícone adaptativo PWA e fallback local (512x512)
│   ├── manifest.json                 # Web App Manifest (standalone, shortcuts, theme colors)
│   └── sw.js                         # Service Worker (App Shell offline + listeners Web Push)
├── firestore.rules                   # Regras de segurança do Cloud Firestore
├── middleware.ts                     # Proteção Edge para rotas administrativas (/admin/*)
└── next.config.ts                    # Configuração de imagens, cache e compressão Next.js 15
```

---

## 6. Guia de Execução Local & Validação

### 6.1. Pré-requisitos
- **Node.js** `>= 20.x` e **npm** `>= 10.x`

### 6.2. Variáveis de Ambiente (`.env.local`)
Crie um arquivo `.env.local` na raiz do projeto (baseado em `.env.example`):

```env
# Firebase (backend: Firestore + Auth) — obrigatórias
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_DATABASE_ID=

# (Opcional) Tenant padrão da instância (default: paulistano)
NEXT_PUBLIC_TENANT_ID=paulistano

# Número comercial do WhatsApp no formato internacional (DDI + DDD + Número, apenas dígitos)
NEXT_PUBLIC_WHATSAPP_NUMBER=5511999999999

# (Opcional) URL base para metadados canônicos Open Graph e JSON-LD
NEXT_PUBLIC_APP_URL=http://localhost:3000

# (Opcional) Chave da API Google Maps para geocodificação (possui fallback automático ViaCEP + Haversine)
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
```

A lista completa de variáveis está no arquivo `.env.example`, que é a referência.

### 6.3. Instalação e Comandos

```bash
# 1. Instalar dependências
npm install

# 2. Iniciar o servidor de desenvolvimento (http://localhost:3000)
npm run dev

# 3. Validar tipagem estrita do TypeScript (Zero erros)
npx tsc --noEmit --incremental false

# 4. Executar verificação de qualidade e acessibilidade com ESLint 9
npm run lint
```

### 6.4. Principais Rotas para Teste e Demonstração
- **Vitrine Pública (Tenant Matriz):** `http://localhost:3000/?tenant=paulistano`
- **Landing Page B2B Institucional do SaaS:** `http://localhost:3000/landing`
- **Login do Portal do Lojista:** `http://localhost:3000/admin/login`
- **Dashboard Administrativo Completo:** `http://localhost:3000/admin/dashboard`
- **Tela KDS Dedicada (Cozinha & Impressão 80mm):** `http://localhost:3000/admin/kds`
- **Painel de Analytics, Curva ABC & Exportação Power BI:** `http://localhost:3000/admin/analytics`
- **Painel Master / Super Admin de Franquias:** `http://localhost:3000/admin/super`

### 6.5. Dados no Firestore (como popular o banco)

O repositório tem um script de seed em `scripts/seed.mjs` (comando `npm run seed`, no `package.json`) que popula o Firestore do tenant `paulistano` com dados de EXEMPLO, claramente fictícios. As coleções são de nível superior e o isolamento entre tenants é feito pelo campo `tenantId` dos documentos (ver `firestore.rules`):

- `products` (catálogo), `orders` (pedidos), `feedbacks` (avaliações), `leads`, `coupons` e `loyalty` (carteira de cashback e pontos).
- `settings`: documentos de configuração por tenant — `delivery`, `hours`, `coupons`, `categories`, `loyalty` e `feedbacks` para o tenant padrão (`paulistano`); para outros tenants os IDs ganham o sufixo `_{tenantId}`. O documento de franquias é único e se chama `franchises_master`.

O perfil da loja (nome, endereço, telefone, cores etc.) não fica no Firestore: ele é definido em código, em `lib/tenant.ts` (`TENANT_SEO_PROFILES`, com um perfil para o `paulistano` e um padrão white-label para outros tenants).

Depois de criar os dados, os produtos passam a poder ser gerenciados pelo painel administrativo (CRUD de produtos).

O seed é idempotente: todos os documentos têm IDs fixos (prefixo `seed-`), então rodar de novo apenas sobrescreve os documentos de exemplo, sem duplicar nada. Atenção: se você editou esses documentos de exemplo pelo painel, o seed vai sobrescrevê-los.

Para rodar o seed:

```bash
# 1. Copie o exemplo de variáveis e preencha as do Firebase
cp .env.example .env.local

# 2. No .env.local, além das variáveis NEXT_PUBLIC_FIREBASE_*, informe o e-mail e a senha do usuário administrador (ver seção 6.6):
# SEED_ADMIN_EMAIL=...
# SEED_ADMIN_PASSWORD=...
# O seed não cria usuário nem senha: ele só autentica com o usuário administrador que já existe no Firebase Authentication, porque as regras do Firestore (firestore.rules) só permitem escrita para usuário autenticado.

# 3. Rode o seed
npm run seed
```

O seed cria, para o tenant `paulistano`: 3 categorias em `settings/categories` (Pizzas, Fogazzas Salgadas e Bebidas); 8 produtos de exemplo em `products` (pizzas, fogazzas e bebida, com nome, descrição, preço em centavos e disponibilidade); 2 cupons de exemplo em `settings/coupons` (BEMVINDO10 e PAULISTANO5); e as configurações mínimas em `settings/delivery`, `settings/hours` e `settings/loyalty` para o cardápio ser exibido. Os dados são de exemplo e podem ser editados ou apagados pelo painel administrativo depois.

### 6.6. Login do administrador

O login do lojista é feito em `/admin/login` com tenant, e-mail e senha (`lib/admin-auth.ts`):

- O `tenantId` é normalizado para minúsculas e só aceita letras, números e hífen (padrão: `paulistano`).
- O e-mail precisa conter `@` e a senha precisa ter no mínimo 6 caracteres.
- O código tenta primeiro autenticar no Firebase Auth (`signInWithEmailAndPassword`); por isso, o lojista precisa ter um usuário criado no Firebase Authentication do projeto.
- Se a autenticação pelo Firebase Auth falhar, o código só aceita a chave de acesso (`NEXT_PUBLIC_ADMIN_ACCESS_KEY`) quando ela está configurada e confere exatamente com o valor digitado. Não há mais sessão anônima nem acesso automático: sem usuário válido no Firebase Auth e sem chave válida, o login falha com erro e nenhuma sessão administrativa é criada.
- Atenção: a chave usa o prefixo `NEXT_PUBLIC_` e, por isso, é embutida no código enviado ao navegador — não é um segredo forte. O caminho seguro e recomendado é o usuário no Firebase Authentication; use a chave apenas como alternativa provisória.
- Como criar o usuário administrador: 1) abra o projeto no console do Firebase; 2) vá em Build > Authentication > Users; 3) clique em "Add user"; 4) informe o e-mail e a senha do lojista e confirme; 5) faça login em `/admin/login` com esse e-mail, essa senha e o tenant da loja.
- Não há usuário nem senha de demonstração no repositório.
- A sessão dura 7 dias (guardada em `localStorage` e em cookies) e o logout é feito por `signOutAdmin`.
