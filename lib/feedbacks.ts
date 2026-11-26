import { DEFAULT_TENANT_ID, matchesTenant } from './tenant';

export interface OrderFeedback {
  id: string;
  orderId: string;
  tenantId: string;
  customerName: string;
  rating: number; // 1 to 5
  tags: string[];
  comment: string;
  createdAt: string;
}

export const FEEDBACK_QUICK_TAGS: string[] = [
  'Entrega rápida',
  'Comida quentinha',
  'Sabor excelente',
  'Massa e borda perfeitas',
  'Embalagem caprichada',
  'Atendimento nota 10',
  'Demorou um pouco',
  'Temperatura morna',
];

export const RATING_LABELS: Record<number, string> = {
  1: 'Muito insatisfeito',
  2: 'Pode melhorar',
  3: 'Regular / Bom',
  4: 'Muito bom!',
  5: 'Excelente! Adorei!',
};

const LOCAL_FEEDBACK_STORAGE_PREFIX = 'paulistano_feedbacks_v1_';

export function parseOrderFeedbacks(
  rawList: unknown,
  activeTenantId: string = DEFAULT_TENANT_ID
): OrderFeedback[] {
  if (!Array.isArray(rawList)) return [];
  const parsed: OrderFeedback[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (!matchesTenant(obj.tenantId, activeTenantId)) continue;

    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `fb-${Date.now()}`;
    const orderId =
      typeof obj.orderId === 'string' && obj.orderId.trim() ? obj.orderId.trim() : 'pedido';
    const customerName =
      typeof obj.customerName === 'string' && obj.customerName.trim()
        ? obj.customerName.trim()
        : 'Cliente';
    const rawRating = typeof obj.rating === 'number' ? Math.round(obj.rating) : 5;
    const rating = Math.min(5, Math.max(1, rawRating));
    const tags = Array.isArray(obj.tags)
      ? obj.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [];
    const comment = typeof obj.comment === 'string' ? obj.comment.trim() : '';
    const createdAt =
      typeof obj.createdAt === 'string' && obj.createdAt.trim()
        ? obj.createdAt
        : new Date().toISOString();

    parsed.push({
      id,
      orderId,
      tenantId:
        typeof obj.tenantId === 'string' && obj.tenantId.trim()
          ? obj.tenantId.trim().toLowerCase()
          : activeTenantId,
      customerName,
      rating,
      tags,
      comment,
      createdAt,
    });
  }

  return parsed.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function readLocalFeedbacks(
  tenantId: string = DEFAULT_TENANT_ID
): OrderFeedback[] {
  if (typeof window === 'undefined') return [];
  const normalizedTenant = (tenantId || DEFAULT_TENANT_ID).trim().toLowerCase();
  try {
    const raw = window.localStorage.getItem(`${LOCAL_FEEDBACK_STORAGE_PREFIX}${normalizedTenant}`);
    if (!raw) return [];
    return parseOrderFeedbacks(JSON.parse(raw), normalizedTenant);
  } catch {
    return [];
  }
}

export function writeLocalFeedbacks(
  tenantId: string,
  feedbacks: OrderFeedback[]
): void {
  if (typeof window === 'undefined') return;
  const normalizedTenant = (tenantId || DEFAULT_TENANT_ID).trim().toLowerCase();
  try {
    window.localStorage.setItem(
      `${LOCAL_FEEDBACK_STORAGE_PREFIX}${normalizedTenant}`,
      JSON.stringify(feedbacks)
    );
  } catch {
    // Ignore storage quota errors
  }
}
