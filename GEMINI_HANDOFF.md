# Handoff do Projeto para Gemini

Atualizado em: 2026-11-16
Objetivo: permitir que o Gemini acompanhe o histórico e gere a próxima prompt de trabalho sem inventar requisitos ou começar a implementar sem autorização.

## Instruções para o Gemini

1. Leia este arquivo e `PROJECT_MEMORY.md` antes de sugerir qualquer mudança.
2. Inspecione o código atual; não confie somente neste resumo se encontrar divergências.
3. Gere a próxima prompt numerada, não implemente código, a menos que o usuário peça explicitamente.
4. Mantenha cada sprint restrita ao escopo escrito na prompt. Não altere regras/schema de banco, autenticação, dependências ou outras áreas sem aprovação específica.
5. Nunca invente produtos, categorias, sabores, opções, limites ou preços. Use o cardápio público do Anota Aí e valide os dados locais antes de especificar uma implementação.
6. Preserve alterações não commitadas e arquivos não rastreados existentes. Não faça commit sem pedido explícito.

## Produto e arquitetura

- Aplicação Next.js 15 App Router, React e TypeScript.
- `app/page.tsx`: loja, menu atualmente definido por uma lista local `PRODUCTS`, busca, navegação por categoria, carrinho, fluxo WhatsApp e abertura dos editores.
- `components/pizza-modal.tsx`: configuração de pizza e edição de pizza que já está no carrinho.
- `components/product-customization-modal.tsx`: editor de opções para Barca de Açaí, Roleta, Sorvete no Copo e observações de itens simples.
- `hooks/use-cart.ts`: `CartItem`, IDs canônicos, merge por configuração, quantidade, remoção e persistência em `localStorage`.
- `app/admin/dashboard/page.tsx` e `components/admin/product-management.tsx`: dashboard e CRUD de produtos via Firestore.
- `lib/firebase.ts`: inicialização de Firebase/Firestore/Auth. `lib/supabase.ts` existe, mas não é usado pelas telas encontradas.
- `firestore.rules` e `supabase/migrations/20240505_initial_schema.sql`: regras e schema existentes; não foram alterados nas sprints abaixo.

## Histórico das etapas

### Sprint 01: exclusão do carrinho

- Corrigida identidade ausente em registros antigos carregados do `localStorage`.
- `cartItemId` é reconstruído a partir da configuração; `removeFromCart` e decremento até zero atualizam o estado imutavelmente.

### Sprint 02: IDs e sabores

- Verificado ID determinístico/canônico composto por produto, sabores ordenados, borda, observações e personalizações.
- A lista de sabores é mantida na persistência e distinguida pela identidade.

### Sprint 03: confirmação WhatsApp

- Checkout gera mensagem codificada com produtos, quantidades, personalizações, preços e total; não registra o pedido nem limpa o carrinho.
- Destino é `NEXT_PUBLIC_WHATSAPP_NUMBER`; o número placeholder foi removido e a variável está documentada, sem valor em `.env.example`.
- A variável não está configurada no ambiente atual; até configurá-la, a UI apresenta aviso e não abre o WhatsApp.

### Sprint 04: dashboard

- Aba “Cardápio” renderiza o CRUD existente e o botão global “Novo Produto” abre o formulário já existente.
- Aba “Pedidos” mantém a tela original.

### Integridade do dashboard (2026-11-16)

- Removidos da aba Pedidos os três pedidos e indicadores de demonstração que não tinham fonte de dados real.
- Pedidos, Clientes e Relatórios exibem estados próprios e deixam explícito que ainda não há fontes persistidas conectadas. Cardápio continua exibindo o CRUD.
- Validação manual confirmou as quatro abas distintas e ausência dos valores demo; `npx tsc --noEmit --incremental false` passou.
- `npm run lint` continua bloqueado por `@rushstack/eslint-patch`; o build não foi executado com `next dev` ativo.

### Sprint 05: estados do CRUD

- Busca distingue carregamento, vazio e erro com retry.
- Criação/edição bloqueia envio duplicado, mantém o formulário em falha e mostra feedback.
- Exclusão só remove a linha após sucesso do Firestore.

### Edição baseada no Anota Aí

- Todos os itens do carrinho têm botão Editar.
- Produtos simples editam observações/quantidade; configurações estruturadas são persistidas e participam do `cartItemId`.
- Pizzas: grande salgada usa 1–3 sabores, até 5 adicionais pagos e borda; broto usa 1–2 sabores, até 1 adicional e não oferece borda; grande doce usa 1–3 sabores e opções de borda, sem adicionais salgados.
- Barca/Roleta: tamanho com quantidade limitada, 1–3 adicionais e até 1 extra pago.
- Sorvete no Copo: 1–6 unidades por tamanho e escolha de um sabor.
- O mesmo item abre preenchido na edição; mudanças atualizam preço/subtotal e preservam a quantidade.
- Itens do Anota Aí ausentes no menu local, como Picolé, não foram adicionados. As opções de sabor da pizza ainda são o catálogo local, não uma cópia integral do Anota Aí.

## Referência de catálogo

Loja pública do Anota Aí observada: https://pedido.anota.ai/loja/sorveteria-e-pizzaria-paulistano

Campos/opções confirmados visualmente na página pública:

- Barca de Açaí: Média R$ 35,00 ou Grande R$ 65,00; selecionar de 1 a 5 unidades; 1–3 adicionais sem preço adicional exibido; até um extra pago: trufa de chocolate R$ 3,00, banana R$ 1,00, morango R$ 1,00, extra chocolate R$ 3,00 ou chocolate branco R$ 3,00; observações.
- Roleta: Médio R$ 35,00 ou Grande R$ 50,00; selecionar de 1 a 4 unidades; mesma seção de 1–3 adicionais e até um extra; observações.
- Sorvete no Copo: Copinho R$ 6,00 ou Copão R$ 8,00; 1–6 unidades; escolher exatamente um sabor; observações.
- Picolé: 1–20 unidades por sabor; produto não existe no menu local e não foi criado.
- Pizza Grande salgada: 1–3 sabores; até 5 adicionais pagos (valores observados variam de R$ 2,00 a R$ 8,00); até uma borda, com valores observados entre R$ 10,00 e R$ 18,00; observações.
- Pizza Broto salgada: 1–2 sabores; até um adicional pago (R$ 2,00–R$ 6,00); sem seção de borda na configuração observada.
- Pizza Grande doce: 1–3 sabores; uma borda opcional (sem borda, Catupiry ou Cheddar, R$ 8,00); sem adicionais salgados.
- Açaí individual, bebidas, esfiha e fogazza observados: produto e quantidade padrão, com observações; sem grupos de adicionais expostos na página consultada.

Esses valores são evidência visual da loja observada, não substituem revalidação caso a página seja atualizada.

## Pendências e riscos

- Sprint 06 concluída: `app/page.tsx` agora carrega o catálogo da coleção `products` do Firestore com mapeamento explícito de categorias, estados de carregamento/erro/vazio e preservação integral dos modais de personalização.
- Sprint 07 concluída: `app/page.tsx` recebeu navegação sticky (`sticky top-0 z-30`) com `IntersectionObserver` dinâmico e auto-centralização horizontal da aba ativa (`centerActiveTab`), busca instantânea insensível a acentos/diacríticos (`normalizeText` via `NFD`), componente `ProductCardImage` com fallback `onError` em todos os cards e carrinho, e inferência automática do selo `"A partir de"` (`shouldShowMetaLabel`) para itens customizáveis.
- Sprint 08 concluída: implementado o Painel KDS em `app/admin/kds/page.tsx` e `components/admin/kds-board.tsx` (também integrado à aba "Pedidos" de `app/admin/dashboard/page.tsx`), escutando a coleção `orders` em tempo real via `onSnapshot`, organizando pedidos em colunas (*Pendentes*, *Em Preparo*, *Saiu para Entrega*), exibindo itens com sabores/bordas/adicionais e permitindo avanço imediato de status via `updateDoc`.
- Sprint 09 concluída: adicionada impressão de comanda térmica (58mm/80mm) nos cards do KDS (`components/admin/kds-board.tsx`, `app/admin/kds/page.tsx` e `app/admin/dashboard/page.tsx`) com isolamento via `@media print`, exibindo cabeçalho *"Pizzaria e Sorveteria Paulistano"* (*Av. Ângelo Cristianini, 967*), ID/horário, cliente/endereço ou retirada, itens com sabores/bordas/adicionais/observações, forma de pagamento e total em `BRL`.
- Sprint 10 concluída: implementado controle de estoque/ruptura em tempo real (`available` / `inStock`) com toggle switch em `components/admin/product-management.tsx` via `updateDoc` e assinatura `onSnapshot` em `app/page.tsx`, exibindo selo *"Esgotado"*, opacidade reduzida e bloqueio de compra/modal para itens indisponíveis.
- Sprint 11 concluída: implementado módulo de Gestão de Entregas, Motoboys e Taxas por Bairro (`components/admin/delivery-management.tsx`, integrado em `app/admin/dashboard/page.tsx`, `components/admin/kds-board.tsx` e `app/page.tsx`) usando `settings/delivery` no Firestore, com seletor rápido de entregador nos cards do KDS, registro do entregador na conclusão da corrida (*Saiu para Entrega* → *Entregue*) e cálculo dinâmico de taxa por bairro no carrinho/checkout.
- Sprint 12 concluída: implementada arquitetura Multi-Tenant no Firestore (`lib/tenant.ts` e `lib/firebase.ts`) com `DEFAULT_TENANT_ID = 'paulistano'`, resolução dinâmica (`resolveTenantId`), filtragem com retrocompatibilidade (`matchesTenant`) e particionamento de configurações (`getDeliverySettingsDocId`) em `app/page.tsx`, `components/admin/product-management.tsx`, `components/admin/kds-board.tsx` e `components/admin/delivery-management.tsx`.
- Sprint 13 concluída: implementada autenticação multi-tenant para lojistas (`app/admin/login/page.tsx`, `lib/admin-auth.ts`, `middleware.ts` e `components/admin/admin-auth-guard.tsx`), protegendo `/admin/dashboard` e `/admin/kds`, vinculando a sessão ao `tenantId` ativo e habilitando logout seguro.
- Sprint 14 concluída: implementada Gestão Automatizada de Horário de Funcionamento (`lib/store-hours.ts`, `components/admin/hours-management.tsx`, integrada em `app/admin/dashboard/page.tsx` e `app/page.tsx`) usando `settings/hours` por `tenantId` no Firestore, com controle mestre (*Automático*, *Forçar Aberto*, *Forçar Fechado*), grade semanal Segunda–Domingo, banner em tempo real na vitrine pública e bloqueio de checkout fora do expediente.
- Sprint 15 concluída: implementada Gestão de Cupons de Desconto (`lib/coupons.ts`, `components/admin/coupon-management.tsx`, integrada em `app/admin/dashboard/page.tsx` e `app/page.tsx`) usando `settings/coupons` por `tenantId` no Firestore, com descontos percentuais (`%`) ou fixos (`R$`), pedido mínimo, validade, validação em tempo real no carrinho e inclusão na mensagem do WhatsApp.
- Sprint 16 concluída: implementada Gestão Completa de Categorias e Organização do Cardápio (`lib/categories.ts`, `components/admin/category-management.tsx`, integrada em `components/admin/product-management.tsx`, `app/admin/dashboard/page.tsx` e `app/page.tsx`) usando `settings/categories` por `tenantId` no Firestore, com ordenação dinâmica (`order`), ícones/descrições, vínculo no cadastro de produtos e renderização reativa das abas e seções na vitrine pública.
- Sprint 17 concluída: implementado Gateway de Pagamento Pix Automatizado no checkout (`lib/pix.ts`, `components/pix-payment-box.tsx`, `components/checkout-payment-modal.tsx` e `app/page.tsx`), separando o drawer do carrinho da tela dedicada de pagamento, com QR Code SVG amplo, código BR Code Copia e Cola com cópia rápida (`navigator.clipboard`), simulação/confirmação de status (*Pago via Pix*) e envio detalhado na mensagem do WhatsApp.
- Sprint 18 concluída: implementado módulo de Analytics & BI (`components/admin/analytics-dashboard.tsx`, integrado à aba "Analytics & BI" em `app/admin/dashboard/page.tsx` e à rota `app/admin/analytics/page.tsx`), exibindo KPIs em tempo real por `tenantId` (*Faturamento Total*, *Total de Pedidos*, *Ticket Médio*, *Share de Pagamentos*, *Horários de Pico*), tabela de *Curva ABC de Produtos/Sabores* e botão de exportação de dataset `.csv` estruturado para Power BI.
- Sprint 19 concluída: implementado Acompanhamento de Pedidos em Tempo Real com Timeline (`components/order-tracking-modal.tsx`, integrado em `app/page.tsx` e sincronizado com `components/admin/kds-board.tsx`), gravando o pedido em `orders` na confirmação do checkout e atualizando instantaneamente via `onSnapshot` as 4 etapas (*Pedido Recebido* ➔ *Em Preparo na Cozinha* ➔ *Saiu para Entrega* com motoboy ➔ *Entregue*).
- Sprint 20 concluída: implementado Programa de Fidelidade e Resgate de Cashback (`lib/loyalty.ts`, `components/loyalty-cashback-box.tsx`, `components/checkout-payment-modal.tsx`, `lib/tenant.ts`, `lib/firebase.ts` e `app/page.tsx`), permitindo consulta de carteira por WhatsApp/CPF isolada por `tenantId`, resgate de saldo com 1 clique no carrinho, acúmulo automático de `5%` de cashback + pontos a cada pedido confirmado e envio no resumo do WhatsApp.
- Sprint 21 concluída: implementado Cálculo de Frete Dinâmico por Geolocalização (`lib/maps.ts`, `components/checkout-payment-modal.tsx` e `app/page.tsx`), calculando a distância em `km` entre a loja do `tenantId` e o CEP/endereço do cliente (Google Maps API / ViaCEP + Haversine com fallback para taxa por bairro), aplicando taxa base até `3 km` (`R$ 6,00`) + `R$ 2,00/km` excedente e atualizando em tempo real o total, o QR Code Pix e o resumo do WhatsApp.
- Sprint 22 concluída: implementado Sistema de Avaliações e Feedback Pós-Venda (`lib/feedbacks.ts`, `components/order-feedback-modal.tsx`, `components/order-tracking-modal.tsx`, `components/admin/feedback-management.tsx`, `lib/tenant.ts`, `lib/firebase.ts` e `app/admin/dashboard/page.tsx`), permitindo ao cliente avaliar pedidos entregues com 1 a 5 estrelas, tags rápidas e comentários, gravando no Firestore por `tenantId`/`orderId` e exibindo KPIs de satisfação e feed de avaliações na aba "Avaliações & NPS" do painel admin.
- Sprint 23 concluída: implementada Otimização de Core Web Vitals e Imagens (`next.config.ts`, `components/ui/skeleton.tsx`, `app/layout.tsx`, `app/page.tsx` e `components/admin/kds-board.tsx`), com compressão AVIF/WebP, cache de imagens (`minimumCacheTTL: 86400`), `priority` no banner LCP, `placeholder="blur"` com lazy loading nos cards, `display: "swap"` nas fontes e Skeletons dimensionados (`CatalogSectionSkeleton`, `ProductCardSkeleton`, `KdsBoardSkeleton`) para eliminar CLS.
- Sprint 24 concluída: implementado SEO Local e Open Graph Dinâmico por Tenant (`lib/tenant.ts`, `lib/firebase.ts`, `components/seo-structured-data.tsx` e `app/layout.tsx`), com `generateMetadata` e `generateViewport` dinâmicos por `tenantId` (Open Graph, Twitter Cards, metatags geográficas para preview rico no WhatsApp) e injeção de JSON-LD Schema.org (`Restaurant`).
- Sprint 25 concluída: implementado suporte completo a Progressive Web App (`public/manifest.json`, `public/sw.js`, `public/icon-192.svg`, `public/icon-512.svg`, `components/pwa-register.tsx` e `app/layout.tsx`), tornando o cardápio instalável (`standalone`) no Android/iOS com ícones adaptativos `192x192` e `512x512` e cache offline básico via Service Worker.
- Sprint 26 concluída: implementado sistema de Web Push Notifications (`lib/push.ts`, `public/sw.js` e `components/order-tracking-modal.tsx`), permitindo ao cliente ativar alertas com 1 clique na tela de rastreio e disparando notificações nativas via Service Worker (`showNotification`) sempre que o pedido avança de status no KDS.
- Sprint 27 concluída: implementada Landing Page B2B Institucional do SaaS (`app/landing/page.tsx`, integrada com links em `app/page.tsx` e `app/admin/login/page.tsx`), com estética glassmorphism (cyan, violet, emerald), preview interativo de KDS e Power BI, atalhos para tenants demo e formulário de captura de leads e provisionamento de franquias conectado ao Firestore.
- Correção de Auditoria da Vitrine concluída (`app/page.tsx`, `lib/categories.ts`, `components/admin/product-management.tsx`): resolvidos os 7 pontos de auditoria (fallback multi-estágio de imagens + logo local `/icon-512.svg`, deduplicação dos 99 documentos do Firestore por categoria+nome, alinhamento dos preços base da Roleta de Açaí para R$ 35,00 e Esfiha Carne para R$ 3,50, correção do cálculo `centerActiveTab` da barra de categorias, ajuste responsivo do banner "Pedidos Pausados" / barra "Ver carrinho" e padronização ortográfica "Açaí" / "Antarctica").
- Sprint 28 concluída: implementado Painel Master / Super Admin de Franquias (`components/admin/super-admin-franchises.tsx`, `app/admin/super/page.tsx`, `app/admin/dashboard/page.tsx`, `lib/tenant.ts` e `lib/firebase.ts`), consolidando faturamento da rede, volume de pedidos e ticket médio por `tenantId` em tempo real via `onSnapshot` e permitindo ativar/suspender ou provisionar franquias no Firestore com design glassmorphism (cyan, violet, emerald).
- Sprint 29 concluída: estruturada a documentação executiva para portfólio em `README.md`, contendo visão executiva B2B/B2C, diagrama Mermaid end-to-end, detalhamento das 8 camadas de engenharia implementadas, dicionário de dados do dataset CSV para Power BI, árvore real de diretórios e guia de execução local.
- Sprint 30 concluída: realizada Auditoria Final de Produção e Preparação de Deploy (`.env.example`, `firestore.rules`, `firestore.indexes.json`, `.gitignore` e `lib/firebase.ts`), configurando regras de segurança multi-tenant com validação de schema para `products`, `orders`, `feedbacks`, `leads`, `coupons`, `loyalty` e `settings`, índices compostos para consultas por `tenantId` e suporte a variáveis `NEXT_PUBLIC_FIREBASE_*` para deploy na Vercel.
- O dashboard não implementa login. `firestore.rules` define `isAdmin()` como qualquer usuário autenticado. Não enfraquecer nem substituir regras sem decidir como identificar administradores.
- `NEXT_PUBLIC_WHATSAPP_NUMBER` ainda precisa ser configurada para habilitar o destino de checkout real.
- `npm run lint` e `npm run build` foram estabilizados e validados com sucesso no ESLint 9 (flat config via `eslint.config.mjs` incluindo `nextPlugin.flatConfig.coreWebVitals`).
- Auditoria npm em 2026-11-17: `npm audit --omit=dev` reportou 0 vulnerabilidades em produção; audit completo reportou 13 de severidade moderada em devDependencies exclusivas do `firebase-tools@^15.0.0` (sem downgrade destrutivo).
- `npx tsc --noEmit --incremental false`, `npm run lint` e `npm run build` passaram com exit code 0.
- O worktree contém alterações não commitadas de etapas anteriores e vários arquivos vazios não rastreados com nomes fragmentados. Não removê-los nem incluí-los em commits sem autorização.

## Próxima etapa sugerida para prompt

Antes de escrever Sprint 06, Gemini deve comparar os dois modelos de fonte de catálogo (menu estático local versus Firestore admin) e considerar a matriz de campos do Anota Aí acima. A prompt deve exigir leitura das categorias reais do Firestore e solicitar decisão do usuário se houver valores sem mapeamento seguro; também deve manter CVEs/autenticação fora da sprint, a menos que o usuário autorize explicitamente expandir o escopo.

Saída esperada do Gemini: apenas a prompt completa da próxima sprint, com objetivos testáveis, escopo explícito, critérios de aceitação e as cinco regras de memória/escopo/preservação/atualização RAG/commit semântico. Não implementar código nesta etapa sem pedido explícito.
