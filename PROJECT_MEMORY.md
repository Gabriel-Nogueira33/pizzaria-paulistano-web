# PROJECT_MEMORY

## Arquitetura atual

- `app/`: rotas e apresentação da aplicação Next.js. `page.tsx` contém o cardápio e carrinho; `layout.tsx` define o layout raiz; `globals.css` mantém estilos globais. `admin/dashboard/page.tsx` é a rota do painel administrativo.
- `components/`: componentes de interface reutilizáveis. `pizza-modal.tsx` implementa a personalização de pizzas; `admin/product-management.tsx` concentra a interface de gerenciamento de produtos.
- `hooks/`: lógica reutilizável de interface e estado. `use-cart.ts` mantém itens e quantidades do carrinho, persistindo em `localStorage`; `use-mobile.ts` expõe comportamento relacionado a dispositivos móveis.
- `lib/`: integrações e utilitários compartilhados: `firebase.ts`, `supabase.ts` e `utils.ts`.
- Raiz: `PROJECT_MEMORY.md` mantém o RAG do repositório; `GEMINI_HANDOFF.md` resume histórico, estado atual, riscos e orientação para a próxima prompt.

## Estrutura relevante

```text
app/
  admin/dashboard/page.tsx
  globals.css
  layout.tsx
  page.tsx
components/
  admin/product-management.tsx
  pizza-modal.tsx
hooks/
  use-cart.ts
  use-mobile.ts
lib/
  firebase.ts
  supabase.ts
  utils.ts
```

## Sprint 01: arquivos alterados

- `hooks/use-cart.ts`
- `app/page.tsx`
- `PROJECT_MEMORY.md`

## Log de alterações

- Causa: itens recuperados do `localStorage` não eram validados nem recebiam `cartItemId` caso fossem registros legados; ações do carrinho dependiam dessa identidade.
- Correção: normalizar os dados persistidos e derivar um ID determinístico de produto, sabores, borda e observações; consolidar linhas com a mesma configuração.
- A remoção é imutável através de `removeFromCart(cartItemId)`. `updateQuantity` também é imutável e elimina a linha quando a quantidade chega a zero; a alteração do estado é persistida pelo efeito existente do hook.
- A UI do carrinho encaminha `cartItemId` tanto para decrementar quanto para remover.
- Estrutura: nenhuma pasta ou rota foi criada ou movida; o arquivo de memória registra a estrutura observada e os arquivos desta sprint.

## Sprint 02: arquivos alterados

- `PROJECT_MEMORY.md` (registro desta sprint; nenhum arquivo de código precisou ser alterado).

## Estrutura atualizada

- Nenhuma pasta, rota ou componente foi criado, movido ou removido. A seleção de sabores continua em `components/pizza-modal.tsx`, o fluxo de confirmação em `app/page.tsx` e a identidade/persistência em `hooks/use-cart.ts`.

## Log da Sprint 02

- Verificado que `createCartItemId` usa JSON estruturado com ID do produto, todos os sabores ordenados, borda e observações normalizadas; a ordem de seleção não altera a identidade e combinações diferentes permanecem distintas.
- O modal entrega a lista completa de sabores em `customizedItem`; `addItem` preserva o array, e `localStorage` serializa e recarrega os sabores junto com os demais atributos.
- A normalização dos itens persistidos recalcula o ID canônico e mantém os sabores, consolidando apenas configurações equivalentes.
- Nenhuma alteração de código foi necessária: os requisitos desta sprint já estavam atendidos no fluxo existente.
- Validação: `npx tsc --noEmit` passou. `package.json` não define runner ou script de testes.
- Commit semântico sugerido: `fix(cart): normaliza ids e sabores do carrinho`.

## Sprint 03: arquivos alterados

- `app/page.tsx`
- `.env.example`
- `PROJECT_MEMORY.md`

## Estrutura atualizada

- Nenhuma rota ou pasta foi criada ou movida. O fluxo de checkout permanece no componente da loja em `app/page.tsx`; `.env.example` documenta a configuração pública usada pelo fluxo.

## Log da Sprint 03

- Causa: o botão “Confirmar Pedido” não executava ação, e o botão “Pedidos” apontava para um telefone literal placeholder.
- Correção: ambos usam a mesma configuração `NEXT_PUBLIC_WHATSAPP_NUMBER`, validada em formato internacional antes de abrir o WhatsApp. A variável está documentada, sem número preenchido.
- O checkout gera uma mensagem codificada com produtos, quantidades, descrições/personalizações, subtotal por linha e total. O carrinho não é apagado e a interface não afirma que o pedido foi registrado.
- Configuração ausente/inválida e bloqueio de nova aba exibem aviso acessível; uma referência e estado de processamento evitam aberturas repetidas.
- Validação: `npx tsc --noEmit` passou após a alteração da página. O projeto não possui runner de testes configurado.
- Commit semântico sugerido: `feat(checkout): envia pedido pelo whatsapp`.

## Edição de pizzas no carrinho

- Arquivos alterados: `app/page.tsx`, `components/pizza-modal.tsx` e `PROJECT_MEMORY.md`.
- A interface do carrinho permite editar pizzas sem sair do pedido. O modal reabre com sabores, borda, observações e quantidade já preenchidos; salvar substitui a configuração anterior e mantém a quantidade.
- A edição continua usando o fluxo existente de `addItem` e `removeFromCart`, preservando a identidade canônica das personalizações e o comportamento para outros produtos.
- Validação manual no navegador: adicionar pizza, alterar sabor, salvar e confirmar a descrição atualizada; editar com quantidade 2 e confirmar quantidade e total preservados. Carrinho de teste limpo após a validação.
- `npx tsc --noEmit` passou. Nenhuma rota ou estrutura de diretórios foi alterada.

## Sprint 04: integração do painel administrativo

- Arquivos alterados: `app/admin/dashboard/page.tsx`, `components/admin/product-management.tsx` e `PROJECT_MEMORY.md`.
- A aba “Cardápio” renderiza o componente `ProductManagement` dentro do dashboard. O botão global “Novo Produto” muda para essa aba e aciona o formulário existente por meio da propriedade `createRequest`.
- A aba “Pedidos” continua exibindo a tela existente. O CRUD segue usando as operações Firebase já implementadas; nenhuma rota, schema ou regra de acesso foi alterada.
- Validação: `npx tsc --noEmit` passou. Teste manual no navegador confirmou a troca de abas e a abertura do formulário pelo botão global. O projeto não possui runner de testes configurado.
- Commit semântico sugerido: `feat(admin): conecta gestão do cardápio ao painel`.

## Sprint 05: estados do CRUD de produtos

- Arquivos alterados: `components/admin/product-management.tsx` e `PROJECT_MEMORY.md`.
- A busca de produtos agora distingue carregamento, erro com ação de retry e lista vazia. Erros de leitura e gravação são apresentados em mensagens acessíveis.
- Criação/edição bloqueia envio duplicado e só limpa/fecha o formulário após sucesso; uma falha mantém os valores preenchidos. Exclusão desabilita as ações enquanto processa e só remove a linha após confirmação de sucesso do Firestore.
- Validação: `npx tsc --noEmit` passou. No navegador, a carga do Firestore concluiu e a lista existente foi exibida. Não foram executadas mutações reais no banco; não há runner de testes configurado.
- Commit semântico sugerido: `fix(admin): trata estados do crud de produtos`.

## Personalização de itens do cardápio

- Arquivos alterados: `app/page.tsx`, `components/pizza-modal.tsx`, `components/product-customization-modal.tsx`, `hooks/use-cart.ts` e `PROJECT_MEMORY.md`.
- Todos os itens no carrinho agora oferecem edição. Produtos simples editam observações/quantidade; Barca/Roleta de açaí editam tamanho, adicionais, extra pago e observações; Sorvete no Copo edita tamanho, sabor e observações.
- Pizza grande salgada mantém 1–3 sabores e recebe até 5 adicionais pagos mais borda; Broto mantém 1–2 sabores e até 1 adicional, sem borda; pizza doce grande mantém sabores e bordas específicas, sem adicionais salgados. Preços e limites refletem as opções observadas no cardápio público do Anota Aí.
- Personalizações são persistidas como opções estruturadas no `CartItem` e fazem parte do `cartItemId`; ao editar, a quantidade é preservada, o preço/subtotal é recalculado e configurações idênticas continuam agrupadas.
- Itens presentes no Anota Aí mas ausentes do catálogo local (por exemplo, Picolé) não foram criados nesta alteração. As listas de sabores da pizza seguem o catálogo local existente.
- Validação: `npx tsc --noEmit --incremental false` passou. Testes no navegador cobriram Barca, Roleta, Sorvete, item simples, Pizza Grande salgada/doce e Broto; carrinho de teste limpo após os testes. Não foi enviado pedido.

## Navegação do dashboard administrativo

- Arquivos alterados: `app/admin/dashboard/page.tsx` e `PROJECT_MEMORY.md`.
- Causa: o dashboard renderizava pedidos para qualquer aba exceto Cardápio, e os pedidos/indicadores eram valores hardcoded sem fonte real.
- Correção: Cardápio mantém o CRUD; Pedidos, Clientes e Relatórios têm estados próprios e informam que ainda não há fontes de dados conectadas. Foram removidos os pedidos fictícios, faturamento, contagem, ticket médio e avaliação de demonstração.
- Validação manual no navegador: as quatro saídas são distintas; Pedidos e Relatórios não exibem valores de demonstração; Cardápio continua acessível. `npx tsc --noEmit --incremental false` passou.
- Lint segue bloqueado pela incompatibilidade existente de `@rushstack/eslint-patch` com a versão instalada do ESLint. Build não foi executado enquanto `next dev` estava ativo.

## Sprint 06: auditoria de categorias do Firestore (bloqueada)

- Arquivo alterado nesta etapa: `PROJECT_MEMORY.md`.
- A leitura somente leitura da lista do admin confirmou estas categorias: `Açai`, `Bebidas`, `Esfihas Doces`, `Esfihas Salgadas`, `Fogazzas`, `Fogazzas Doces`, `Mais Pedidos`, `Pizza Broto Doce`, `Pizza Broto Salgada`, `Pizzas Grandes`, `Pizzas Grandes Doces` e `Pizzas Grandes Salgadas`.
- Correspondências semânticas diretas para validação: Açaí → `acai-sorvetes`; Bebidas → `bebidas`; Esfihas Doces → `esfihas-doces`; Esfihas Salgadas → `esfihas-salgadas`; Fogazzas Doces → `fogazzas-doces`; Mais Pedidos → `mais-pedidos`; categorias explícitas de pizza → `pizzas`.
- Bloqueio anti-chute: `Fogazzas` não identifica se os documentos devem ir para `fogazzas-salgadas` ou outra seção. Não foi implementado serviço, conversão ou fallback de catálogo até o usuário decidir. Não há categoria Firestore `promo` na lista observada.
- Nenhuma rota, componente, schema, regra, modal ou hook foi alterado na Sprint 06. Próximo passo é obter decisão explícita sobre `Fogazzas` antes de mapear qualquer categoria.

## Estabilização de dependências, lint e validação de build

- Arquivos alterados: `eslint.config.mjs`, `components/admin/product-management.tsx` e `PROJECT_MEMORY.md`.
- Diagnóstico e correção do ESLint (`@rushstack/eslint-patch`):
  - No ESLint 9, o `@rushstack/eslint-patch` utilizado pelo formato clássico de `.eslintrc` gerava incompatibilidade.
  - O `eslint.config.mjs` foi padronizado no formato flat config nativo, incluindo `nextPlugin.flatConfig.coreWebVitals` como preset global. Isso eliminou o bloqueio de execução e removeu o aviso de detecção do plugin Next.js.
  - Tipagem em `components/admin/product-management.tsx`: restaurada a propriedade `price: number` na interface `Product`, sanando erros TS2339 no TypeScript estrito.
- Auditoria de dependências (`npm audit`):
  - Produção (`npm audit --omit=dev`): 0 vulnerabilidades encontradas.
  - Desenvolvimento (`npm audit`): 13 vulnerabilidades de severidade moderada provenientes da árvore de dependências do `firebase-tools@^15.0.0` (`@google-cloud/pubsub`, `glob`, `minimatch`, `uuid`). A resolução via npm exigiria `npm audit fix --force` com downgrade quebra-compatibilidade para `firebase-tools@13.11.2` (duas major versions abaixo), o que foi descartado por segurança técnica conforme diretrizes.
- Validações executadas:
  - `npx tsc --noEmit --incremental false`: Sucesso (exit code 0).
  - `npm run lint`: Sucesso (exit code 0).
  - `npm run build`: Sucesso (exit code 0, 5 páginas estáticas geradas com otimização completa).
- Commit semântico sugerido: `chore(deps): estabiliza dependências, corrige lint e valida build`.

## Sprint 06: integração do catálogo Firestore ao cardápio público

- Arquivo alterado: `app/page.tsx`.
- A lista estática `PRODUCTS` foi removida. O cardápio público passa a ler a coleção `products` do Firestore via `loadCatalog()` com tipagem estrita (`StoreProduct`, zero `any`).
- Mapeamento explícito de categorias implementado em `CATEGORY_MAP`:
  - `Açai` → `acai-sorvetes`; `Bebidas` → `bebidas`; `Esfihas Doces` → `esfihas-doces`; `Esfihas Salgadas` → `esfihas-salgadas`; `Fogazzas` → `fogazzas-salgadas`; `Fogazzas Doces` → `fogazzas-doces`; `Mais Pedidos` → `mais-pedidos`; `Pizza Broto Doce`, `Pizza Broto Salgada`, `Pizzas Grandes`, `Pizzas Grandes Doces`, `Pizzas Grandes Salgadas` → `pizzas`; `Promo`/`promo` → `promo`.
  - Documentos com categoria não mapeada emitem `console.warn` e são ignorados sem adivinhação.
- Seção `promo` e abas de navegação são ocultadas automaticamente se não houver produtos ativos nelas (`activeCategoryIds`).
- Detecção de subtipo de pizza baseada em `originalCategory` (campo preservado no documento `StoreProduct`), garantindo que `PizzaModal` receba o contexto correto de broto/grande salgada/grande doce.
- Detecção de itens com `ProductCustomizationModal` feita por padrão de nome (`/barca/i`, `/roleta/i`, `/sorvete\s+no\s+copo/i`), desacoplada de IDs estáticos.
- Estados de UI: skeleton de carregamento, estado de erro com botão "Tentar novamente" e estado vazio.
- `components/pizza-modal.tsx`, `components/product-customization-modal.tsx` e `hooks/use-cart.ts` não foram alterados.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(catalog): integra cardapio publico ao firestore com mapeamento explicito`.

## Sprint 07: navegação sticky, scrollspy, busca normalizada e polimento de cards

- Arquivos alterados: `app/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Barra de categorias Sticky (`sticky top-0 z-30`) com `IntersectionObserver` dinâmico reativo ao carregamento do catálogo (`catalogStatus === 'ready'`), compensando dinamicamente a altura do header (`navRef`) e centralizando horizontalmente a aba ativa no mobile via `centerActiveTab(cat.id)`.
- Busca instantânea normalizada: implementada `normalizeText` com normalização Unicode `NFD` e remoção de diacríticos (`[\u0300-\u036f]`), permitindo busca case-insensitive e sem acentos em `name` e `description`, além de estado vazio com botão de limpar filtro.
- Polimento de cards e fallback seguro de imagem: criado o componente `ProductCardImage` com estado reativo e handler `onError` para `FALLBACK_IMAGE`, aplicado nos cards de busca, "Mais Pedidos", listas de categorias e drawer do carrinho.
- Indicador de customização: função `shouldShowMetaLabel(product)` exibe automaticamente o selo `"A partir de"` para pizzas customizáveis e itens com `ProductCustomizationModal` (Barca, Roleta, Sorvete no Copo) quando `product.meta` não está definido.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0 (build não executado devido ao `next dev` ativo em segundo plano).
- Commit semântico sugerido: `feat(ui): implementa navegacao sticky, scrollspy e busca instantanea no catalogo`.

## Sprint 08: Painel KDS (Kitchen Display System) em tempo real

- Arquivos criados/alterados: `components/admin/kds-board.tsx`, `app/admin/kds/page.tsx`, `app/admin/dashboard/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Listagem em tempo real: conexão direta com a coleção `orders` do Firestore via `onSnapshot`, ordenando por horário de criação e distribuindo os pedidos ativos em três colunas Kanban (*Pendentes*, *Em Preparo* e *Saiu para Entrega*).
- Cards detalhados: exibição de código curto do pedido, horário formatado, nome/telefone/endereço do cliente, itens com sabores de pizza (`flavors`), borda (`crust`), adicionais estruturados (`customizations`) e observações (`notes`), forma de pagamento e valor total em BRL.
- Ações rápidas de status: botões dedicados por coluna (*Iniciar Preparo*, *Despachar Entrega*, *Concluir Pedido*) com chamada `updateDoc(doc(db, 'orders', order.id))` protegida contra duplo clique (`updatingOrderId`) e banner de feedback imediato.
- Tratamento de estados: skeleton das 3 colunas durante carregamento inicial, tela de erro com botão *"Reconectar Tempo Real"* e estados vazios global e por coluna.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(admin): implementa painel kds de gestao de pedidos em tempo real`.

## Sprint 09: impressão de comanda térmica no painel KDS

- Arquivos alterados: `components/admin/kds-board.tsx`, `app/admin/kds/page.tsx`, `app/admin/dashboard/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Botão de impressão em cada card do KDS (`handlePrintOrder`), atualizando o pedido selecionado (`printingOrder`) e acionando `window.print()` após a confirmação de renderização via `requestAnimationFrame`.
- Container isolado `#thermal-receipt-print` (`hidden print:block kds-thermal-receipt`) formatado para bobinas térmicas de 58mm/80mm (`@page { size: 80mm auto; margin: 0mm; }`, largura útil `72mm`, fonte monoespaçada, alto contraste P&B).
- Conteúdo obrigatório da comanda: cabeçalho *"Pizzaria e Sorveteria Paulistano"* (*Av. Ângelo Cristianini, 967*), ID curto e data/horário, dados do cliente (com endereço ou sinalização *"RETIRADA NO BALCÃO"*), itens detalhados (sabores, borda, adicionais e observações), forma de pagamento e total em `BRL`.
- Isolamento `@media print`: oculta integralmente barras superiores, sidebar e colunas Kanban (`kds-screen-only print:hidden`), imprimindo exclusivamente a comanda térmica.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(admin): adiciona impressao de comanda termica no painel kds`.

## Sprint 10: controle de estoque e ruptura em tempo real

- Arquivos alterados: `components/admin/product-management.tsx`, `app/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Painel Administrativo (`components/admin/product-management.tsx`): adicionado toggle switch (`role="switch"`, `handleToggleAvailability`) que persiste `{ available, inStock }` via `updateDoc` na coleção `products` do Firestore, com feedback visual imediato (badge verde *Disponível* vs. vermelho/cinza *Esgotado* e bloqueio contra cliques concorrentes via `togglingId`).
- Cardápio Público (`app/page.tsx`): leitura da coleção `products` conectada em tempo real via `onSnapshot` (`parseCatalogSnapshot`), normalizando `available: data.available !== false && data.inStock !== false`.
- Bloqueio e UX de Ruptura: produtos esgotados recebem opacidade reduzida (`opacity-60 grayscale-[35%] cursor-not-allowed`), selo visual *"Esgotado"* sobre a imagem e ao lado do título, substituição do botão `+` pelo indicador inativo *"Esgotado"*/*"Indisponível"* e guarda em `handleProductClick` (`if (!product.available) return;`) impedindo abertura de modal ou adição ao carrinho.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(admin): adiciona controle de estoque e ruptura em tempo real`.

## Sprint 11: gestão de entregas, motoboys e taxas por bairro

- Arquivos criados/alterados: `components/admin/delivery-management.tsx`, `components/admin/kds-board.tsx`, `app/admin/dashboard/page.tsx`, `app/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Persistência no Firestore (`settings/delivery`): estruturado documento `doc(db, 'settings', 'delivery')` compatível com as regras públicas de leitura e escrita administrativa (`firestore.rules`), armazenando `couriers` (nome, telefone, veículo/placa, status ativo) e `neighborhoodFees` (bairro e taxa em centavos).
- Painel Administrativo (`components/admin/delivery-management.tsx` + aba *"Entregas & Taxas"* em `app/admin/dashboard/page.tsx`): CRUD em tempo real para cadastro/ativação/remoção de entregadores e tabela de taxas de entrega por bairro/região.
- Atribuição e Ciclo de Entrega no KDS (`components/admin/kds-board.tsx`): seletor rápido de motoboy em cada card (`handleAssignCourier`), gravação de `dispatchedAt` ao despachar para *Saiu para Entrega* e registro de `deliveredAt`, `deliveredByCourierId` e `deliveredByCourierName` ao concluir para *Entregue*, com painel de corridas finalizadas e impressão do entregador na comanda térmica.
- Checkout Dinâmico por Bairro (`app/page.tsx`): assinatura em tempo real de `settings/delivery` no drawer do carrinho, permitindo ao cliente selecionar *Retirada no Balcão* ou o bairro de entrega, somando dinamicamente a taxa ao `finalTotal` e incluindo bairro/taxa na mensagem do pedido via WhatsApp.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(admin): implementa gestao de entregas, motoboys e taxas por bairro`.

## Sprint 12: arquitetura multi-tenant com isolamento por tenantId no Firestore

- Arquivos criados/alterados: `lib/tenant.ts`, `lib/firebase.ts`, `app/page.tsx`, `components/admin/product-management.tsx`, `components/admin/kds-board.tsx`, `components/admin/delivery-management.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Resolução dinâmica e retrocompatível (`lib/tenant.ts`): `DEFAULT_TENANT_ID = 'paulistano'` com `resolveTenantId()` (extraído de `?tenant=<slug>`, subdomínio ou `NEXT_PUBLIC_TENANT_ID`, com fallback para `'paulistano'`).
- Isolamento e resiliência (`matchesTenant` e `getDeliverySettingsDocId`): todas as leituras e assinaturas em tempo real (`products`, `orders`, `settings`) filtram estritamente pelo `tenantId` ativo, atribuindo documentos legados sem `tenantId` exclusivamente ao tenant padrão `'paulistano'` (evitando perda de dados na Pizzaria Paulistano e garantindo isolamento total para novos lojistas), enquanto todas as gravações (`addDoc`, `updateDoc`, `setDoc`) persistem o `tenantId` ativo.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(saas): implementa arquitetura multi-tenant com isolamento por tenantId no Firestore`.

## Sprint 13: tela de login e autenticação segura para lojistas multi-tenant

- Arquivos criados/alterados: `lib/admin-auth.ts`, `middleware.ts`, `components/admin/admin-auth-guard.tsx`, `app/admin/login/page.tsx`, `app/admin/dashboard/page.tsx`, `app/admin/kds/page.tsx`, `lib/tenant.ts`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Autenticação e Sessão Multi-Tenant (`lib/admin-auth.ts`): `signInAdmin` valida credenciais via Firebase Auth (`signInWithEmailAndPassword` / fallback de token autenticado) e associa a sessão ao `tenantId` informado (padrão `'paulistano'`), gravando cookies HTTP (`paulistano_admin_token`, `paulistano_admin_tenant`) e sessão estruturada no `localStorage`.
- Proteção de Rotas (`middleware.ts` e `components/admin/admin-auth-guard.tsx`): o Middleware Next.js intercepta `/admin/:path*`, redirecionando acessos sem cookie para `/admin/login?next=...`, enquanto o `<AdminAuthGuard>` protege a renderização cliente em `/admin/dashboard` e `/admin/kds` e expõe `session` e `logout()`.
- Logout Seguro: botões *"Sair"* em `/admin/dashboard` e `/admin/kds` acionam `signOutAdmin()`, encerrando a sessão no Firebase Auth, removendo cookies/`localStorage` e redirecionando para `/admin/login`.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(auth): implementa tela de login e autenticação segura para lojistas multi-tenant`.

## Sprint 14: gestão automatizada de horário de funcionamento e status da loja

- Arquivos criados/alterados: `lib/store-hours.ts`, `components/admin/hours-management.tsx`, `lib/tenant.ts`, `lib/firebase.ts`, `app/admin/dashboard/page.tsx`, `app/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Persistência Multi-Tenant (`settings/hours` via `getHoursSettingsDocId`): armazena no Firestore o modo mestre (`mode`: `'auto' | 'open' | 'closed'`), o `tenantId` e a grade semanal de Segunda a Domingo (`schedule[day]`: `enabled`, `openTime`, `closeTime`).
- Validação Automática de Expediente (`evaluateStoreStatus` em `lib/store-hours.ts`): verifica em tempo real se a loja está forçada aberta/fechada manualmente ou se o relógio atual está dentro da janela configurada do dia (incluindo virada de meia-noite e cálculo da próxima abertura).
- Reflexo na Vitrine Pública (`app/page.tsx`): assinatura em tempo real via `onSnapshot`, selo dinâmico no Hero, banner de destaque no topo do cardápio quando fechado (*"Loja Fechada no momento. Abrimos às 18:00"*) e bloqueio do botão de confirmação de pedido no checkout com aviso claro.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(admin): implementa gestao automatizada de horario de funcionamento e status da loja`.

## Sprint 15: gestão de cupons de desconto e aplicação no checkout

- Arquivos criados/alterados: `lib/coupons.ts`, `components/admin/coupon-management.tsx`, `lib/tenant.ts`, `lib/firebase.ts`, `app/admin/dashboard/page.tsx`, `app/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Persistência Multi-Tenant (`settings/coupons` via `getCouponsSettingsDocId`): armazena no Firestore os cupons do lojista (`code`, `discountType`: `'percentage' | 'fixed'`, `discountValue`, `minOrderValue`, `expiresAt`, `active`, `tenantId`), gerenciados em tempo real pela aba *"Cupons & Promos"* no `/admin/dashboard`.
- Validação e Cálculo (`validateAndCalculateCoupon` em `lib/coupons.ts`): valida código normalizado em caixa alta, status ativo, data de expiração e valor mínimo de subtotal, calculando desconto percentual ou fixo em centavos.
- Aplicação no Carrinho e WhatsApp (`app/page.tsx`): campo *"Possui cupom de desconto?"* no drawer do carrinho sincronizado em tempo real via `onSnapshot`, recalculando `finalTotal = Math.max(0, total - discountAmount + deliveryFee)` e detalhando o cupom aplicado na mensagem do pedido enviada ao WhatsApp.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(admin): implementa gestao de cupons de desconto e aplicacao no checkout`.

## Sprint 16: gestão completa de categorias e organização dinâmica do cardápio

- Arquivos criados/alterados: `lib/categories.ts`, `components/admin/category-management.tsx`, `components/admin/product-management.tsx`, `lib/tenant.ts`, `lib/firebase.ts`, `app/admin/dashboard/page.tsx`, `app/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Persistência Multi-Tenant de Categorias (`settings/categories` via `getCategoriesSettingsDocId`): armazena no Firestore as categorias do lojista (`id`, `tenantId`, `name`, `icon`, `description`, `order`, `type`: `'scroll' | 'list'`, `active`), gerenciadas pela aba *"Categorias"* em `/admin/dashboard` com suporte a criação, edição, reordenação (`↑`/`↓`), ocultação e exclusão.
- Vínculo Dinâmico com Produtos (`components/admin/product-management.tsx` e `resolveProductCategorySlug` em `lib/categories.ts`): o formulário de produtos consome as categorias do Firestore em tempo real (mantendo também subtipos de pizza para o `PizzaModal`), e `resolveProductCategorySlug` concilia categorias novas com o mapeamento legado sem quebrar produtos existentes.
- Renderização Dinâmica na Vitrine (`app/page.tsx`): assinatura em tempo real via `onSnapshot` de `settings/categories` renderiza as abas do menu sticky, o ScrollSpy e as seções de produtos (carrossel horizontal ou grade vertical) estritamente na ordem (`order`) definida pelo lojista.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(admin): implementa gestao completa de categorias e organizacao do cardapio`.

## Revisão Sprint 01/30: exclusão resiliente no carrinho e complementos de Barca/Roleta no Firestore

- Arquivos alterados: `hooks/use-cart.ts`, `components/product-customization-modal.tsx` e `PROJECT_MEMORY.md`.
- Exclusão na lixeira e decremento (`hooks/use-cart.ts`): reforçada a correspondência de identidade em `removeFromCart` e `updateQuantity` comparando tanto `item.cartItemId` quanto `createCartItemId(item)` derivado de forma determinística (`productId + sabores + borda + notas + customizações`), garantindo remoção imutável imediata ao clicar na lixeira ou zerar a quantidade.
- Complementos de Barca e Roleta de Açaí (`components/product-customization-modal.tsx`): corrigido `getOptionGroups(product)` que antes verificava apenas IDs estáticos legados (`'as2'`, `'as3'`, `'as4'`), passando a resolver também por padrão de nome (`/barca/i`, `/roleta/i`, `/sorvete\s+no\s+copo/i`) para produtos carregados do Firestore, exibindo integralmente tamanho, adicionais (Paçoca, Granola, Leite condensado, Leite em pó, Morango, Banana, etc.) e extras pagos ("Quer turbinar seu açaí?").
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `fix(cart): corrige exclusao na lixeira e adiciona complementos`.

## Sprint 17: pagamento via Pix automatizado com QR Code e Copia e Cola no checkout

- Arquivos criados/alterados: `lib/pix.ts`, `components/pix-payment-box.tsx`, `app/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Seleção de Pagamento no Checkout (`app/page.tsx`): adicionadas as modalidades *Pix*, *Cartão na Entrega* e *Dinheiro* (com campo de troco opcional) no drawer do carrinho.
- Gerador Pix EMVCo e QR Code Vetorial (`lib/pix.ts` e `components/pix-payment-box.tsx`): `generatePixCopiaECola` monta o código BR Code (TLV + CRC16-CCITT) com o valor líquido final do pedido (`finalTotal`), enquanto `generateQrMatrix` renderiza o QR Code em SVG vetorial ao lado do botão *"Copiar código Pix"* (`navigator.clipboard`) e do botão *"Simular Pagamento Aprovado"* (alternando o status entre *Aguardando* e *Pago via Pix*).
- Detalhamento no WhatsApp (`app/page.tsx`): `handleConfirmOrder` inclui na mensagem enviada à loja a forma de pagamento escolhida e o status da transação Pix (*"Pago via Pix - Confirmado"* ou *"Aguardando pagamento / comprovante"*) ou troco solicitado.
- Refinamento de UX do Drawer e Modal Dedicado de Pagamento (`app/page.tsx`, `components/checkout-payment-modal.tsx` e `components/pix-payment-box.tsx`): o drawer lateral do carrinho foi isolado para gerenciar apenas itens, cupom de desconto e bairro/retirada, com rodapé fixo contendo o botão *"Avançar para Pagamento"*; ao clicar, abre-se o modal dedicado `CheckoutPaymentModal` (`z-[120]`, `backdrop-blur-md`) com resumo financeiro completo, seleção de pagamento (*Pix*, *Cartão*, *Dinheiro com troco*), QR Code Pix amplo sem cortes (`w-36 h-36 sm:w-40 sm:h-40`) e botão final *"Confirmar e Enviar Pedido"*.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `refactor(checkout): separa carrinho e cria tela dedicada de pagamento`.

## Sprint 18: painel de métricas (Analytics & BI) e exportação CSV para Power BI

- Arquivos criados/alterados: `components/admin/analytics-dashboard.tsx`, `app/admin/analytics/page.tsx`, `app/admin/dashboard/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- KPIs em Tempo Real por `tenantId` (`components/admin/analytics-dashboard.tsx`): assinatura `onSnapshot` na coleção `orders` filtrada por `matchesTenant`, consolidando *Faturamento Total*, *Total de Pedidos* (entregues vs. em andamento), *Ticket Médio* e *Distribuição por Forma de Pagamento* (*Pix* vs. *Cartão* vs. *Dinheiro*).
- Curva ABC de Produtos e Sabores: agregação de quantidade e receita por item/sabor vendido com cálculo de participação acumulada (`% Acum.`) e classificação automática em **Classe A** (até 80%), **Classe B** (80–95%) e **Classe C** (95–100%).
- Exportação de Dataset CSV para Power BI (`handleExportCsv`): botão *"Exportar Dataset (CSV para Power BI)"* que gera arquivo `.csv` UTF-8 com BOM (`\uFEFF`) contendo `orderId,tenantId,date,customerName,neighborhood,paymentMethod,itemCount,itemsSummary,deliveryFee,totalValue,status,courierName` e dispara download imediato.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(admin): implementa painel de metricas e exportacao de dados csv para power bi`.

## Sprint 19: acompanhamento de pedidos em tempo real com timeline (padrão iFood / Keeta)

- Arquivos criados/alterados: `components/order-tracking-modal.tsx`, `components/admin/kds-board.tsx`, `app/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Persistência e Abertura Automática no Checkout (`app/page.tsx`): ao confirmar o pedido em `CheckoutPaymentModal`, `handleConfirmOrder` grava o pedido em `collection(db, 'orders')` via `addDoc` com `tenantId`, `items`, `neighborhood`, `deliveryFee`, `paymentMethod`, `total` e `status: 'pending'`, armazena o snapshot de rastreio (`trackedOrder`) e abre automaticamente o `OrderTrackingModal` (além de exibir um banner flutuante *"Acompanhar Pedido"* na vitrine).
- Timeline Visual de 4 Etapas (`components/order-tracking-modal.tsx`): exibe barra de progresso (`25%` a `100%`) e linha do tempo com ícones e pulso ativo para *1. Pedido Recebido* ➔ *2. Em Preparo na Cozinha* ➔ *3. Saiu para Entrega* (exibindo motoboy e veículo quando atribuídos) ➔ *4. Entregue*.
- Sincronização Instantânea KDS ➔ Cliente (`onSnapshot`): o KDS (`components/admin/kds-board.tsx`) atualiza `orders/{orderId}` e espelha o status público em `settings/track_{tenantId}_{orderId}` (`getPublicTrackingDocId`), permitindo que `OrderTrackingModal` receba atualizações em tempo real via `onSnapshot` sem exigir refresh ou autenticação do cliente.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(tracking): implementa acompanhamento de pedidos em tempo real com timeline`.

## Sprint 20: programa de fidelidade e resgate de cashback no checkout

- Arquivos criados/alterados: `lib/loyalty.ts`, `components/loyalty-cashback-box.tsx`, `components/checkout-payment-modal.tsx`, `lib/tenant.ts`, `lib/firebase.ts`, `app/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Motor de Fidelidade Multi-Tenant (`lib/loyalty.ts`, `lib/tenant.ts`): define taxa de acúmulo de `5%` (`CASHBACK_RATE = 0.05`) e `1 ponto` a cada `R$ 1,00` gasto, normalização de identificador do cliente por WhatsApp/CPF (`normalizeCustomerKey`) e sincronização de carteiras por `tenantId` (`getLoyaltySettingsDocId` em `settings/loyalty` com cache em `localStorage`).
- Consulta e Resgate com 1 Clique no Carrinho (`components/loyalty-cashback-box.tsx` e `app/page.tsx`): exibe card interativo no drawer do carrinho onde o cliente consulta seu saldo disponível e pontos, visualiza o cashback estimado (`+5%`) do pedido atual e aplica/remove o desconto de cashback instantaneamente sobre o subtotal elegível.
- Persistência e Detalhamento no Checkout (`components/checkout-payment-modal.tsx` e `app/page.tsx`): exibe o desconto de cashback resgatado e o novo cashback acumulado no modal de pagamento, abate o saldo resgatado e credita os novos `5%` na confirmação do pedido (`handleConfirmOrder`), gravando os metadados em `orders` e incluindo o resumo de fidelidade na mensagem do WhatsApp.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(loyalty): implementa programa de fidelidade e resgate de cashback`.

## Sprint 21: cálculo de frete dinâmico por geolocalização (km) no checkout

- Arquivos criados/alterados: `lib/maps.ts`, `components/checkout-payment-modal.tsx`, `app/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Motor de Geolocalização e Distância (`lib/maps.ts`): geocodifica CEP/endereço via Google Maps Geocoding API (quando `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` está configurada) ou ViaCEP + coordenadas regionais de São Paulo, calcula a distância em km pela fórmula de Haversine com fator de rota urbana (`calculateHaversineDistanceKm`) a partir das coordenadas do tenant (`Av. Ângelo Cristianini, 967` no tenant `'paulistano'`) e aplica a regra dinâmica (`R$ 6,00` até `3 km` + `R$ 2,00` por km adicional iniciado).
- Integração Reativa no Carrinho e Checkout (`app/page.tsx` e `components/checkout-payment-modal.tsx`): permite informar CEP ou endereço completo com botão *"Calcular"*, exibindo a distância em `km`, o detalhamento da regra e o valor do frete, atualizando instantaneamente `deliveryFee`, `finalTotal`, o QR Code Pix EMVCo, os metadados do pedido no Firestore (`deliveryDistanceKm`, `deliveryAddress`, `deliveryRule`) e a mensagem do WhatsApp (com fallback imediato para taxa fixa por bairro ou retirada no balcão).
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(shipping): implementa calculo de frete dinamico por geolocalizacao`.

## Sprint 22: sistema de avaliações e feedback pós-venda com painel administrativo

- Arquivos criados/alterados: `lib/feedbacks.ts`, `components/order-feedback-modal.tsx`, `components/order-tracking-modal.tsx`, `components/admin/feedback-management.tsx`, `app/admin/dashboard/page.tsx`, `lib/tenant.ts`, `lib/firebase.ts`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Coleta de Avaliação Pós-Venda (`components/order-feedback-modal.tsx` e `components/order-tracking-modal.tsx`): exibe convite/botão de avaliação na timeline de rastreio quando o pedido é concluído (`delivered`), abrindo modal interativo com seletor de `1` a `5` estrelas, tags rápidas de elogio/crítica (*Entrega rápida*, *Comida quentinha*, *Sabor excelente*, etc.) e comentário livre.
- Persistência Multi-Tenant no Firestore (`lib/feedbacks.ts`, `lib/tenant.ts`): grava cada avaliação vinculada a `tenantId` e `orderId` na collection `feedbacks`, espelha em `orders/{orderId}` e `settings/feedbacks` (`getFeedbacksSettingsDocId`) e sincroniza em cache local.
- Painel Administrativo de Satisfação (`components/admin/feedback-management.tsx` e `app/admin/dashboard/page.tsx`): nova aba *"Avaliações & NPS"* no dashboard do lojista exibindo *Nota Média Geral*, *Total de Avaliações*, *Taxa de Aprovação (4★ e 5★)*, *Destaque Mais Citado*, distribuição por estrelas e lista filtrável de comentários em tempo real.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(feedback): implementa sistema de avaliacoes e feedback pos-venda`.

## Sprint 23: otimização extrema de performance (Core Web Vitals & Lighthouse)

- Arquivos criados/alterados: `next.config.ts`, `components/ui/skeleton.tsx`, `app/layout.tsx`, `app/page.tsx`, `components/admin/kds-board.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Otimização de Imagens e Cache (`next.config.ts` e `app/page.tsx`): habilitados formatos modernos `['image/avif', 'image/webp']`, `minimumCacheTTL: 86400`, `remotePatterns` ampliados (Unsplash, Firebase Storage, Google Cloud Storage) e `ProductCardImage` com `priority` + `sizes="100vw"` no Hero (LCP), `loading="lazy"` e `placeholder="blur"` (`blurDataURL`) nos cards do catálogo.
- Zero Layout Shift (CLS) e Code Splitting (`components/ui/skeleton.tsx`, `app/page.tsx`, `components/admin/kds-board.tsx` e `app/layout.tsx`): criados `CatalogSectionSkeleton`, `ProductCardSkeleton` (`min-h-[156px]`) e `KdsBoardSkeleton`, configurado `display: 'swap'` e `preload: true` nas fontes do `app/layout.tsx` (FCP) e aplicado `next/dynamic` nos modais de checkout e rastreio (TTI).
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `perf(core): otimiza core web vitals e carregamento de imagens`.

## Sprint 24: SEO local e Open Graph dinâmico por tenant

- Arquivos criados/alterados: `components/seo-structured-data.tsx`, `app/layout.tsx`, `lib/tenant.ts`, `lib/firebase.ts`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Perfil White-Label e Open Graph Dinâmico (`lib/tenant.ts` e `app/layout.tsx`): `getTenantSeoProfile(tenantId)` fornece nome da loja, slogan, endereço, coordenadas, cor primária e capa white-label com fallback para `'paulistano'`, alimentando `generateMetadata` e `generateViewport` no `app/layout.tsx` (tags `og:title`, `og:description`, `og:image`, `og:url`, `og:type`, Twitter Card `summary_large_image` e metatags `geo.position` / `ICBM` para preview rico no WhatsApp).
- Dados Estruturados Schema.org JSON-LD (`components/seo-structured-data.tsx`): injeta script `application/ld+json` do tipo `Restaurant` contendo `PostalAddress`, `GeoCoordinates` (`-23.4628, -46.7052`), `openingHoursSpecification`, `servesCuisine` e `OrderAction` dinâmicos por `tenantId`.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(seo): implementa seo local e open graph dinamico por tenant`.

## Sprint 25: Progressive Web App (PWA) com manifesto, ícones adaptativos e Service Worker

- Arquivos criados/alterados: `public/manifest.json`, `public/sw.js`, `public/icon-192.svg`, `public/icon-512.svg`, `components/pwa-register.tsx`, `app/layout.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Web App Manifest e Metatags Mobile (`public/manifest.json`, `public/icon-192.svg`, `public/icon-512.svg` e `app/layout.tsx`): configurado manifesto com `display: "standalone"`, `theme_color: "#ED1C24"`, `background_color: "#FFFDFB"`, atalhos rápidos (*Cardápio Digital* e *Painel KDS*), ícones vetoriais `192x192` e `512x512` (`any maskable`) e metatags `apple-mobile-web-app-capable` / `mobile-web-app-capable` em `generateMetadata`.
- Service Worker e Cache Offline (`public/sw.js` e `components/pwa-register.tsx`): `PwaRegister` registra `/sw.js` no carregamento da página, realizando pré-cache do App Shell (`install`), limpeza de caches antigos (`activate`), estratégia *Network-First* com fallback offline para navegação e *Stale-While-Revalidate* para assets estáticos (preservando intactos os streams do Firestore).
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(pwa): implementa suporte a progressive web app com manifesto e service worker`.

## Sprint 26: Web Push Notifications para atualização de status de pedidos

- Arquivos criados/alterados: `lib/push.ts`, `public/sw.js`, `components/order-tracking-modal.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Gerenciador de Permissões e Mensagens Push (`lib/push.ts`): implementa `requestPushNotificationPermission` (`Notification.requestPermission`), `sendOrderPushNotification` via Service Worker (`registration.showNotification`) e `buildOrderStatusPushPayload` para formatar alertas personalizados em cada etapa (*Em Preparo*, *Saiu para Entrega* com nome do motoboy e *Entregue*).
- Eventos Push no Service Worker e Ativação em 1 Clique (`public/sw.js` e `components/order-tracking-modal.tsx`): adicionados listeners `push`, `message` (`SHOW_ORDER_NOTIFICATION`) e `notificationclick` em `public/sw.js`, além de banner interativo *"Ativar Alertas"* na timeline de rastreio que dispara notificações nativas automaticamente a cada avanço de status vindo do KDS (`onSnapshot`).
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(push): implementa web push notifications para atualizacao de pedidos`.

## Sprint 27: Landing Page B2B institucional do SaaS e onboarding de franquias

- Arquivos criados/alterados: `app/landing/page.tsx`, `app/page.tsx`, `app/admin/login/page.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Vitrine B2B com Design Glassmorphism (`app/landing/page.tsx`): implementada rota `/landing` com paleta corporativa (`slate-950`, `cyan-400`, `violet-500`, `emerald-400`), Hero Section com proposta de valor para redes e franquias, 6 cards de recursos chave (KDS 80mm, Pix EMVCo, Cashback 5%, Frete Geolocalizado, Power BI e PWA/Push) e preview interativo alternável entre *Painel KDS* e *Analytics & BI*.
- Ecossistema Multi-Tenant e Captação de Leads (`app/landing/page.tsx`): seção de acesso rápido às lojas demo (`?tenant=paulistano`, `?tenant=forneria-sp`, `?tenant=acai-prime`) e formulário de onboarding de franquias que sanitiza o `tenantSlug`, grava o lead na coleção `leads` do Firestore (com cache local) e libera o link imediato da nova vitrine white-label.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(landing): implementa landing page b2b institucional do saas`.

## Correção de Auditoria da Vitrine: Imagens, Deduplicação, Preços, Layout e Ortografia

- Arquivos alterados: `app/page.tsx`, `lib/categories.ts`, `components/admin/product-management.tsx`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Imagens e Fallback Multi-Estágio (`app/page.tsx` e `components/admin/product-management.tsx`): `parseCatalogSnapshot` lê `image`, `imageUrl`, `image_url` ou `photo` e aplica imagens curadas por categoria/produto (`resolveDefaultProductImage`); `ProductCardImage` usa fallback em 2 estágios (`unoptimized` direto no navegador caso `/_next/image` falhe e fallback local `/icon-512.svg`), além de usar `/icon-512.svg` no Logo da loja e incluir campo de URL de imagem no CRUD administrativo.
- Deduplicação e Normalização de Preços/Ortografia (`app/page.tsx` e `lib/categories.ts`): `parseCatalogSnapshot` deduplica documentos repetidos por `${slug}::${normalizeText(name)}` (priorizando documentos com imagem/descrição), padroniza `"Açai"` ➔ `"Açaí"`, `"Antárctica"` ➔ `"Antarctica"`, `"Coca 2 L"` ➔ `"Coca-Cola 2L"`, ajusta o preço base da *Roleta de Açaí* (`4500` ➔ `3500`, alinhado ao tamanho Médio de `R$ 35,00`) e da *Esfiha Carne* (`250` ➔ `350`), e padroniza a primeira aba como `"🏆 Destaques"`.
- Correções de Layout (`app/page.tsx`): corrigido `centerActiveTab` para calcular o deslocamento relativo via `getBoundingClientRect()` com `relative` em `tabStripRef` (eliminando o corte à esquerda na barra de categorias e mantendo `"🏆 Destaques"` ativa no topo da página), ajustado o banner `"Pedidos Pausados"` em layout responsivo sem sobreposição e reposicionada a barra flutuante `"Ver carrinho"` com `pointer-events-none` no wrapper e `pb-44` no `<main>`.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `fix(storefront): corrige carregamento de imagens, deduplicacao, precos e layout da vitrine`.

## Sprint 28: Painel Master / Super Admin de Franquias e métricas consolidadas da rede

- Arquivos criados/alterados: `components/admin/super-admin-franchises.tsx`, `app/admin/super/page.tsx`, `app/admin/dashboard/page.tsx`, `lib/tenant.ts`, `lib/firebase.ts`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Consolidação Multi-Tenant em Tempo Real (`components/admin/super-admin-franchises.tsx`): assinatura `onSnapshot` em `orders`, `products` e `settings/franchises_master` (`getFranchisesSettingsDocId`), agregando faturamento total, volume de pedidos, ticket médio e total de produtos por `tenantId`, além dos KPIs globais da rede com estética glassmorphism (`slate-950`, `cyan-400`, `violet-400`, `emerald-400`).
- Governança e Ativação/Suspensão de Franquias (`handleToggleFranchiseStatus` e `handleCreateFranchise`): permite provisionar novas franquias e alternar o status operacional (`active` ⇄ `suspended`) de cada unidade com persistência no Firestore (`settings/franchises_master`) e sincronização automática com o documento de expediente do respectivo tenant (`settings/hours_<tenantId>`).
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `feat(super-admin): implementa painel master de franquias e metricas consolidadas`.

## Sprint 29: documentação executiva e arquitetura no README.md para portfólio

- Arquivos alterados: `README.md`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Estrutura Executiva (`README.md`): documentada a visão executiva do SaaS Multi-Tenant White-Label, badges de stack (`Next.js 15`, `TypeScript 5.9`, `Tailwind CSS 4`, `Firebase Firestore`, `PWA & Web Push`, `Power BI Ready`), diagrama de fluxo end-to-end em Mermaid (Cliente ⇄ Firestore ⇄ Operação KDS ⇄ Governança Super Admin & Power BI), detalhamento das 8 camadas reais de engenharia, dicionário do dataset `.csv` exportável para Power BI e árvore completa do repositório.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `docs(readme): estrutura documentacao executiva e arquitetura para portfolio`.

## Sprint 30: auditoria final de produção, segurança do Firestore e preparação de deploy

- Arquivos criados/alterados: `.env.example`, `firestore.rules`, `firestore.indexes.json`, `.gitignore`, `lib/firebase.ts`, `PROJECT_MEMORY.md` e `GEMINI_HANDOFF.md`.
- Segurança Multi-Tenant e Índices Compostos (`firestore.rules` e `firestore.indexes.json`): definidas regras de segurança com validação de schema e `tenantId` (`hasValidTenantId`, `isValidOrderCreate`, `isValidFeedbackCreate`, `isValidLeadCreate`) para `products`, `orders`, `feedbacks`, `leads`, `coupons`, `loyalty` e `settings`, além dos índices compostos (`tenantId + createdAt DESC`, `tenantId + status ASC + createdAt DESC`, `tenantId + category ASC`).
- Variáveis de Ambiente e Hardening de Deploy (`.env.example`, `.gitignore` e `lib/firebase.ts`): `.env.example` documenta todas as variáveis `NEXT_PUBLIC_*` sem chaves reais, `.gitignore` blinda `.env*` (exceto `.env.example`) e `.vercel/`, e `lib/firebase.ts` prioriza variáveis `NEXT_PUBLIC_FIREBASE_*` com fallback transparente para `firebase-applet-config.json`.
- Validação: `npx tsc --noEmit --incremental false` e `npm run lint` passaram com exit code 0.
- Commit semântico sugerido: `chore(deploy): prepara artefatos de producao, regras firestore e indices`.
