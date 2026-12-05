/**
 * POST /api/orders — valida e grava um pedido no servidor.
 *
 * Recalcula subtotal, cupom (incluindo primeira compra e 1 uso por mês
 * por cliente), frete e cashback a partir do Firestore; o total calculado
 * no cliente nunca é aceito sem revalidação. Grava o pedido com
 * `validatedBy: 'server'` e atualiza a carteira de fidelidade.
 *
 * Sem a conta de serviço do Firebase configurada (veja
 * docs/ADMIN_SETUP.md), responde 503 com
 * `code: 'SERVER_VALIDATION_NOT_CONFIGURED'` e o cliente usa o modo
 * legado (gravação direta no Firestore).
 */
import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase-admin';
import {
  DEFAULT_TENANT_ID,
  getCouponsSettingsDocId,
  getDeliverySettingsDocId,
  getLoyaltySettingsDocId,
} from '@/lib/tenant';
import { parseCoupons, validateAndCalculateCoupon } from '@/lib/coupons';
import {
  calculateCashbackEarned,
  calculatePointsEarned,
  normalizeCustomerKey,
  parseLoyaltyWallets,
  type CustomerLoyaltyWallet,
} from '@/lib/loyalty';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SERVER_VALIDATION_NOT_CONFIGURED = 'SERVER_VALIDATION_NOT_CONFIGURED';
/** Teto aceito para a borda da pizza (preços de borda vivem fixos no modal). */
const MAX_CRUST_CENTS = 2000;
/** Teto aceito para adicionais por unidade (preços vivem fixos no modal). */
const MAX_ADDITIONS_CENTS_PER_UNIT = 5000;
/** Frete por distância (espelha lib/maps.ts: R$ 6,00 até 3 km, +R$ 2,00 por km extra). */
const BASE_RADIUS_KM = 3;
const BASE_FEE_CENTS = 600;
const EXTRA_KM_FEE_CENTS = 200;

type Json = Record<string, unknown>;

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

function notConfigured() {
  return NextResponse.json(
    {
      error: 'Validação no servidor não configurada.',
      code: SERVER_VALIDATION_NOT_CONFIGURED,
    },
    { status: 503 },
  );
}

function asInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function stripPizzaPrefix(name: string): string {
  return name.replace(/^Pizza +(Grande|Broto) +(Doce +)?[—-] */i, '').trim();
}

function feeByDistance(distanceKm: number): number {
  if (distanceKm <= BASE_RADIUS_KM) return BASE_FEE_CENTS;
  return BASE_FEE_CENTS + Math.ceil(distanceKm - BASE_RADIUS_KM) * EXTRA_KM_FEE_CENTS;
}

/** Soma dos adicionais (customizations) de um item; -1 se houver dado inválido. */
function additionsTotal(item: Json): number {
  const customizations = Array.isArray(item.customizations) ? item.customizations : [];
  let total = 0;
  for (const c of customizations as Json[]) {
    const price = asInt(c.price);
    const qty = asInt(c.quantity) ?? 1;
    if (price === null || price < 0 || qty < 1) return -1;
    total += price * qty;
  }
  return total;
}

export async function POST(req: Request) {
  const db = getAdminDb();
  if (!db) return notConfigured();

  let body: Json;
  try {
    body = (await req.json()) as Json;
  } catch {
    return badRequest('Pedido inválido.');
  }

  const tenantId = asNonEmptyString(body.tenantId) ?? DEFAULT_TENANT_ID;
  const items = Array.isArray(body.items) ? (body.items as Json[]) : [];
  if (items.length === 0) return badRequest('O pedido não tem itens.');

  const customerName = asNonEmptyString(body.customerName) ?? 'Cliente Online';
  const phone = normalizeCustomerKey(typeof body.phone === 'string' ? body.phone : '');
  const now = new Date();
  const nowIso = now.toISOString();

  // --- Validação dos preços dos itens ------------------------------------
  let subtotal = 0;
  const flavorPriceCache = new Map<string, Map<string, number>>();

  const flavorPriceMap = async (originalCategory: string): Promise<Map<string, number>> => {
    const cached = flavorPriceCache.get(originalCategory);
    if (cached) return cached;
    const map = new Map<string, number>();
    const snap = await db
      .collection('products')
      .where('tenantId', '==', tenantId).where('category', '==', originalCategory)
      .get();
    for (const docSnap of snap.docs) {
      const data = docSnap.data();
      if (typeof data.name !== 'string' || typeof data.price !== 'number') continue;
      if (data.tenantId && data.tenantId !== tenantId) continue;
      if (data.available === false || data.inStock === false) continue;
      map.set(normalizeText(stripPizzaPrefix(data.name)), data.price);
    }
    flavorPriceCache.set(originalCategory, map);
    return map;
  };

  const nonPizzaIds = [
    ...new Set(
      items
        .filter((i) => typeof i.id === 'string' && !(i.id as string).startsWith('pizza-group:'))
        .map((i) => i.id as string),
    ),
  ];
  const productById = new Map<string, { price: number; name: string }>();
  if (nonPizzaIds.length > 0) {
    const snaps = await db.getAll(...nonPizzaIds.map((id) => db.collection('products').doc(id)));
    for (const snap of snaps) {
      if (!snap.exists) continue;
      const data = snap.data() as Json;
      if (typeof data.price !== 'number' || typeof data.name !== 'string') continue;
      if (data.tenantId && data.tenantId !== tenantId) continue;
      productById.set(snap.id, { price: data.price, name: data.name });
    }
  }

  for (const item of items) {
    const itemId = asNonEmptyString(item.id);
    const quantity = asInt(item.quantity);
    const price = asInt(item.price);
    if (!itemId || quantity === null || quantity < 1 || price === null || price < 0) {
      return badRequest('Há um item inválido no pedido.');
    }
    const additions = additionsTotal(item);
    if (additions < 0) return badRequest('Há um adicional inválido no pedido.');
    if (additions > MAX_ADDITIONS_CENTS_PER_UNIT) {
      return badRequest('O valor dos adicionais está acima do permitido.');
    }

    if (itemId.startsWith('pizza-group:')) {
      const originalCategory = itemId.slice('pizza-group:'.length);
      const flavors = Array.isArray(item.flavors) ? item.flavors : [];
      if (flavors.length === 0) {
        return badRequest('Escolha ao menos um sabor para a pizza.');
      }
      const flavorNames: string[] = [];
      for (const f of flavors) {
        if (typeof f === 'string') flavorNames.push(f);
        else if (f && typeof (f as Json).name === 'string') flavorNames.push((f as Json).name as string);
        else return badRequest('Há um sabor inválido na pizza.');
      }
      const priceMap = await flavorPriceMap(originalCategory);
      const flavorPrices = flavorNames.map((n) => priceMap.get(normalizeText(n)));
      if (flavorPrices.some((p) => p === undefined)) {
        return badRequest('Um dos sabores escolhidos não está no cardápio.');
      }
      const expectedBase = Math.max(...(flavorPrices as number[]));
      if (price < expectedBase + additions || price > expectedBase + additions + MAX_CRUST_CENTS) {
        return badRequest('O preço da pizza não confere com o cardápio.');
      }
    } else {
      const product = productById.get(itemId);
      if (!product) {
        return badRequest('Um dos itens do pedido não foi encontrado no cardápio.');
      }
      let basePrice = product.price;
      const normName = normalizeText(product.name);
      // Mesma normalização de preço do cliente (app/page.tsx).
      if (normName.includes('roleta') && basePrice === 4500) basePrice = 3500;
      if (normName === 'esfiha carne' && basePrice === 250) basePrice = 350;
      if (price !== basePrice + additions) {
        return badRequest('O preço de um item não confere com o cardápio.');
      }
    }
    subtotal += price * quantity;
  }

  // --- Histórico do cliente (primeira compra e 1 uso do cupom por mês) ---
  let isFirstOrder: boolean | undefined;
  let couponUsedThisMonth = false;
  const couponCode = asNonEmptyString(body.couponCode);
  if (phone) {
    const priorSnap = await db
      .collection('orders')
      .where('tenantId', '==', tenantId).where('phone', '==', phone)
      .limit(100)
      .get();
    const prior = priorSnap.docs
      .map((d) => d.data())
      .filter((d) => d.tenantId === tenantId || !d.tenantId);
    isFirstOrder = prior.length === 0;
    if (couponCode) {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      couponUsedThisMonth = prior.some((d) => {
        if (d.couponCode !== couponCode) return false;
        if (typeof d.createdAt !== 'string') return false;
        const created = new Date(d.createdAt);
        return !Number.isNaN(created.getTime()) && created >= monthStart;
      });
    }
  }
  if (couponCode && couponUsedThisMonth) {
    return badRequest('Este cupom já foi usado por você neste mês.');
  }

  // --- Cupom --------------------------------------------------------------
  let discountAmount = 0;
  if (couponCode) {
    const couponsSnap = await db
      .collection('settings')
      .doc(getCouponsSettingsDocId(tenantId))
      .get();
    const coupons = parseCoupons(
      couponsSnap.exists ? (couponsSnap.data()?.coupons as unknown) : [],
      tenantId,
    );
    const result = validateAndCalculateCoupon(couponCode, coupons, subtotal, now, isFirstOrder);
    if (!result.valid || !result.coupon) {
      return badRequest(result.message);
    }
    discountAmount = result.discountAmount;
  }
  const clientDiscount = asInt(body.discountAmount);
  if (clientDiscount === null || clientDiscount !== discountAmount) {
    return badRequest('O desconto do pedido não confere.');
  }

  // --- Frete ---------------------------------------------------------------
  const clientDeliveryFee = asInt(body.deliveryFee);
  if (clientDeliveryFee === null || clientDeliveryFee < 0) {
    return badRequest('A taxa de entrega é inválida.');
  }
  const distanceKm = typeof body.deliveryDistanceKm === 'number' ? body.deliveryDistanceKm : null;
  let deliveryFee: number;
  if (distanceKm !== null && Number.isFinite(distanceKm) && distanceKm > 0) {
    deliveryFee = feeByDistance(distanceKm);
  } else {
    const neighborhood = asNonEmptyString(body.neighborhood) ?? '';
    if (neighborhood === 'Retirada no Balcão') {
      deliveryFee = 0;
    } else {
      const deliverySnap = await db
        .collection('settings')
        .doc(getDeliverySettingsDocId(tenantId))
        .get();
      const fees = deliverySnap.exists ? deliverySnap.data()?.neighborhoodFees : [];
      const entries = Array.isArray(fees)
        ? fees.filter(
            (f): f is { neighborhood: string; fee: number } =>
              !!f &&
              typeof (f as Json).neighborhood === 'string' &&
              typeof (f as Json).fee === 'number',
          )
        : [];
      const match = entries.find((e) => e.neighborhood === neighborhood);
      if (!match) {
        return badRequest('Não foi possível validar a taxa de entrega.');
      }
      deliveryFee = match.fee;
    }
  }
  if (clientDeliveryFee !== deliveryFee) {
    return badRequest('A taxa de entrega não confere.');
  }

  // --- Cashback ------------------------------------------------------------
  const subtotalAfterCoupon = Math.max(0, subtotal - discountAmount);
  const clientRedeemed = asInt(body.cashbackRedeemed) ?? 0;
  const clientEarned = asInt(body.cashbackEarned) ?? 0;
  if (clientRedeemed < 0 || clientEarned < 0) {
    return badRequest('O cashback do pedido é inválido.');
  }
  if (clientRedeemed > subtotalAfterCoupon) {
    return badRequest('O cashback resgatado é maior que o valor do pedido.');
  }
  const eligibleBase = Math.max(0, subtotalAfterCoupon - clientRedeemed);
  const expectedEarned = calculateCashbackEarned(eligibleBase);
  if (clientEarned !== expectedEarned) {
    return badRequest('O cashback acumulado não confere.');
  }

  // Carteira de fidelidade (para validar o resgate e atualizar o saldo).
  let wallet: CustomerLoyaltyWallet | null = null;
  if (phone) {
    const loyaltySnap = await db
      .collection('settings')
      .doc(getLoyaltySettingsDocId(tenantId))
      .get();
    const wallets = parseLoyaltyWallets(
      loyaltySnap.exists ? (loyaltySnap.data()?.wallets as unknown) : {},
      tenantId,
    );
    wallet = wallets[phone] ?? null;
    if (wallet && clientRedeemed > wallet.balanceCents) {
      return badRequest('O saldo de cashback não é suficiente para este resgate.');
    }
    if (!wallet && clientRedeemed > 0) {
      return badRequest('O saldo de cashback não é suficiente para este resgate.');
    }
  } else if (clientRedeemed > 0) {
    return badRequest('Informe seu telefone ou CPF para resgatar cashback.');
  }

  const total = Math.max(0, subtotalAfterCoupon - clientRedeemed + deliveryFee);
  const clientTotal = asInt(body.total);
  if (clientTotal === null || clientTotal !== total) {
    return badRequest('O total do pedido não confere.');
  }

  // --- Gravação do pedido --------------------------------------------------
  const orderToSave: Json = {
    tenantId,
    customerName,
    neighborhood: asNonEmptyString(body.neighborhood) ?? 'Retirada no Balcão',
    deliveryFee,
    paymentMethod: asNonEmptyString(body.paymentMethod) ?? '',
    cashbackRedeemed: clientRedeemed,
    cashbackEarned: expectedEarned,
    couponCode: couponCode ?? null,
    discountAmount,
    items,
    total,
    status: 'pending',
    createdAt: nowIso,
    validatedBy: 'server',
    validatedAt: nowIso,
  };
  if (phone) orderToSave.phone = phone;
  if (distanceKm !== null) orderToSave.deliveryDistanceKm = distanceKm;
  if (typeof body.deliveryAddress === 'string' && body.deliveryAddress.trim()) {
    orderToSave.deliveryAddress = body.deliveryAddress.trim();
  }
  if (typeof body.deliveryRule === 'string' && body.deliveryRule.trim()) {
    orderToSave.deliveryRule = body.deliveryRule.trim();
  }

  const orderRef = await db.collection('orders').add(orderToSave);

  // --- Atualização da carteira de fidelidade -------------------------------
  if (phone) {
    const previousBalance = wallet?.balanceCents ?? 0;
    const previousPoints = wallet?.points ?? 0;
    const previousOrders = wallet?.totalOrders ?? 0;
    const updatedWallet: CustomerLoyaltyWallet = {
      customerKey: phone,
      displayIdentifier: wallet?.displayIdentifier ?? customerName,
      tenantId,
      balanceCents: Math.max(0, previousBalance - clientRedeemed + expectedEarned),
      points: previousPoints + calculatePointsEarned(eligibleBase),
      totalOrders: previousOrders + 1,
      updatedAt: nowIso,
    };
    await db
      .collection('settings')
      .doc(getLoyaltySettingsDocId(tenantId))
      .set(
        {
          tenantId,
          wallets: { [phone]: updatedWallet },
          updatedAt: nowIso,
        },
        { merge: true },
      );
  }

  return NextResponse.json({ orderId: orderRef.id }, { status: 201 });
}
