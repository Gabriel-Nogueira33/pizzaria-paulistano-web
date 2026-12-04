import { DEFAULT_TENANT_ID } from './tenant';

export type CouponDiscountType = 'percentage' | 'fixed';

export interface DiscountCoupon {
  id: string;
  tenantId: string;
  code: string;
  discountType: CouponDiscountType;
  /** If percentage: 1..100; if fixed: amount in cents (e.g. 1000 = R$ 10,00) */
  discountValue: number;
  /** Minimum order subtotal in cents (e.g. 5000 = R$ 50,00) */
  minOrderValue: number;
  /** Optional ISO date string (YYYY-MM-DD) for expiration */
  expiresAt?: string;
  active: boolean;
  /** Quando true, o cupom só vale para o primeiro pedido do cliente */
  firstOrderOnly?: boolean;
}

export interface CouponValidationResult {
  valid: boolean;
  coupon: DiscountCoupon | null;
  discountAmount: number;
  message: string;
}

const formatBRL = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export function parseCoupons(
  raw: unknown,
  tenantId: string = DEFAULT_TENANT_ID
): DiscountCoupon[] {
  if (!Array.isArray(raw)) return [];
  const result: DiscountCoupon[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.id !== 'string' ||
      typeof obj.code !== 'string' ||
      !obj.code.trim() ||
      typeof obj.discountValue !== 'number' ||
      !Number.isFinite(obj.discountValue) ||
      obj.discountValue <= 0
    ) {
      continue;
    }

    const discountType: CouponDiscountType =
      obj.discountType === 'fixed' ? 'fixed' : 'percentage';

    const minOrderValue =
      typeof obj.minOrderValue === 'number' && Number.isFinite(obj.minOrderValue)
        ? Math.max(0, Math.round(obj.minOrderValue))
        : 0;

    result.push({
      id: obj.id,
      tenantId: typeof obj.tenantId === 'string' && obj.tenantId.trim() ? obj.tenantId : tenantId,
      code: obj.code.trim().toUpperCase(),
      discountType,
      discountValue:
        discountType === 'percentage'
          ? Math.min(100, Math.max(1, Math.round(obj.discountValue)))
          : Math.round(obj.discountValue),
      minOrderValue,
      expiresAt:
        typeof obj.expiresAt === 'string' && obj.expiresAt.trim()
          ? obj.expiresAt.trim()
          : undefined,
      active: obj.active !== false,
      firstOrderOnly: obj.firstOrderOnly === true,
    });
  }

  return result;
}

export function validateAndCalculateCoupon(
  rawCode: string,
  coupons: DiscountCoupon[],
  subtotalInCents: number,
  now: Date = new Date(),
  isFirstOrder?: boolean
): CouponValidationResult {
  const normalizedCode = rawCode.trim().toUpperCase();
  if (!normalizedCode) {
    return {
      valid: false,
      coupon: null,
      discountAmount: 0,
      message: 'Digite um código de cupom válido.',
    };
  }

  const coupon = coupons.find((c) => c.code === normalizedCode) ?? null;
  if (!coupon) {
    return {
      valid: false,
      coupon: null,
      discountAmount: 0,
      message: `Cupom "${normalizedCode}" não encontrado.`,
    };
  }

  if (!coupon.active) {
    return {
      valid: false,
      coupon,
      discountAmount: 0,
      message: `O cupom "${coupon.code}" está inativo no momento.`,
    };
  }

  if (coupon.firstOrderOnly && isFirstOrder === false) {
    return {
      valid: false,
      coupon,
      discountAmount: 0,
      message: 'O cupom "' + coupon.code + '" é válido apenas para o primeiro pedido.',
    };
  }

  if (coupon.expiresAt) {
    const expiryEnd = new Date(`${coupon.expiresAt}T23:59:59`);
    if (!Number.isNaN(expiryEnd.getTime()) && now.getTime() > expiryEnd.getTime()) {
      return {
        valid: false,
        coupon,
        discountAmount: 0,
        message: `O cupom "${coupon.code}" expirou em ${new Date(
          `${coupon.expiresAt}T12:00:00`
        ).toLocaleDateString('pt-BR')}.`,
      };
    }
  }

  if (subtotalInCents < coupon.minOrderValue) {
    return {
      valid: false,
      coupon,
      discountAmount: 0,
      message: `Pedido mínimo de ${formatBRL(coupon.minOrderValue)} para usar o cupom "${coupon.code}".`,
    };
  }

  const rawDiscount =
    coupon.discountType === 'percentage'
      ? Math.round((subtotalInCents * coupon.discountValue) / 100)
      : coupon.discountValue;

  const discountAmount = Math.min(subtotalInCents, Math.max(0, rawDiscount));

  return {
    valid: true,
    coupon,
    discountAmount,
    message:
      coupon.discountType === 'percentage'
        ? `Cupom ${coupon.code} (${coupon.discountValue}% OFF) aplicado: -${formatBRL(discountAmount)}`
        : `Cupom ${coupon.code} aplicado: -${formatBRL(discountAmount)}`,
  };
}
