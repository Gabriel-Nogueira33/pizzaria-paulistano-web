/**
 * Seed de exemplo do Firestore — Pizzaria Paulistano (tenant "paulistano").
 *
 * Popula o Firestore com dados FICTÍCIOS de exemplo, apenas para exibir o
 * cardápio e testar o app. Não cria usuário admin, não cria pedidos,
 * avaliações, leads nem carteiras de fidelidade de clientes reais — esses
 * dados só passam a existir com o uso real da loja.
 *
 * Estrutura usada (a mesma que o app lê — ver lib/tenant.ts,
 * lib/categories.ts, lib/coupons.ts, lib/store-hours.ts e app/page.tsx):
 * - products/{seed-...}: catálogo, com tenantId, name, category (nome de
 *   exibição que o app mapeia para o slug da categoria), price em centavos,
 *   description, image e available.
 * - settings/categories, settings/delivery, settings/hours,
 *   settings/coupons e settings/loyalty: documentos de configuração do
 *   tenant "paulistano" (para esse tenant os IDs não levam sufixo).
 *
 * Idempotência: todos os documentos têm IDs fixos (prefixo "seed-") e são
 * gravados com setDoc, então rodar o script de novo apenas sobrescreve os
 * documentos de exemplo — não duplica nada. Atenção: se você editou esses
 * documentos de exemplo pelo painel admin, o seed vai sobrescrevê-los.
 *
 * Uso (ver README, seção 6.5):
 *   1. cp .env.example .env.local e preencha as variáveis NEXT_PUBLIC_FIREBASE_*.
 *   2. Crie o usuário administrador no Firebase Authentication (README 6.6)
 *      e informe SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD no .env.local.
 *      O script NÃO cria usuário nem senha — ele só autentica com o
 *      usuário que já existe, porque as regras do Firestore (firestore.rules)
 *      só permitem escrita para usuário autenticado.
 *   3. npm run seed
 *
 * Nenhuma chave ou credencial deve ser colocada neste arquivo: tudo vem do
 * ambiente (.env.local, que não é versionado).
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getFirestore, writeBatch } from "firebase/firestore";

const TENANT_ID = "paulistano";
const ENV_PATH = join(dirname(fileURLToPath(import.meta.url)), "..", ".env.local");

const REQUIRED_FIREBASE_VARS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
];

/** Lê o .env.local (se existir) sem sobrescrever variáveis já exportadas. */
function loadEnvFile() {
  if (!existsSync(ENV_PATH)) return;
  for (const line of readFileSync(ENV_PATH, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed
      .slice(separator + 1)
      .trim()
      .replace(/^"(.*)"$/, "$1")
      .replace(/^'(.*)'$/, "$1");
    if (!(key in process.env)) process.env[key] = value;
  }
}

function fail(message) {
  console.error(`\n[seed] ERRO: ${message}\n`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Dados de exemplo (fictícios). Preços em centavos, como o app espera.
// ---------------------------------------------------------------------------

const CATEGORIES = [
  {
    id: "pizzas",
    name: "Pizzas",
    icon: "🍕",
    description: "Pizzas grandes, salgadas e doces, de exemplo.",
    order: 1,
    type: "list",
    active: true,
  },
  {
    id: "fogazzas-salgadas",
    name: "Fogazzas Salgadas",
    icon: "🥟",
    description: "Fogazzas salgadas assadas na hora, de exemplo.",
    order: 2,
    type: "list",
    active: true,
  },
  {
    id: "bebidas",
    name: "Bebidas",
    icon: "🥤",
    description: "Refrigerantes e água para acompanhar, de exemplo.",
    order: 3,
    type: "list",
    active: true,
  },
];

const PRODUCTS = [
  {
    id: "seed-pizza-mussarela",
    name: "Pizza Mussarela (exemplo)",
    category: "Pizzas Grandes Salgadas",
    price: 4990,
    description: "Molho de tomate, mussarela e orégano.",
    available: true,
  },
  {
    id: "seed-pizza-calabresa",
    name: "Pizza Calabresa (exemplo)",
    category: "Pizzas Grandes Salgadas",
    price: 5490,
    description: "Calabresa, cebola, mussarela e orégano.",
    available: true,
  },
  {
    id: "seed-pizza-portuguesa",
    name: "Pizza Portuguesa (exemplo)",
    category: "Pizzas Grandes Salgadas",
    price: 5990,
    description: "Presunto, ovo, cebola, azeitona, mussarela e molho de tomate.",
    available: true,
  },
  {
    id: "seed-pizza-frango-catupiry",
    name: "Pizza Frango com Catupiry (exemplo)",
    category: "Pizzas Grandes Salgadas",
    price: 5990,
    description: "Frango desfiado, Catupiry, milho e mussarela.",
    available: true,
  },
  {
    id: "seed-pizza-chocolate",
    name: "Pizza de Chocolate (exemplo)",
    category: "Pizzas Grandes Doces",
    price: 5990,
    description: "Chocolate ao leite e granulado. Exemplo de item indisponível.",
    available: false,
  },
  {
    id: "seed-fogazza-queijo",
    name: "Fogazza de Queijo (exemplo)",
    category: "Fogazzas",
    price: 1890,
    description: "Fogazza assada recheada com queijo mussarela.",
    available: true,
  },
  {
    id: "seed-fogazza-calabresa",
    name: "Fogazza de Calabresa (exemplo)",
    category: "Fogazzas",
    price: 1990,
    description: "Fogazza assada recheada com calabresa e queijo.",
    available: true,
  },
  {
    id: "seed-bebida-refrigerante",
    name: "Refrigerante Lata 350 ml (exemplo)",
    category: "Bebidas",
    price: 690,
    description: "Refrigerante em lata de 350 ml, gelado.",
    available: true,
  },
];

const COUPONS = [
  {
    id: "seed-bemvindo10",
    tenantId: TENANT_ID,
    code: "BEMVINDO10",
    discountType: "percentage",
    discountValue: 10,
    minOrderValue: 5000,
    expiresAt: "2027-12-31",
    active: true,
  },
  {
    id: "seed-paulistano5",
    tenantId: TENANT_ID,
    code: "PAULISTANO5",
    discountType: "fixed",
    discountValue: 500,
    minOrderValue: 3000,
    expiresAt: "2027-12-31",
    active: true,
  },
];

const daySchedule = (day, label, enabled) => ({
  day,
  label,
  enabled,
  openTime: "18:00",
  closeTime: "23:30",
});

// Mesmo horário padrão do app (lib/store-hours.ts): fechado na segunda,
// aberto de terça a domingo, das 18:00 às 23:30.
const HOURS = {
  tenantId: TENANT_ID,
  mode: "auto",
  schedule: {
    monday: daySchedule("monday", "Segunda-feira", false),
    tuesday: daySchedule("tuesday", "Terça-feira", true),
    wednesday: daySchedule("wednesday", "Quarta-feira", true),
    thursday: daySchedule("thursday", "Quinta-feira", true),
    friday: daySchedule("friday", "Sexta-feira", true),
    saturday: daySchedule("saturday", "Sábado", true),
    sunday: daySchedule("sunday", "Domingo", true),
  },
};

const DELIVERY = {
  tenantId: TENANT_ID,
  couriers: [],
  neighborhoodFees: [
    { id: "seed-jardim-paulistano", neighborhood: "Jardim Paulistano", fee: 600 },
    { id: "seed-freguesia-do-o", neighborhood: "Freguesia do Ó", fee: 800 },
  ],
  updatedAt: new Date().toISOString(),
};

// ---------------------------------------------------------------------------
// Execução
// ---------------------------------------------------------------------------

async function main() {
  loadEnvFile();

  const missing = REQUIRED_FIREBASE_VARS.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    fail(
      `Faltam variáveis do Firebase no ambiente ou no .env.local: ${missing.join(", ")}. ` +
        `Copie .env.example para .env.local e preencha as variáveis NEXT_PUBLIC_FIREBASE_*.`,
    );
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    fail(
      "Defina SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD no .env.local com o e-mail e a senha " +
        "do usuário administrador já criado no Firebase Authentication (ver README, seção 6.6). " +
        "O seed não cria usuário nem senha.",
    );
  }

  console.log(`[seed] Tenant: ${TENANT_ID}`);
  console.log("[seed] Os documentos de exemplo (IDs com prefixo \"seed-\") serão sobrescritos se já existirem.");

  const app = initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    ...(process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID
      ? { databaseId: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID }
      : {}),
  });

  const auth = getAuth(app);
  const db = getFirestore(app);

  try {
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
  } catch (error) {
    fail(
      `Não foi possível autenticar com SEED_ADMIN_EMAIL. Verifique se o usuário administrador existe ` +
        `no Firebase Authentication e se a senha está correta (README, seção 6.6). Detalhe: ${error.code ?? error.message}`,
    );
  }

  const batch = writeBatch(db);

  for (const product of PRODUCTS) {
    const { id, ...data } = product;
    batch.set(doc(db, "products", id), {
      tenantId: TENANT_ID,
      image: "",
      meta: { seed: true },
      ...data,
    });
  }

  batch.set(doc(db, "settings", "categories"), { tenantId: TENANT_ID, categories: CATEGORIES });
  batch.set(doc(db, "settings", "delivery"), DELIVERY);
  batch.set(doc(db, "settings", "hours"), HOURS);
  batch.set(doc(db, "settings", "coupons"), { tenantId: TENANT_ID, coupons: COUPONS });
  // Sem carteiras de exemplo: a fidelidade só ganha carteiras com clientes reais.
  batch.set(doc(db, "settings", "loyalty"), { tenantId: TENANT_ID, wallets: {} });

  try {
    await batch.commit();
  } catch (error) {
    fail(
      `Falha ao gravar no Firestore (${error.code ?? error.message}). ` +
        `Confira as regras em firestore.rules e se o usuário autenticado tem permissão de escrita.`,
    );
  } finally {
    await signOut(auth);
  }

  console.log("[seed] Concluído com dados de exemplo (fictícios):");
  console.log(`[seed] - ${CATEGORIES.length} categorias em settings/categories`);
  console.log(`[seed] - ${PRODUCTS.length} produtos em products/`);
  console.log(`[seed] - ${COUPONS.length} cupons em settings/coupons`);
  console.log("[seed] - settings/delivery, settings/hours e settings/loyalty");
  console.log("[seed] Rode o seed novamente quando quiser restaurar os exemplos — nada será duplicado.");
}

main();
