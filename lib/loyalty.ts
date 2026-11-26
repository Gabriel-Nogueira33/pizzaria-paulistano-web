import { DEFAULT_TENANT_ID } from './tenant';

/** Default cashback reward rate: 5% of net product subtotal */
export const CASHBACK_RATE = 0.05;

export interface CustomerLoyaltyWallet {
  customerKey: string;
  displayIdentifier: string;
  tenantId: string;
  /** Available cashback balance in cents (e.g. 500 = R$ 5,00) */
  balanceCents: number;
  /** Accumulated loyalty points (1 point per R$ 1,00 spent) */
  points: number;
  totalOrders: number;
  updatedAt: string;
}

export function normalizeCustomerKey(input: string): string {
  return input.replace(/\D/g, '').slice(0, 14);
}

export function calculateCashbackEarned(eligibleAmountInCents: number): number {
  if (!Number.isFinite(eligibleAmountInCents) || eligibleAmountInCents <= 0) return 0;
  return Math.max(0, Math.round(eligibleAmountInCents * CASHBACK_RATE));
}

export function calculatePointsEarned(eligibleAmountInCents: number): number {
  if (!Number.isFinite(eligibleAmountInCents) || eligibleAmountInCents <= 0) return 0;
  return Math.max(0, Math.floor(eligibleAmountInCents / 100));
}

export function parseLoyaltyWallets(
  raw: unknown,
  tenantId: string = DEFAULT_TENANT_ID
): Record<string, CustomerLoyaltyWallet> {
  if (!raw || typeof raw !== 'object') return {};
  const mapObj = raw as Record<string, unknown>;
  const result: Record<string, CustomerLoyaltyWallet> = {};

  for (const [key, value] of Object.entries(mapObj)) {
    if (!value || typeof value !== 'object') continue;
    const item = value as Record<string, unknown>;
    const cleanKey = normalizeCustomerKey(
      typeof item.customerKey === 'string' ? item.customerKey : key
    );
    if (!cleanKey) continue;

    result[cleanKey] = {
      customerKey: cleanKey,
      displayIdentifier:
        typeof item.displayIdentifier === 'string' && item.displayIdentifier.trim()
          ? item.displayIdentifier.trim()
          : cleanKey,
      tenantId:
        typeof item.tenantId === 'string' && item.tenantId.trim()
          ? item.tenantId.trim()
          : tenantId,
      balanceCents:
        typeof item.balanceCents === 'number' && Number.isFinite(item.balanceCents)
          ? Math.max(0, Math.round(item.balanceCents))
          : 0,
      points:
        typeof item.points === 'number' && Number.isFinite(item.points)
          ? Math.max(0, Math.round(item.points))
          : 0,
      totalOrders:
        typeof item.totalOrders === 'number' && Number.isFinite(item.totalOrders)
          ? Math.max(0, Math.round(item.totalOrders))
          : 0,
      updatedAt:
        typeof item.updatedAt === 'string' && item.updatedAt.trim()
          ? item.updatedAt
          : new Date().toISOString(),
    };
  }

  return result;
}

const LOCAL_WALLETS_PREFIX = 'paulistano_loyalty_wallets_v1_';

export function readLocalLoyaltyWallets(
  tenantId: string = DEFAULT_TENANT_ID
): Record<string, CustomerLoyaltyWallet> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${LOCAL_WALLETS_PREFIX}${tenantId}`);
    if (!raw) return {};
    return parseLoyaltyWallets(JSON.parse(raw), tenantId);
  } catch {
    return {};
  }
}

export function writeLocalLoyaltyWallets(
  tenantId: string,
  wallets: Record<string, CustomerLoyaltyWallet>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${LOCAL_WALLETS_PREFIX}${tenantId}`,
      JSON.stringify(wallets)
    );
  } catch {
    // Ignore storage quota errors
  }
}
