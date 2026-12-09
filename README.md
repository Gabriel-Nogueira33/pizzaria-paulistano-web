![Pizzaria Paulistano — Plataforma de Delivery](docs/cover-pizzaria.jpg)

# Pizzaria Paulistano — Plataforma de Delivery

Plataforma de delivery completa para pizzarias, com cardápio, carrinho, pagamento via Pix, painel do lojista, tela da cozinha (KDS) e exportação de dados para Power BI.

Projeto de portfólio — demonstração, sem vínculo com o estabelecimento.

**Demo ao vivo:** https://pizzaria-paulistano-web.vercel.app/

## Prints

![Cardápio de pizzas](docs/screenshots/catalogo-pizzas.png)

![Modal de pizza aberta](docs/screenshots/modal-pizza.png)

## O que o site faz

- **Cardápio digital** com 294 produtos em 11 categorias — pizzas por tamanho (broto e grande, até 3 sabores), fogazzas, esfihas, sorvetes, açaí, bebidas e mais
- **Carrinho** com adicionais, bordas, observações e cupons de desconto
- **Pagamento via Pix** (QR Code e copia e cola), cartão e dinheiro
- **Cashback de 5%** e programa de fidelidade vinculado ao WhatsApp ou CPF
- **Frete calculado por distância** (ou retirada no balcão)
- **Rastreio do pedido ao vivo** em 4 etapas, com notificação a cada mudança de status
- **Avaliação pós-entrega** (1 a 5 estrelas) com painel de satisfação no admin
- **Painel do lojista:** produtos, categorias, horários de funcionamento, cupons, motoboys e avaliações
- **KDS em tempo real:** quadro da cozinha (pendente → em preparo → saiu para entrega), impressão de comanda térmica e botão de confirmação no WhatsApp
- **Exportação de dados em CSV** pronta para análise no Power BI (faturamento, ticket médio, curva ABC, horários de pico)
- **Multi-tenant:** o mesmo sistema atende várias lojas, cada uma com seu cardápio, preços e configurações
- **PWA:** instalável no celular, funciona como aplicativo

## Tecnologias

Next.js 15 · React 19 · TypeScript · Tailwind CSS · Firebase (Firestore + Auth) · PWA

## Como rodar localmente

```bash
npm install
cp .env.example .env.local   # preencher com as chaves do Firebase
npm run dev                  # http://localhost:3000
```

Para popular o banco com dados de exemplo: `npm run seed`

## Principais rotas

| Rota | O que é |
| --- | --- |
| `/` | Vitrine pública (cardápio e carrinho) |
| `/landing` | Página institucional do projeto |
| `/admin/login` | Login do lojista |
| `/admin/dashboard` | Painel administrativo |
| `/admin/kds` | Tela da cozinha (KDS) |
| `/admin/analytics` | Relatórios e exportação para Power BI |
| `/admin/super` | Gestão de várias lojas (multi-tenant) |

## Autor

Gabriel Nogueira — [LinkedIn](https://www.linkedin.com/in/gabriel-nogueira33/) · [GitHub](https://github.com/Gabriel-Nogueira33)
